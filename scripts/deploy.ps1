[CmdletBinding()]
param(
    [switch]$Deploy,
    [switch]$ApproveProduction,
    [switch]$TestConnection,
    [switch]$UseApprovedBuild,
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

function Assert-SafeCraEnvironmentFiles {
    $names = @('.env.local', '.env.production.local', '.env.development', '.env.development.local', '.env.test', '.env.test.local')
    $present = @($names | Where-Object { Test-Path -LiteralPath (Join-Path $script:Root $_) })
    if ($present.Count -gt 0) {
        throw 'Build stopped because CRA local, development, or test dotenv overrides are present. Only .env and .env.production may participate in a Production build.'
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
    $session.ReconnectTime = [TimeSpan]::FromSeconds(60)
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

if (-not $TestConnection) {
    $pinnedManifest = Join-Path $script:LogRoot 'candidate-arrange-compare-2-frontend.json'
    $pinnedHash = '1D1CA1C897F6DE52D7D07512CF484BA0D969A0607E71F3E8ED0B89B45DB9902F'
    if ($ApprovedManifestPath -and [IO.Path]::GetFullPath($ApprovedManifestPath) -ine $pinnedManifest) { throw 'Unexpected release manifest path.' }
    if ($ExpectedManifestSha256 -and $ExpectedManifestSha256 -ine $pinnedHash) { throw 'Unexpected release manifest hash.' }
    $ApprovedManifestPath = $pinnedManifest
    $ExpectedManifestSha256 = $pinnedHash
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
        if (-not $UseApprovedBuild) {
        Assert-SafeCraEnvironmentFiles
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
        }
        $buildRoot = $script:BuildRoot
        $manifest = Get-AllowedBuildManifest -RepositoryRoot $script:Root -BuildRoot $buildRoot
        if ($manifest.Count -ne [int]$script:Config.releaseCandidateArtifactCount) { throw 'Current production build does not match the explicitly configured 145-file release candidate. No remote files were modified.' }
        if (-not [string]::IsNullOrWhiteSpace($ApprovedManifestPath)) {
            $approvedFullPath = [IO.Path]::GetFullPath($ApprovedManifestPath)
            $approvedPrefix = [IO.Path]::GetFullPath($script:LogRoot).TrimEnd('\') + '\'
            if (-not $approvedFullPath.StartsWith($approvedPrefix, [StringComparison]::OrdinalIgnoreCase) -or (Get-Item -LiteralPath $approvedFullPath -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Approved manifest must be a regular file inside deployment-logs.' }
            if ((Get-FileHash -LiteralPath $approvedFullPath -Algorithm SHA256).Hash -cne $ExpectedManifestSha256.ToUpperInvariant()) { throw 'Approved manifest SHA-256 changed. No remote files were modified.' }
            $approved = Get-Content -LiteralPath $approvedFullPath -Raw | ConvertFrom-Json
            $approvedEntries = @($approved.files | ForEach-Object { '{0}|{1}|{2}' -f $_.path, $_.size, $_.sha256 } | Sort-Object)
            $currentEntries = @($manifest | ForEach-Object { '{0}|{1}|{2}' -f $_.path, $_.size, $_.sha256 } | Sort-Object)
            if (($approvedEntries -join "`n") -cne ($currentEntries -join "`n") -or $manifest.Count -ne [int]$script:Config.releaseCandidateArtifactCount) { throw 'Current build artifacts differ from the approved 145-file release candidate manifest. No remote files were modified.' }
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

    $expectedBaselineManifest = 'deployment-logs/route-isolation-20261210T074223Z/route-only/deployment-logs/manifest-20261210T084315Z.json'
    $expectedBaselineSha256 = '50df28e1c9aececbd7bc595dd9ca5e6f7cfefcc04d4be82e0c1d8f272da7037f'
    if ($script:Config.remoteBaselineManifest -cne $expectedBaselineManifest -or $script:Config.remoteBaselineManifestSha256 -cne $expectedBaselineSha256) { throw 'Trusted remote baseline configuration differs from the pinned Production release.' }
    $expectedPreviousProductionManifest = 'deployment-logs/manifest-20261228T175015Z.json'
    $expectedPreviousProductionSha256 = 'd100bf404db46fbea1f43589faf4011cb3fa19e0ea1de9fd4477ee320e750db9'
    if ($script:Config.previousProductionManifest -cne $expectedPreviousProductionManifest -or $script:Config.previousProductionManifestSha256 -cne $expectedPreviousProductionSha256) { throw 'Previous approved Production manifest differs from the pinned release.' }
    $baselinePath = [IO.Path]::GetFullPath((Join-Path $script:Root $script:Config.remoteBaselineManifest))
    $baselinePrefix = [IO.Path]::GetFullPath($script:LogRoot).TrimEnd('\') + '\'
    if (-not $baselinePath.StartsWith($baselinePrefix, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $baselinePath -PathType Leaf) -or ((Get-Item -LiteralPath $baselinePath -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Trusted remote baseline manifest path is invalid.' }
    if ((Get-FileHash -LiteralPath $baselinePath -Algorithm SHA256).Hash.ToLowerInvariant() -cne $script:Config.remoteBaselineManifestSha256) { throw 'Trusted remote baseline manifest integrity check failed.' }
    $baselineManifest = Get-Content -LiteralPath $baselinePath -Raw | ConvertFrom-Json
    if ($baselineManifest.application -cne 'NEWERP' -or $baselineManifest.productionUrl -cne $script:Config.productionUrl -or @($baselineManifest.files).Count -ne 28) { throw 'Trusted remote baseline manifest identity is invalid.' }
    $script:RemoteBaseline = @{}
    foreach ($baselineEntry in $baselineManifest.files) {
        if (-not (Test-DeploymentArtifactPath -Path ([string]$baselineEntry.path)) -or [long]$baselineEntry.size -le 0 -or [string]$baselineEntry.sha256 -cnotmatch '^[0-9a-f]{64}$' -or $script:RemoteBaseline.ContainsKey([string]$baselineEntry.path)) { throw 'Trusted remote baseline manifest contains invalid or duplicate artifact entries.' }
        $script:RemoteBaseline[[string]$baselineEntry.path] = [string]$baselineEntry.sha256
    }
    $previousProductionPath = [IO.Path]::GetFullPath((Join-Path $script:Root $script:Config.previousProductionManifest))
    if (-not $previousProductionPath.StartsWith($baselinePrefix, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $previousProductionPath -PathType Leaf) -or ((Get-Item -LiteralPath $previousProductionPath -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Previous approved Production manifest path is invalid.' }
    if ((Get-FileHash -LiteralPath $previousProductionPath -Algorithm SHA256).Hash.ToLowerInvariant() -cne $script:Config.previousProductionManifestSha256) { throw 'Previous approved Production manifest integrity check failed.' }
    $previousProductionManifest = Get-Content -LiteralPath $previousProductionPath -Raw | ConvertFrom-Json
    if ($previousProductionManifest.application -cne 'NEWERP' -or $previousProductionManifest.productionUrl -cne $script:Config.productionUrl -or @($previousProductionManifest.files).Count -ne 142) { throw 'Previous approved Production manifest identity is invalid.' }
    $script:PreviousProduction = @{}
    foreach ($previousEntry in $previousProductionManifest.files) {
        if (-not (Test-DeploymentArtifactPath -Path ([string]$previousEntry.path)) -or [long]$previousEntry.size -le 0 -or [string]$previousEntry.sha256 -cnotmatch '^[0-9a-f]{64}$' -or $script:PreviousProduction.ContainsKey([string]$previousEntry.path)) { throw 'Previous approved Production manifest contains invalid or duplicate artifact entries.' }
        $script:PreviousProduction[[string]$previousEntry.path] = [string]$previousEntry.sha256
    }

    # Live files of run 20261229T025722Z (this release under its first file names) and the restored index.html, reviewed 2026-12-29.
    $script:ReviewedRemote = @{
        'index.html' = 'b01a6c741f7d2b84fc36ed9d7aa1f3ea1770b2a802a2a14302005d92824ce48f'
        'asset-manifest.json' = '81b922a5e30ce04917bf4c4f57b78996c05c5b448a2fb674618f25f9e1609b44'
        'service-worker.js' = '568fdc5478e18c35d2319b74c62b4ec1969e075295bcd976c3d751eb0ad185eb'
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

    # Shared by every FTPS phase: each new session re-verifies TLS, the virtual root and NEWERP markers.
    $openFtpsSession = { New-ConnectedFtpsSession -EncryptedCredential $encryptedCredential }
    $closeFtpsSession = {
        param($connectedSession)
        try { $connectedSession.Dispose() } catch {}
        Save-SanitizedWinScpLog -RawPath ([string]$connectedSession.DiagnosticLogPath)
    }
    $logReconnect = {
        param($attempt, $delay, $message, $done)
        $safeMessage = ConvertTo-SanitizedWinScpLine -Line $message -Username ([string]$script:Config.username)
        Write-DeployLog ("FTPS connection lost after {0} items ({1}); reconnecting and resuming (attempt {2}/10 without progress, backoff {3}s)." -f $done, $safeMessage, $attempt, $delay)
    }

    $remoteState = @{}
    $tempRoot = New-FrontendPrivateTempDirectory
    $transfer = New-Object WinSCP.TransferOptions
    $transfer.TransferMode = [WinSCP.TransferMode]::Binary
    try {
        Invoke-ResumableFtpsSteps -SessionFactory $openFtpsSession -CloseSession $closeFtpsSession -OnRetry $logReconnect -Items @($manifest) -Step {
            param($connectedSession, $entry)
            $remotePath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
            if (-not $connectedSession.FileExists($remotePath)) {
                $remoteState[$entry.path] = [pscustomobject]@{ exists = $false; sha256 = $null; size = $null }
                return
            }
            $remoteInfo = $connectedSession.GetFileInfo($remotePath)
            if ([string]$remoteInfo.FileType -cne '-' -or [long]$remoteInfo.Length -lt 0) { throw ("Remote artifact type or size is invalid: {0}." -f $entry.path) }
            $downloadPath = Join-Path $tempRoot ("remote-{0:D3}.bin" -f $remoteState.Count)
            if (-not (Test-FrontendPrivateTempPath -Path (Split-Path -Parent $downloadPath))) { throw 'Remote hash download escaped its secured temporary directory.' }
            $connectedSession.GetFiles($remotePath, $downloadPath, $false, $transfer).Check()
            $downloadItem = Get-Item -LiteralPath $downloadPath -Force
            if ($downloadItem.PSIsContainer -or ($downloadItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0 -or [long]$downloadItem.Length -ne [long]$remoteInfo.Length) { throw ("Remote artifact download size or type verification failed: {0}." -f $entry.path) }
            $remoteHash = (Get-FileHash -LiteralPath $downloadPath -Algorithm SHA256).Hash.ToLowerInvariant()
            $baselineHash = if ($script:RemoteBaseline.ContainsKey([string]$entry.path)) { [string]$script:RemoteBaseline[[string]$entry.path] } else { '' }
            $previousProductionHash = if ($script:PreviousProduction.ContainsKey([string]$entry.path)) { [string]$script:PreviousProduction[[string]$entry.path] } else { '' }
            $trusted = (Test-RemoteArtifactHashBaseline -RemoteHash $remoteHash -CurrentHash ([string]$entry.sha256) -BaselineHash $baselineHash -PreviousProductionHash $previousProductionHash) -or ($script:ReviewedRemote.ContainsKey([string]$entry.path) -and $script:ReviewedRemote[[string]$entry.path] -ceq $remoteHash)
            Remove-Item -LiteralPath $downloadPath -Force
            $remoteState[$entry.path] = [pscustomobject]@{ exists = $true; trusted = $trusted; sha256 = $remoteHash; size = [long]$remoteInfo.Length }
        }
    }
    finally {
        if (Test-Path -LiteralPath $tempRoot) { Remove-FrontendPrivateTempDirectory -Path $tempRoot }
    }
    $existingRemote = @{}
    foreach ($entry in $manifest) { $existingRemote[$entry.path] = [bool]$remoteState[$entry.path].exists }
    $untrustedRemote = @($manifest | Where-Object { $remoteState[$_.path].exists -and -not $remoteState[$_.path].trusted })
        $plan = @($manifest | ForEach-Object {
            $action = if (-not $existingRemote[$_.path]) { 'upload' } elseif (-not $remoteState[$_.path].trusted) { 'blocked: unexplained remote change' } else { 'backup then overwrite' }
            [pscustomobject]@{ path = $_.path; action = $action; bytes = $_.size; localSha256 = $_.sha256; remoteSha256 = $remoteState[$_.path].sha256 }
        })
        $preflightPath = Join-Path $script:LogRoot "preflight-$script:RunId.json"
        $preflightRecord = [ordered]@{ application = 'NEWERP'; runId = $script:RunId; status = $(if ($untrustedRemote.Count -gt 0) { 'blocked_unexplained_remote_changes' } else { 'read_only_dry_run_passed' }); manifestSha256 = (Get-FileHash -LiteralPath $script:ManifestPath -Algorithm SHA256).Hash.ToLowerInvariant(); baselineManifestSha256 = $script:Config.remoteBaselineManifestSha256; files = @($plan) }
        $preflightRecord | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $preflightPath -Encoding UTF8
        if ($untrustedRemote.Count -gt 0) { Write-DeployLog ("Read-only preflight blocked: {0} existing artifacts differ from the current release, previous approved Production release, and trusted baseline." -f $untrustedRemote.Count) }
        else { Write-DeployLog ("Remote plan: {0} files; all existing remote SHA-256 values match the current release, previous approved Production release, or trusted baseline; index.html will be uploaded last; no remote deletion is permitted." -f $plan.Count) }
        Write-DeployLog ("Read-only preflight hash report saved: {0}" -f $preflightPath.Substring($script:Root.Length + 1).Replace('\', '/'))
        if ($untrustedRemote.Count -gt 0) { throw 'Read-only FTPS preflight found existing remote files that differ from the current build and trusted baseline; no files were written.' }
        if (-not [string]::IsNullOrWhiteSpace($ApprovedManifestPath)) {
            $actualOverwrite = @($plan | Where-Object { $_.action -eq 'backup then overwrite' } | ForEach-Object path | Sort-Object)
            $actualNew = @($plan | Where-Object { $_.action -eq 'upload' } | ForEach-Object path | Sort-Object)
            $invalidActions = @($plan | Where-Object { $_.action -notin @('upload', 'backup then overwrite') })
            if ($plan.Count -ne [int]$script:Config.releaseCandidateArtifactCount -or ($actualNew.Count + $actualOverwrite.Count) -ne $plan.Count -or $invalidActions.Count -ne 0 -or $plan[-1].path -cne 'index.html') { throw 'Remote plan differs from the exact approved 145-file release candidate manifest or index-last order. No remote files were modified.' }
            Write-DeployLog ("Remote plan contains only the exact approved manifest paths: {0} new uploads and {1} backed-up overwrites; index.html is last." -f $actualNew.Count, $actualOverwrite.Count)
            Write-DeployLog ("Artifacts still to send: {0}; the others already match this release." -f @(Select-PendingArtifact -Entries $manifest -RemoteState $remoteState).Count)
        }
        if (-not $Deploy) {
            $plan | Format-Table -AutoSize
            Write-DeployLog 'Dry run complete. No remote files were changed.'
        return
        }

        $backupRoot = Join-Path (Join-Path $script:Root $script:Config.backupDirectory) $script:RunId
        New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
        $transfer = New-Object WinSCP.TransferOptions
        $transfer.TransferMode = [WinSCP.TransferMode]::Binary
        $transfer.OverwriteMode = [WinSCP.OverwriteMode]::Overwrite
        $uploadOrder = @($manifest | Where-Object { $_.path -ne 'index.html' }) + @($manifest | Where-Object { $_.path -eq 'index.html' })
        $uploadOrder = @(Select-PendingArtifact -Entries $uploadOrder -RemoteState $remoteState)
        Write-DeployLog ("{0} of {1} artifacts are already live and will not be sent again." -f ($manifest.Count - $uploadOrder.Count), $manifest.Count)
        $rollbackEntries = @($uploadOrder | Where-Object { $existingRemote[$_.path] })

        Invoke-ResumableFtpsSteps -SessionFactory $openFtpsSession -CloseSession $closeFtpsSession -OnRetry $logReconnect -Items @($uploadOrder | Where-Object { $existingRemote[$_.path] }) -Step {
            param($session, $entry)
            $remotePath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
            $localBackup = Join-Path $backupRoot $entry.path
            $localParent = Split-Path -Parent $localBackup
            if (-not (Test-Path -LiteralPath $localParent)) { New-Item -ItemType Directory -Path $localParent -Force | Out-Null }
            $session.GetFiles($remotePath, $localBackup, $false, $transfer).Check()
            if ((Get-FileHash -LiteralPath $localBackup -Algorithm SHA256).Hash.ToLowerInvariant() -cne [string]$remoteState[$entry.path].sha256) { throw ("Remote artifact changed after preflight; no upload was started: {0}." -f $entry.path) }
            Write-DeployLog ("Backed up existing remote artifact: {0}" -f $entry.path)
        }
        $directories = @($uploadOrder | ForEach-Object { Split-Path -Parent $_.path.Replace('/', '\') } | Where-Object { $_ } | Sort-Object -Unique)
        Invoke-ResumableFtpsSteps -SessionFactory $openFtpsSession -CloseSession $closeFtpsSession -OnRetry $logReconnect -Items $directories -Step {
            param($session, $directory)
            $remoteDirectory = Join-ValidatedRemoteDirectory -RemoteRoot $script:Config.remoteRoot -RelativePath $directory.Replace('\', '/')
            if (-not $session.FileExists($remoteDirectory)) { $session.CreateDirectory($remoteDirectory) | Out-Null }
        }
        try {
        Invoke-ResumableFtpsSteps -SessionFactory $openFtpsSession -CloseSession $closeFtpsSession -OnRetry $logReconnect -Items $uploadOrder -Step {
            param($session, $entry)
            $localPath = Assert-ManifestArtifactCurrent -RepositoryRoot $script:Root -BuildRoot $buildRoot -Entry $entry
            $remotePath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
            $session.PutFiles($localPath, $remotePath, $false, $transfer).Check()
            Write-DeployLog ("Uploaded build artifact: {0}" -f $entry.path)
        }
        $verifyRoot = Join-Path (Join-Path $script:Root $script:Config.logDirectory) "verify-$script:RunId"
        Invoke-ResumableFtpsSteps -SessionFactory $openFtpsSession -CloseSession $closeFtpsSession -OnRetry $logReconnect -Items @($manifest) -Step {
            param($session, $entry)
            $remotePath = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
            $localVerify = Join-Path $verifyRoot ($entry.path.Replace('/', '\'))
            $verifyParent = Split-Path -Parent $localVerify
            if (-not (Test-Path -LiteralPath $verifyParent)) { New-Item -ItemType Directory -Path $verifyParent -Force | Out-Null }
            $session.GetFiles($remotePath, $localVerify, $false, $transfer).Check()
            if ((Get-FileHash -LiteralPath $localVerify -Algorithm SHA256).Hash.ToLowerInvariant() -cne $entry.sha256) { throw ("Remote verification failed for {0}. Deployment stopped; no remote cleanup was attempted." -f $entry.path) }
        }
        Write-DeployLog ("Remote SHA-256 verification passed for all {0} artifacts." -f $manifest.Count)
        Write-DeployLog ("Deployment completed. Local rollback copies: {0}" -f $backupRoot)
        } catch {
            $failure = $_
            if ([string]$failure.Exception.Message -like 'FTPS reconnect limit reached*') {
                # The server keeps refusing us, so a rollback would fail the same way. Rerunning resumes safely:
                # its preflight trusts files that already match this release.
                Write-DeployLog ("Upload interrupted by repeated connection loss; Production may hold a mix of old and new files until this release is rerun. Original files: {0}" -f $backupRoot)
                throw $failure
            }
            Invoke-ResumableFtpsSteps -SessionFactory $openFtpsSession -CloseSession $closeFtpsSession -OnRetry $logReconnect -Items $rollbackEntries -Step {
                param($session, $entry)
                $backup = Join-Path $backupRoot $entry.path
                $expected = [string]$remoteState[$entry.path].sha256
                if ((Get-FileHash -LiteralPath $backup -Algorithm SHA256).Hash.ToLowerInvariant() -cne $expected) { throw 'Rollback backup hash mismatch.' }
                $remote = Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $entry.path
                $session.PutFiles($backup, $remote, $false, $transfer).Check()
                $verify = Join-Path $backupRoot 'rollback-verify.tmp'
                $session.GetFiles($remote, $verify, $false, $transfer).Check()
                if ((Get-FileHash -LiteralPath $verify -Algorithm SHA256).Hash.ToLowerInvariant() -cne $expected) { throw 'Rollback remote verification failed.' }
            }
            Write-DeployLog 'Existing artifacts restored and verified; index.html restored last.'
            throw $failure
        }

}
catch {
    Write-Error $_.Exception.Message
    if (Test-Path -LiteralPath $script:LogPath) { Write-DeployLog 'Operation failed. No automatic remote cleanup or deletion was attempted.' }
    exit 1
}
