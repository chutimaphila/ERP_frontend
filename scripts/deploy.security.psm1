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
    if ($Config.remoteBaselineManifest -cne 'deployment-logs/route-isolation-20261210T074223Z/route-only/deployment-logs/manifest-20261210T084315Z.json' -or
        $Config.remoteBaselineManifestSha256 -cne '50df28e1c9aececbd7bc595dd9ca5e6f7cfefcc04d4be82e0c1d8f272da7037f') {
        throw 'Trusted remote baseline manifest configuration was changed.'
    }
    if ($Config.previousProductionManifest -cne 'deployment-logs/manifest-20261230T072641Z.json' -or
        $Config.previousProductionManifestSha256 -cne 'fa05e7def984ca8be7bee917d292a8ea8efad9fd1b59ff18cd4ccdf61adfe0a8') {
        throw 'Previous approved Production manifest configuration was changed.'
    }
    if ([int]$Config.releaseCandidateArtifactCount -ne 143) {
        throw 'Release candidate artifact count must match the explicitly reviewed 143-artifact candidate.'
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

    if ($Path -match '^(?:index\.html|asset-manifest\.json|manifest\.json|favicon\.(?:ico|svg)|apple-touch-icon\.png|icon-(?:192|512)\.png|robots\.txt|service-worker\.js|precache-manifest\.[A-Za-z0-9_.-]+\.js|static/K-PATT-logo\.svg|static/logo-kpatt\.png|static/KPN-Logistics-color\.png|static/Khungpattana-Transport-color-with-name\.png|data/thai-address\.json|static/videos/signature-guide-(?:draw|image)-v1\.mp4)$') { return $true }
    if ($Path -match '^static/(?:css|js)/[A-Za-z0-9_.~+-]+\.(?:css|js|LICENSE\.txt)$') { return $true }
    if ($Path -match '^static/media/[A-Za-z0-9_.~+-]+\.(?:avif|eot|gif|ico|jpe?g|otf|png|svg|ttf|webp|woff2?)$' -or
        $Path -match '^static/(?:home|images|factory-logos)(?:/[A-Za-z0-9_.~+-]+)+\.(?:avif|eot|gif|ico|jpe?g|otf|png|svg|ttf|webp|woff2?)$') { return $true }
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

function Test-RemoteArtifactHashBaseline {
    param(
        [Parameter(Mandatory = $true)][string]$RemoteHash,
        [Parameter(Mandatory = $true)][string]$CurrentHash,
        [AllowEmptyString()][string]$BaselineHash = '',
        [AllowEmptyString()][string]$PreviousProductionHash = ''
    )
    if ($RemoteHash -cnotmatch '^[0-9a-f]{64}$' -or $CurrentHash -cnotmatch '^[0-9a-f]{64}$') { return $false }
    if ($RemoteHash -ceq $CurrentHash) { return $true }
    if ($BaselineHash -cmatch '^[0-9a-f]{64}$' -and $RemoteHash -ceq $BaselineHash) { return $true }
    return $PreviousProductionHash -cmatch '^[0-9a-f]{64}$' -and $RemoteHash -ceq $PreviousProductionHash
}

function New-FrontendPrivateTempDirectory {
    $path = Join-Path ([IO.Path]::GetTempPath()) ('frontend-deploy-' + [Guid]::NewGuid().ToString('N'))
    try {
        $acl = New-Object Security.AccessControl.DirectorySecurity
        $acl.SetAccessRuleProtection($true, $false)
        $inheritance = [Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [Security.AccessControl.InheritanceFlags]::ObjectInherit
        $identities = @(
            [Security.Principal.WindowsIdentity]::GetCurrent().User,
            (New-Object Security.Principal.SecurityIdentifier('S-1-5-18')),
            (New-Object Security.Principal.SecurityIdentifier('S-1-5-32-544'))
        )
        foreach ($identity in $identities) {
            $rule = New-Object Security.AccessControl.FileSystemAccessRule($identity, 'FullControl', $inheritance, 'None', 'Allow')
            $acl.AddAccessRule($rule)
        }
        [void][IO.Directory]::CreateDirectory($path, $acl)
        if (-not (Test-FrontendPrivateTempPath -Path $path) -or -not (Get-Acl -LiteralPath $path).AreAccessRulesProtected) { throw 'Private temporary directory security check failed.' }
        return $path
    } catch {
        throw 'Private temporary directory initialization failed.'
    }
}

function Test-FrontendPrivateTempPath {
    param([Parameter(Mandatory = $true)][string]$Path)
    $full = [IO.Path]::GetFullPath($Path).TrimEnd('\')
    $temp = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    return $full.StartsWith($temp, [StringComparison]::OrdinalIgnoreCase) -and
        [IO.Path]::GetFileName($full) -match '^frontend-deploy-[0-9a-f]{32}$'
}

function Remove-FrontendPrivateTempDirectory {
    param([Parameter(Mandatory = $true)][string]$Path)
    if (-not (Test-FrontendPrivateTempPath -Path $Path)) { throw 'Private temporary cleanup target rejected.' }
    $root = Get-Item -LiteralPath $Path -Force
    if (($root.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Private temporary cleanup target is a reparse point.' }
    $directories = [Collections.Generic.List[string]]::new()
    $files = [Collections.Generic.List[string]]::new()
    $pending = [Collections.Generic.Stack[string]]::new()
    $pending.Push($Path)
    while ($pending.Count -gt 0) {
        $current = $pending.Pop()
        foreach ($entry in Get-ChildItem -LiteralPath $current -Force) {
            if (($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Private temporary directory contains a reparse point.' }
            if ($entry.PSIsContainer) { $directories.Add($entry.FullName); $pending.Push($entry.FullName) }
            else { $files.Add($entry.FullName) }
        }
    }
    foreach ($file in $files) { Remove-Item -LiteralPath $file -Force }
    foreach ($directory in @($directories | Sort-Object Length -Descending)) { Remove-Item -LiteralPath $directory -Force }
    Remove-Item -LiteralPath $Path -Force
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

    if ($RemoteRoot -cne $script:ExpectedRemoteRoot -or $RelativePath -notin @('static', 'static/css', 'static/images', 'static/images/products', 'static/js', 'static/media', 'static/factory-logos', 'static/videos', 'data')) {
        throw 'Remote directory is outside the fixed static asset allowlist.'
    }
    return '/' + $RelativePath
}

function Test-ReadOnlyRetryableConnectionError {
    param([Parameter(Mandatory = $true)][string]$Message)
    return $Message -match '(?i)(session has unexpectedly closed|connection (?:has been )?(?:closed|lost|reset|aborted|failed|refused)|network error|timeout|not connected|broken pipe|server unexpectedly closed|disconnected|lost connection|\b421\b)'
}

# The entries whose live copy, hashed by this run's preflight, is missing or differs from the release.
# Skipping the rest lets a rerun continue where an interrupted one stopped.
function Select-PendingArtifact {
    param(
        [Parameter(Mandatory = $true)][AllowEmptyCollection()][object[]]$Entries,
        [Parameter(Mandatory = $true)][hashtable]$RemoteState
    )
    foreach ($entry in $Entries) {
        $state = $RemoteState[[string]$entry.path]
        if (-not $state -or -not $state.exists -or [string]$state.sha256 -cne [string]$entry.sha256) { $entry }
    }
}

# Runs $Step once per item, in order. A reconnectable FTPS error closes the session, opens a new one
# and resumes at the item that failed, so a server that drops long sessions cannot force a full restart.
# Any other error is rethrown unchanged. The limit counts consecutive reconnects that made no progress.
# The host counts dropped connections for several minutes, so a refusal for too many of them waits longer.
function Invoke-ResumableFtpsSteps {
    param(
        [Parameter(Mandatory = $true)][scriptblock]$SessionFactory,
        [Parameter(Mandatory = $true)][scriptblock]$CloseSession,
        [Parameter(Mandatory = $true)][AllowEmptyCollection()][object[]]$Items,
        [Parameter(Mandatory = $true)][scriptblock]$Step,
        [Parameter(Mandatory = $true)][scriptblock]$OnRetry,
        [ValidateRange(1, 20)][int]$MaxReconnectsWithoutProgress = 10,
        [ValidateRange(0, 10)][int]$InitialDelaySeconds = 1,
        [ValidateRange(0, 60)][int]$MaxDelaySeconds = 30,
        [ValidateRange(0, 600)][int]$ConnectionLimitDelaySeconds = 180
    )
    $index = 0
    $stalled = 0
    while ($index -lt $Items.Count) {
        $session = $null
        $startIndex = $index
        try {
            $session = & $SessionFactory
            while ($index -lt $Items.Count) {
                & $Step $session $Items[$index] | Out-Null
                $index++
            }
        }
        catch {
            $message = [string]$_.Exception.Message
            if (-not (Test-ReadOnlyRetryableConnectionError -Message $message)) { throw }
            if ($index -gt $startIndex) { $stalled = 0 }
            $stalled++
            if ($stalled -gt $MaxReconnectsWithoutProgress) {
                throw ('FTPS reconnect limit reached after {0} of {1} items.' -f $index, $Items.Count)
            }
            $delay = [int][Math]::Min($MaxDelaySeconds, $InitialDelaySeconds * [Math]::Pow(2, $stalled - 1))
            if ($message -match '(?i)too many connections') { $delay = $ConnectionLimitDelaySeconds }
            & $OnRetry $stalled $delay $message $index
            if ($delay -gt 0) { Start-Sleep -Seconds $delay }
        }
        finally {
            if ($session) { & $CloseSession $session }
        }
    }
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

Export-ModuleMember -Function Assert-DeploymentConfig, Test-DeploymentArtifactPath, Assert-RepositoryBuildRoot, Get-AllowedBuildManifest, Assert-ManifestArtifactCurrent, Test-RemoteArtifactHashBaseline, New-FrontendPrivateTempDirectory, Test-FrontendPrivateTempPath, Remove-FrontendPrivateTempDirectory, Join-ValidatedRemotePath, Join-ValidatedRemoteDirectory, Test-ReadOnlyRetryableConnectionError, ConvertTo-SanitizedWinScpLine, Invoke-ReadOnlyWithReconnect, Select-PendingArtifact, Invoke-ResumableFtpsSteps
