Set-StrictMode -Version Latest

$script:ExpectedHost = 'kpattgroup.com'
$script:ExpectedUsername = 'dev-kpatt-frontend@kpattgroup.com'
$script:ExpectedRemoteRoot = '/'
$script:ExpectedPhysicalRoot = '/home/kpattgroup/domains/kpattgroup.com/public_html/new-erp/'
$script:ExpectedProductionUrl = 'https://kpattgroup.com/new-erp'

function Assert-DeploymentConfig {
    param([Parameter(Mandatory = $true)]$Config)

    if ($Config.host -cne $script:ExpectedHost -or
        $Config.protocol -cne 'ExplicitTls' -or [int]$Config.port -ne 21 -or
        $Config.username -cne $script:ExpectedUsername -or
        $Config.remoteRoot -cne $script:ExpectedRemoteRoot -or
        $Config.physicalRoot -cne $script:ExpectedPhysicalRoot -or
        $Config.productionUrl -cne $script:ExpectedProductionUrl) {
        throw 'Deployment target configuration does not match the approved NEWERP FTP jail.'
    }
    if ($Config.credentialPath -cne '%LOCALAPPDATA%\KPATT-Deploy\frontend.credential') {
        throw 'Credential path override is not permitted.'
    }
    if ($Config.backupDirectory -cne 'deployment-backups' -or $Config.logDirectory -cne 'deployment-logs') {
        throw 'Local deployment output paths must use the repository managed directories.'
    }
    $required = @{
        PUBLIC_URL = '/new-erp'
        REACT_APP_SAFETY_API_URL = 'https://kpattgroup.com'
        REACT_APP_MSAL_REDIRECT_URI = 'https://kpattgroup.com/new-erp'
        REACT_APP_DEV_MSAL_AUTH = 'false'
        REACT_APP_DEV_AUTH_BYPASS = 'false'
        REACT_APP_AUTH_CSRF_HEADER = 'X-CSRF-Token'
    }
    foreach ($name in $required.Keys) {
        if ($Config.requiredEnvironment.$name -cne $required[$name]) { throw "Protected build setting override is not permitted: $name." }
    }
    if (@($Config.requiredEnvironment.PSObject.Properties.Name).Count -ne $required.Count -or
        ($Config.requiredUuidEnvironment -join ',') -cne 'REACT_APP_MSAL_CLIENT_ID,REACT_APP_MSAL_TENANT_ID') {
        throw 'Required production build environment allowlist cannot be changed.'
    }
}

function Test-DeploymentArtifactPath {
    param([AllowEmptyString()][string]$Path)

    if ([string]::IsNullOrWhiteSpace($Path) -or $Path.Contains('\') -or
        $Path.StartsWith('/') -or $Path -match '^[A-Za-z]:' -or
        $Path -match '[\x00-\x1f]' -or $Path -match '(^|/)\.\.?(/|$)' -or
        $Path.Contains('//')) { return $false }

    # Protected files are denied before the positive allowlist is considered.
    if ($Path -match '(?i)(^|/)api(/|$)|(^|/)\.htaccess$|(^|/)\.env[^/]*|\.php$|(^|/)(?:credentials?|newerp_backend|newerp_driver_support)(/|$)|(^|/)(?:server|runtime)(/|$)') {
        return $false
    }

    if ($Path -match '^(?:index\.html|asset-manifest\.json|manifest\.json|favicon\.(?:ico|svg)|robots\.txt|service-worker\.js|precache-manifest\.[A-Za-z0-9_.-]+\.js|static/K-PATT-logo\.svg)$') { return $true }
    if ($Path -match '^static/(?:css|js)/[A-Za-z0-9_.~+-]+\.(?:css|js|LICENSE\.txt)$') { return $true }
    if ($Path -match '^static/media/[A-Za-z0-9_.~+-]+\.(?:avif|eot|gif|ico|jpe?g|otf|png|svg|ttf|webp|woff2?)$' -or
        $Path -match '^static/(?:home|images)(?:/[A-Za-z0-9_.~+-]+)+\.(?:avif|eot|gif|ico|jpe?g|otf|png|svg|ttf|webp|woff2?)$') { return $true }
    return $false
}

function Assert-RepositoryBuildRoot {
    param(
        [Parameter(Mandatory = $true)][string]$RepositoryRoot,
        [Parameter(Mandatory = $true)][string]$BuildRoot
    )

    $repo = [IO.Path]::GetFullPath($RepositoryRoot).TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar)
    $expected = [IO.Path]::GetFullPath((Join-Path $repo 'build')).TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar)
    $actual = [IO.Path]::GetFullPath($BuildRoot).TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar)
    if (-not [string]::Equals($actual, $expected, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Build root must be the repository build directory.'
    }
    if (-not (Test-Path -LiteralPath $expected -PathType Container)) { throw 'Build output directory is missing.' }
    $rootItem = Get-Item -LiteralPath $expected -Force
    if (($rootItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Build root cannot be a symlink or junction.' }
    return $expected
}

function Get-AllowedBuildManifest {
    param(
        [Parameter(Mandatory = $true)][string]$RepositoryRoot,
        [Parameter(Mandatory = $true)][string]$BuildRoot
    )

    $root = Assert-RepositoryBuildRoot -RepositoryRoot $RepositoryRoot -BuildRoot $BuildRoot
    $prefix = $root + [IO.Path]::DirectorySeparatorChar
    $files = @()
    foreach ($item in Get-ChildItem -LiteralPath $root -Force -Recurse) {
        if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw 'Build output cannot contain symlinks, junctions, or other reparse points.'
        }
        if ($item.PSIsContainer) { continue }
        $full = [IO.Path]::GetFullPath($item.FullName)
        if (-not $full.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
            throw 'Build artifact resolved outside the repository build directory.'
        }
        $relative = $full.Substring($prefix.Length).Replace('\', '/')
        if (-not (Test-DeploymentArtifactPath -Path $relative)) { continue }
        $hash = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash.ToLowerInvariant()
        $files += [pscustomobject]@{ path = $relative; size = $item.Length; sha256 = $hash }
    }
    if (-not ($files.path -contains 'index.html')) { throw 'Allowlisted build output is missing index.html.' }
    return @($files | Sort-Object @{ Expression = { $_.path -eq 'index.html' } }, path)
}

function Assert-ManifestArtifactCurrent {
    param(
        [Parameter(Mandatory = $true)][string]$RepositoryRoot,
        [Parameter(Mandatory = $true)][string]$BuildRoot,
        [Parameter(Mandatory = $true)]$Entry
    )

    if (-not (Test-DeploymentArtifactPath -Path $Entry.path)) { throw 'Manifest contains an artifact outside the upload allowlist.' }
    $root = Assert-RepositoryBuildRoot -RepositoryRoot $RepositoryRoot -BuildRoot $BuildRoot
    $full = [IO.Path]::GetFullPath((Join-Path $root ($Entry.path.Replace('/', '\'))))
    $prefix = $root + [IO.Path]::DirectorySeparatorChar
    if (-not $full.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) { throw 'Manifest artifact resolves outside the build root.' }

    $relativeParts = $Entry.path.Split('/')
    $current = $root
    for ($index = 0; $index -lt $relativeParts.Count; $index++) {
        $current = Join-Path $current $relativeParts[$index]
        if (-not (Test-Path -LiteralPath $current)) { throw 'Manifest artifact is missing from the build output.' }
        $item = Get-Item -LiteralPath $current -Force
        if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Manifest artifact path contains a symlink or junction.' }
    }
    if ($item.PSIsContainer) { throw 'Manifest artifact unexpectedly resolves to a directory.' }
    if ($item.Length -ne [long]$Entry.size) { throw 'Manifest artifact changed after manifest generation.' }
    $hash = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($hash -cne $Entry.sha256) { throw 'Manifest artifact content changed after manifest generation.' }
    return $full
}

function Join-ValidatedRemotePath {
    param(
        [Parameter(Mandatory = $true)][string]$RemoteRoot,
        [Parameter(Mandatory = $true)][string]$RelativePath
    )

    if ($RemoteRoot -cne $script:ExpectedRemoteRoot) { throw 'Remote path root override is not permitted.' }
    if (-not (Test-DeploymentArtifactPath -Path $RelativePath)) { throw 'Remote path is not an allowlisted build artifact.' }
    return '/' + $RelativePath
}

function Join-ValidatedRemoteDirectory {
    param(
        [Parameter(Mandatory = $true)][string]$RemoteRoot,
        [Parameter(Mandatory = $true)][string]$RelativePath
    )

    if ($RemoteRoot -cne $script:ExpectedRemoteRoot -or $RelativePath -notin @('static', 'static/css', 'static/images', 'static/images/products', 'static/js', 'static/media')) {
        throw 'Remote directory is outside the fixed static asset allowlist.'
    }
    return '/' + $RelativePath
}

function Test-ReadOnlyRetryableConnectionError {
    param([Parameter(Mandatory = $true)][string]$Message)
    return $Message -match '(?i)(session has unexpectedly closed|connection (?:has been )?(?:closed|lost|reset)|network error|timeout|not connected|broken pipe|server unexpectedly closed)'
}

function ConvertTo-SanitizedWinScpLine {
    param([Parameter(Mandatory = $true)][string]$Line, [Parameter(Mandatory = $true)][string]$Username)
    $safe = $Line -replace [Regex]::Escape($Username), '[account]'
    $safe = $safe -replace '(?i)ftp://[^\s]+', 'ftp://[redacted]'
    $safe = $safe -replace '(?i)(password|passphrase|authorization|token)(\s*[:= ]\s*)[^\s;]+', '$1$2[redacted]'
    return $safe
}

function Invoke-ReadOnlyWithReconnect {
    param(
        [Parameter(Mandatory = $true)][scriptblock]$SessionFactory,
        [Parameter(Mandatory = $true)][scriptblock]$Operation,
        [Parameter(Mandatory = $true)][scriptblock]$OnRetry,
        [ValidateRange(1, 3)][int]$MaxAttempts = 3,
        [ValidateRange(0, 10)][int]$InitialDelaySeconds = 1
    )
    for ($attempt = 1; $attempt -le $MaxAttempts; $attempt++) {
        $session = $null
        try {
            $session = & $SessionFactory
            return (& $Operation $session)
        }
        catch {
            $message = [string]$_.Exception.Message
            if (-not (Test-ReadOnlyRetryableConnectionError -Message $message) -or $attempt -ge $MaxAttempts) {
                if ($session) { try { $session.Dispose() } catch {} }
                throw 'Read-only FTPS operation failed; retry limit reached or failure was not a reconnectable connection error.'
            }
            if ($session) { try { $session.Dispose() } catch {} }
            $delay = $InitialDelaySeconds * [Math]::Pow(2, $attempt - 1)
            & $OnRetry $attempt ([int]$delay)
            if ($delay -gt 0) { Start-Sleep -Seconds ([int]$delay) }
        }
        finally {
            if ($session -and $session.Opened) { try { $session.Dispose() } catch {} }
        }
    }
    throw 'Read-only FTPS operation aborted.'
}

Export-ModuleMember -Function Assert-DeploymentConfig, Test-DeploymentArtifactPath, Assert-RepositoryBuildRoot, Get-AllowedBuildManifest, Assert-ManifestArtifactCurrent, Join-ValidatedRemotePath, Join-ValidatedRemoteDirectory, Test-ReadOnlyRetryableConnectionError, ConvertTo-SanitizedWinScpLine, Invoke-ReadOnlyWithReconnect
