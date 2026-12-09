[CmdletBinding()]
param(
    [switch]$Deploy,
    [switch]$ApproveProduction,
    [switch]$TestConnection,
    [string]$ApprovedManifestPath,
    [string]$ExpectedManifestSha256
)

$ErrorActionPreference = 'Stop'
$script:Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$script:ConfigPath = Join-Path $PSScriptRoot 'deploy.config.json'
$script:SecurityModulePath = Join-Path $PSScriptRoot 'deploy.security.psm1'
$null = Import-Module -Name $script:SecurityModulePath -Force
$script:Config = Get-Content -LiteralPath $script:ConfigPath -Raw | ConvertFrom-Json
$null = Assert-DeploymentConfig -Config $script:Config
$script:BuildRoot = Join-Path $script:Root 'build'
$script:RunId = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$script:LogRoot = Join-Path $script:Root $script:Config.logDirectory
$script:LogPath = Join-Path $script:LogRoot "deploy-$script:RunId.log"
$script:ManifestPath = Join-Path $script:LogRoot "manifest-$script:RunId.json"

function Write-DeployLog {
    param([Parameter(Mandatory = $true)][string]$Message)
    if (-not (Test-Path -LiteralPath $script:LogRoot)) {
        New-Item -ItemType Directory -Path $script:LogRoot -Force | Out-Null
    }
    $line = '{0} {1}' -f (Get-Date).ToUniversalTime().ToString('o'), $Message
    Add-Content -LiteralPath $script:LogPath -Value $line -Encoding UTF8
    Write-Host $Message
}

function Expand-DeployPath {
    param([Parameter(Mandatory = $true)][string]$Path)
    [Environment]::ExpandEnvironmentVariables($Path)
}

function Get-WinScpAssembly {
    foreach ($candidate in $script:Config.winscpAssemblyCandidates) {
        $path = Expand-DeployPath $candidate
        if (Test-Path -LiteralPath $path -PathType Leaf) { return (Resolve-Path -LiteralPath $path).Path }
    }
    throw 'WinSCP .NET Assembly was not found in the configured installation paths.'
}

function Get-NodeRuntime {
    foreach ($candidate in $script:Config.nodeInstallationCandidates) {
        $directory = Expand-DeployPath $candidate
        $node = Join-Path $directory 'node.exe'
        $npmCli = Join-Path $directory 'node_modules\npm\bin\npm-cli.js'
        if ((Test-Path -LiteralPath $node -PathType Leaf) -and (Test-Path -LiteralPath $npmCli -PathType Leaf)) {
            return [pscustomobject]@{ Node = $node; NpmCli = $npmCli; Directory = $directory }
        }
    }
    throw 'Node.js 16.20.2 with npm CLI was not found. Configure nodeInstallationCandidates.'
}

function Assert-NoCraEnvironmentFiles {
    $names = @('.env.production.local')
    $present = @($names | Where-Object { Test-Path -LiteralPath (Join-Path $script:Root $_) })
    if ($present.Count -gt 0) {
        throw 'Build stopped because .env.production.local overrides the approved Production configuration. Remove it before building.'
    }
}

function New-FtpsSessionOptions {
    param([Parameter(Mandatory = $true)][string]$EncryptedCredential)
    $options = New-Object WinSCP.SessionOptions
    $options.Protocol = [WinSCP.Protocol]::Ftp
    $options.HostName = $script:Config.host
    $options.PortNumber = [int]$script:Config.port
    $options.UserName = $script:Config.username
    $options.FtpSecure = [WinSCP.FtpSecure]::Explicit
    $options.Timeout = [TimeSpan]::FromSeconds(45)
    try { $options.SecurePassword = ConvertTo-SecureString -String $EncryptedCredential }
    catch { throw 'DPAPI credential could not be decrypted for the current Windows user. Re-provision it under that account.' }
    # WinSCP's default TLS certificate validation remains enabled. Never accept arbitrary certificates.
    return $options
}

function Save-SanitizedWinScpLog {
    param([string]$RawPath)
    if (-not (Test-Path -LiteralPath $RawPath -PathType Leaf)) { return }
    $safePath = [IO.Path]::ChangeExtension($RawPath, '.sanitized.log')
    $safeLines = @()
    foreach ($line in Get-Content -LiteralPath $RawPath) {
        if ($line -match '(?i)(connecting|connected|TLS|certificate|login|session (?:opened|closed)|connection (?:failed|closed|lost)|timeout|error|failed|disconnected|home directory)') {
            $safeLines += ConvertTo-SanitizedWinScpLine -Line $line -Username ([string]$script:Config.username)
        }
    }
    Set-Content -LiteralPath $safePath -Value $safeLines -Encoding UTF8
    Remove-Item -LiteralPath $RawPath -Force
}

function New-ConnectedFtpsSession {
    param([Parameter(Mandatory = $true)][string]$EncryptedCredential)
    $session = New-Object WinSCP.Session
    $session.Timeout = [TimeSpan]::FromSeconds(60)
    $session.ReconnectTime = [TimeSpan]::Zero
    $rawLog = Join-Path $script:LogRoot "winscp-$script:RunId-$([Guid]::NewGuid().ToString('N')).raw.log"
    $session.SessionLogPath = $rawLog
    $session | Add-Member -NotePropertyName DiagnosticLogPath -NotePropertyValue $rawLog
    try {
        $session.Open((New-FtpsSessionOptions -EncryptedCredential $EncryptedCredential))
        if ([string]::IsNullOrWhiteSpace($session.HomePath) -or $session.HomePath.TrimEnd('/') -ne '') {
            throw 'FTPS account is not jailed at its expected virtual root.'
        }
        foreach ($marker in @('index.html', 'manifest.json')) {
            $markerPath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $marker
            if (-not $session.FileExists($markerPath)) { throw 'Expected NEWERP root marker is missing.' }
        }
        Write-DeployLog 'FTPS Explicit TLS certificate validation, virtual root, and NEWERP markers verified.'
        return $session
    }
    catch {
        try { $session.Dispose() } catch {}
        Save-SanitizedWinScpLog -RawPath $rawLog
        throw
    }
}

function Invoke-RemoteReadOnly {
    param([Parameter(Mandatory = $true)][scriptblock]$Operation, [Parameter(Mandatory = $true)][string]$EncryptedCredential)
    Invoke-ReadOnlyWithReconnect -SessionFactory { New-ConnectedFtpsSession -EncryptedCredential $EncryptedCredential } -Operation {
        param($connectedSession)
        try { & $Operation $connectedSession }
        finally {
            $connectedSession.Dispose()
            Save-SanitizedWinScpLog -RawPath ([string]$connectedSession.DiagnosticLogPath)
        }
    } -OnRetry {
        param($attempt, $delay)
        Write-DeployLog ("Read-only FTPS connection lost; disposed session and reconnecting (attempt {0}/3, backoff {1}s)." -f ($attempt + 1), $delay)
    } -MaxAttempts 3 -InitialDelaySeconds 1
}

if ($Deploy -and -not $ApproveProduction) { throw 'Deployment requires both -Deploy and -ApproveProduction.' }
if ($ApproveProduction -and -not $Deploy) { throw '-ApproveProduction is valid only together with -Deploy.' }
if ($Deploy -and ([string]::IsNullOrWhiteSpace($ApprovedManifestPath) -or $ExpectedManifestSha256 -notmatch '^[0-9A-Fa-f]{64}$')) { throw 'Production deployment requires the approved manifest path and a valid SHA-256.' }
if (-not [string]::IsNullOrWhiteSpace($ApprovedManifestPath) -and $ExpectedManifestSha256 -notmatch '^[0-9A-Fa-f]{64}$') { throw 'Approved manifest SHA-256 is invalid.' }
try {
    $null = Assert-DeploymentConfig -Config $script:Config
    $assemblyPath = Get-WinScpAssembly
    Add-Type -Path $assemblyPath

    if (-not $TestConnection) {
        Assert-NoCraEnvironmentFiles
        $runtime = Get-NodeRuntime
        $env:PATH = $runtime.Directory + ';' + $env:PATH
        $nodeVersion = (& $runtime.Node --version 2>$null | Select-Object -First 1)
        $npmVersion = (& $runtime.Node $runtime.NpmCli --version 2>$null | Select-Object -First 1)
        if ($nodeVersion -ne 'v16.20.2' -or $npmVersion -ne '8.19.4') {
            throw "Required build runtime is Node v16.20.2/npm 8.19.4; detected $nodeVersion/$npmVersion."
        }
        $env:PUBLIC_URL = [string]$script:Config.requiredEnvironment.PUBLIC_URL
        Push-Location $script:Root
        try {
            & $runtime.Node (Join-Path $PSScriptRoot 'verify-production-build.js')
            if ($LASTEXITCODE -ne 0) { throw 'Effective production configuration validation failed.' }
        } finally { Pop-Location }

        Write-DeployLog 'Running frontend test suite.'
        Push-Location $script:Root
        try { & $runtime.Node $runtime.NpmCli test -- --watchAll=false --runInBand; if ($LASTEXITCODE -ne 0) { throw "Frontend tests failed with exit code $LASTEXITCODE." } }
        finally { Pop-Location }

        $env:GENERATE_SOURCEMAP = 'false'
        Write-DeployLog 'Building production frontend with validated public configuration.'
        Push-Location $script:Root
        try { & $runtime.Node $runtime.NpmCli run build; if ($LASTEXITCODE -ne 0) { throw "Production build failed with exit code $LASTEXITCODE." } }
        finally { Pop-Location }

        $buildRoot = $script:BuildRoot
        Push-Location $script:Root
        try {
            & $runtime.Node (Join-Path $PSScriptRoot 'verify-production-build.js') --verify-bundle
            if ($LASTEXITCODE -ne 0) { throw 'Compiled production configuration validation failed.' }
        } finally { Pop-Location }
        $manifest = Get-AllowedBuildManifest -RepositoryRoot $script:Root -BuildRoot $buildRoot
        if (-not [string]::IsNullOrWhiteSpace($ApprovedManifestPath)) {
            $approvedFullPath = [IO.Path]::GetFullPath($ApprovedManifestPath)
            $approvedPrefix = [IO.Path]::GetFullPath($script:LogRoot).TrimEnd('\') + '\'
            if (-not $approvedFullPath.StartsWith($approvedPrefix, [StringComparison]::OrdinalIgnoreCase) -or (Get-Item -LiteralPath $approvedFullPath -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Approved manifest must be a regular file inside deployment-logs.' }
            if ((Get-FileHash -LiteralPath $approvedFullPath -Algorithm SHA256).Hash -cne $ExpectedManifestSha256.ToUpperInvariant()) { throw 'Approved manifest SHA-256 changed. No remote files were modified.' }
            $approved = Get-Content -LiteralPath $approvedFullPath -Raw | ConvertFrom-Json
            $approvedEntries = @($approved.files | ForEach-Object { '{0}|{1}|{2}' -f $_.path, $_.size, $_.sha256 } | Sort-Object)
            $currentEntries = @($manifest | ForEach-Object { '{0}|{1}|{2}' -f $_.path, $_.size, $_.sha256 } | Sort-Object)
            if (($approvedEntries -join "`n") -cne ($currentEntries -join "`n") -or $manifest.Count -ne 27) { throw 'Current build artifacts differ from the approved 27-file manifest. No remote files were modified.' }
            Write-DeployLog 'Current build matches the exact approved manifest file list and SHA-256.'
        }
        $manifestRecord = [ordered]@{ application = 'NEWERP'; runId = $script:RunId; productionUrl = $script:Config.productionUrl; build = [ordered]@{ node = $nodeVersion; npm = $npmVersion }; files = $manifest }
        if (-not (Test-Path -LiteralPath $script:LogRoot)) { New-Item -ItemType Directory -Path $script:LogRoot -Force | Out-Null }
        $manifestRecord | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $script:ManifestPath -Encoding UTF8
        Write-DeployLog ("Deployment manifest created: {0} files." -f $manifest.Count)
    }
    else {
        $manifest = @()
        $buildRoot = $script:BuildRoot
    }

    $credentialPath = Expand-DeployPath $script:Config.credentialPath
    if (-not (Test-Path -LiteralPath $credentialPath -PathType Leaf)) { throw 'DPAPI credential file was not found for the current Windows user.' }
    $encryptedCredential = [IO.File]::ReadAllText($credentialPath).Trim()
    if ([string]::IsNullOrWhiteSpace($encryptedCredential)) { throw 'DPAPI credential file is empty.' }
    Write-DeployLog 'Opening explicit FTPS connection with certificate validation enabled.'
    if ($TestConnection) {
        $markers = Invoke-RemoteReadOnly -EncryptedCredential $encryptedCredential -Operation {
            param($connectedSession)
            $result = @{}
            foreach ($marker in @('index.html', 'manifest.json', 'favicon.ico', 'favicon.svg')) {
                $markerPath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $marker
                $result[$marker] = $connectedSession.FileExists($markerPath)
            }
            return $result
        }
        foreach ($marker in $markers.Keys) { Write-DeployLog ("Read-only NEWERP root marker {0}: {1}" -f $marker, $(if ($markers[$marker]) { 'present' } else { 'missing' })) }
        return
    }

    $existingRemote = Invoke-RemoteReadOnly -EncryptedCredential $encryptedCredential -Operation {
        param($connectedSession)
        $result = @{}
        foreach ($entry in $manifest) {
            $remotePath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
            $result[$entry.path] = $connectedSession.FileExists($remotePath)
        }
        return $result
    }
        $plan = @($manifest | ForEach-Object {
            [pscustomobject]@{ path = $_.path; action = $(if ($existingRemote[$_.path]) { 'backup then overwrite' } else { 'upload' }); bytes = $_.size }
        })
        Write-DeployLog ("Remote plan: {0} files; index.html will be uploaded last; no remote deletion is permitted." -f $plan.Count)
        if (-not [string]::IsNullOrWhiteSpace($ApprovedManifestPath)) {
            $mainBundleEntry = @($manifest | Where-Object { $_.path -match '^static/js/main\.[A-Za-z0-9_.-]+\.chunk\.js$' })
            $precacheEntry = @($manifest | Where-Object { $_.path -match '^precache-manifest\.[A-Za-z0-9_.-]+\.js$' })
            if ($mainBundleEntry.Count -ne 1 -or $precacheEntry.Count -ne 1) { throw 'Approved manifest is missing the current versioned NEWERP main bundle or precache manifest.' }
            $expectedNew = @($mainBundleEntry[0].path, $precacheEntry[0].path) | Sort-Object
            $expectedOverwrite = @($manifest | Where-Object { $_.path -notin $expectedNew } | ForEach-Object path | Sort-Object)
            $actualOverwrite = @($plan | Where-Object { $_.action -eq 'backup then overwrite' } | ForEach-Object path | Sort-Object)
            $actualNew = @($plan | Where-Object { $_.action -eq 'upload' } | ForEach-Object path | Sort-Object)
            if ($plan.Count -ne 27 -or $actualNew.Count -ne 2 -or $actualOverwrite.Count -ne 25 -or ($actualNew -join "`n") -cne ($expectedNew -join "`n") -or ($actualOverwrite -join "`n") -cne ($expectedOverwrite -join "`n") -or $plan[-1].path -cne 'index.html') { throw 'Remote plan differs from the approved 27-file plan (2 new, 25 existing) or index-last order. No remote files were modified.' }
            Write-DeployLog 'Remote plan matches the exact approved file map; index.html is last.'
        }
        if (-not $Deploy) {
            $plan | Format-Table -AutoSize
            Write-DeployLog 'Dry run complete. No remote files were changed.'
        return
        }

        $session = New-ConnectedFtpsSession -EncryptedCredential $encryptedCredential
        try {
        $backupRoot = Join-Path (Join-Path $script:Root $script:Config.backupDirectory) $script:RunId
        New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
        $transfer = New-Object WinSCP.TransferOptions
        $transfer.TransferMode = [WinSCP.TransferMode]::Binary
        $transfer.OverwriteMode = [WinSCP.OverwriteMode]::Overwrite
        foreach ($entry in $manifest) {
            $remotePath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
            if ($existingRemote[$entry.path]) {
                $localBackup = Join-Path $backupRoot $entry.path
                $localParent = Split-Path -Parent $localBackup
                if (-not (Test-Path -LiteralPath $localParent)) { New-Item -ItemType Directory -Path $localParent -Force | Out-Null }
                $session.GetFiles($remotePath, $localBackup, $false, $transfer).Check()
                Write-DeployLog ("Backed up existing remote artifact: {0}" -f $entry.path)
            }
        }
        $directories = @($manifest | ForEach-Object { Split-Path -Parent $_.path.Replace('/', '\') } | Where-Object { $_ } | Sort-Object -Unique)
        foreach ($directory in $directories) {
            $remoteDirectory = Join-ValidatedRemoteDirectory -RemoteRoot $script:Config.remoteRoot -RelativePath $directory.Replace('\', '/')
            if (-not $session.FileExists($remoteDirectory)) { $session.CreateDirectory($remoteDirectory) | Out-Null }
        }
        foreach ($entry in @($manifest | Where-Object { $_.path -ne 'index.html' }) + @($manifest | Where-Object { $_.path -eq 'index.html' })) {
            $localPath = Assert-ManifestArtifactCurrent -RepositoryRoot $script:Root -BuildRoot $buildRoot -Entry $entry
            $remotePath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
            $session.PutFiles($localPath, $remotePath, $false, $transfer).Check()
            Write-DeployLog ("Uploaded build artifact: {0}" -f $entry.path)
        }
        $verifyRoot = Join-Path (Join-Path $script:Root $script:Config.logDirectory) "verify-$script:RunId"
        foreach ($entry in $manifest) {
            $remotePath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
            $localVerify = Join-Path $verifyRoot ($entry.path.Replace('/', '\'))
            $verifyParent = Split-Path -Parent $localVerify
            if (-not (Test-Path -LiteralPath $verifyParent)) { New-Item -ItemType Directory -Path $verifyParent -Force | Out-Null }
            $session.GetFiles($remotePath, $localVerify, $false, $transfer).Check()
            if ((Get-FileHash -LiteralPath $localVerify -Algorithm SHA256).Hash.ToLowerInvariant() -cne $entry.sha256) { throw ("Remote verification failed for {0}. Deployment stopped; no remote cleanup was attempted." -f $entry.path) }
        }
        Write-DeployLog ("Remote SHA-256 verification passed for all {0} artifacts." -f $manifest.Count)
        Write-DeployLog ("Deployment completed. Local rollback copies: {0}" -f $backupRoot)
        }
        finally {
            $session.Dispose()
            Save-SanitizedWinScpLog -RawPath ([string]$session.DiagnosticLogPath)
        }

}
catch {
    Write-Error $_.Exception.Message
    if (Test-Path -LiteralPath $script:LogPath) { Write-DeployLog 'Operation failed. No automatic remote cleanup or deletion was attempted.' }
    exit 1
}
