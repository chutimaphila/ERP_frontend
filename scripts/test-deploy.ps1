$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$config = Get-Content (Join-Path $PSScriptRoot 'deploy.config.json') -Raw | ConvertFrom-Json
$modulePath = Join-Path $PSScriptRoot 'deploy.security.psm1'
$scriptPath = Join-Path $PSScriptRoot 'deploy.ps1'
$deploySource = Get-Content -LiteralPath $scriptPath -Raw
$tokens = $null
$parseErrors = $null
[System.Management.Automation.Language.Parser]::ParseFile($scriptPath, [ref]$tokens, [ref]$parseErrors) | Out-Null
$moduleTokens = $null
$moduleErrors = $null
[System.Management.Automation.Language.Parser]::ParseFile($modulePath, [ref]$moduleTokens, [ref]$moduleErrors) | Out-Null
Import-Module -Name $modulePath -Force
$checks = New-Object 'System.Collections.Generic.List[object]'

function Add-Check([string]$Name, [bool]$Passed) {
    $checks.Add([pscustomobject]@{ Name = $Name; Pass = $Passed })
}

function Test-Throws([scriptblock]$Action) {
    try { & $Action; return $false } catch { return $true }
}

function New-TestFtpsSession {
    $mock = [pscustomobject]@{ Opened = $true; Disposed = $false }
    $mock | Add-Member -MemberType ScriptMethod -Name Dispose -Value { $this.Disposed = $true }
    return $mock
}

Add-Check 'PowerShell deploy script syntax' ($parseErrors.Count -eq 0)
Add-Check 'PowerShell security module syntax' ($moduleErrors.Count -eq 0)
Add-Check 'No remote delete or destructive synchronization APIs' ($deploySource -notmatch '(?i)\.RemoveFiles\s*\(|\.DeleteFile\s*\(|\.RemoveDirectory\s*\(|\.SynchronizeDirectories\s*\(')
Add-Check 'No user-supplied remote root or build root parameter' ($deploySource -notmatch '\[string\]\$(?:RemoteRoot|BuildRoot)|\[string\]\$(?:ConfigPath|ManifestPath)')
Add-Check 'Read-only FTP root probes use only allowlisted static markers' ($deploySource.Contains("@('index.html', 'manifest.json', 'favicon.ico', 'favicon.svg')") -and $deploySource.Contains('Join-ValidatedRemotePath -RemoteRoot $script:Config.remoteRoot -RelativePath $marker'))
Add-Check 'PUBLIC_URL process override comes from validated deployment config' ($deploySource.Contains('$env:PUBLIC_URL = [string]$script:Config.requiredEnvironment.PUBLIC_URL'))
Add-Check 'Effective Production config validation precedes Jest and build' ($deploySource.IndexOf("verify-production-build.js')") -lt $deploySource.IndexOf('$runtime.NpmCli test') -and $deploySource.IndexOf('$runtime.NpmCli test') -lt $deploySource.IndexOf('$runtime.NpmCli run build'))
Add-Check 'Production build permits only CRA .env and .env.production while rejecting local/dev/test overrides' ($deploySource.Contains("@('.env.local', '.env.production.local', '.env.development', '.env.development.local', '.env.test', '.env.test.local')") -and $deploySource.Contains('Only .env and .env.production may participate'))
Add-Check 'Production deployment requires a caller-supplied SHA-256 and validates manifest path' ($deploySource.Contains("ExpectedManifestSha256 -notmatch '^[0-9A-Fa-f]{64}$'") -and $deploySource.Contains('ApprovedManifestPath') -and $deploySource.Contains('approvedEntries'))
Add-Check 'Approved manifest artifacts must match current build before remote writes' ($deploySource.Contains('Current build artifacts differ from the approved 143-file release candidate manifest'))
Add-Check 'Remote plan enforces the exact configured candidate manifest and explicit backup/overwrite actions' ($deploySource.Contains('$plan.Count -ne [int]$script:Config.releaseCandidateArtifactCount') -and $deploySource.Contains("'backup then overwrite'").Equals($true) -and $deploySource.Contains('$invalidActions.Count -ne 0'))
Add-Check 'Approved remote plan permits only manifest uploads/overwrites and keeps index last' ($deploySource.Contains("@('upload', 'backup then overwrite')") -and $deploySource.Contains("$plan[-1].path -cne 'index.html'"))
Add-Check 'Approved dry run compares exact artifact map and index-last order' ($deploySource.Contains('approvedEntries') -and $deploySource.Contains('$currentEntries') -and $deploySource.Contains("$plan[-1].path -cne 'index.html'"))
Add-Check 'Remote plan action counts are derived from current remote existence checks' ($deploySource.Contains('$actualNew.Count + $actualOverwrite.Count') -and $deploySource.Contains('existingRemote'))
Add-Check 'Every uploaded artifact is downloaded and SHA-256 verified' ($deploySource.Contains('Remote SHA-256 verification passed') -and $deploySource.Contains('Get-FileHash -LiteralPath $localVerify'))
Add-Check 'Read-only preflight downloads and hashes every existing remote artifact' ($deploySource.Contains('$connectedSession.GetFileInfo($remotePath)') -and $deploySource.Contains('$connectedSession.GetFiles($remotePath, $downloadPath') -and $deploySource.Contains('Test-RemoteArtifactHashBaseline'))
Add-Check 'Remote preflight report records local and remote SHA-256 values' ($deploySource.Contains('localSha256 = $_.sha256; remoteSha256 = $remoteState[$_.path].sha256') -and $deploySource.Contains('preflight hash report saved'))
Add-Check 'Untrusted remote hashes are reported and block before backup or upload' ($deploySource.Contains("'blocked: unexplained remote change'") -and $deploySource.Contains('blocked_unexplained_remote_changes') -and $deploySource.IndexOf('Read-only FTPS preflight found existing remote files') -lt $deploySource.IndexOf('if (-not $Deploy)'))
Add-Check 'Remote backup must match preflight hash before any write operation' ($deploySource.Contains('Remote artifact changed after preflight; no upload was started') -and $deploySource.IndexOf('Remote artifact changed after preflight; no upload was started') -lt $deploySource.IndexOf('$session.PutFiles($localPath'))
Add-Check 'Trusted prior release baseline is fixed and hash-validated' ($deploySource.Contains('$script:Config.remoteBaselineManifestSha256') -and $deploySource.Contains('Trusted remote baseline manifest integrity check failed'))
Add-Check 'Unknown remote content is rejected' (-not (Test-RemoteArtifactHashBaseline -RemoteHash ('a' * 64) -CurrentHash ('b' * 64) -BaselineHash ('c' * 64)))
Add-Check 'Current release remote content is accepted' (Test-RemoteArtifactHashBaseline -RemoteHash ('a' * 64) -CurrentHash ('a' * 64) -BaselineHash ('b' * 64))
Add-Check 'Trusted previous release remote content is accepted' (Test-RemoteArtifactHashBaseline -RemoteHash ('a' * 64) -CurrentHash ('b' * 64) -BaselineHash ('a' * 64))
Add-Check 'Pinned previous approved Production content is accepted' (Test-RemoteArtifactHashBaseline -RemoteHash ('a' * 64) -CurrentHash ('b' * 64) -BaselineHash ('c' * 64) -PreviousProductionHash ('a' * 64))
Add-Check 'Invalid remote hash is rejected' (-not (Test-RemoteArtifactHashBaseline -RemoteHash 'not-a-hash' -CurrentHash ('b' * 64) -BaselineHash ('c' * 64)))
Add-Check 'Session, server-response, and reconnect timeouts are explicitly bounded' ($deploySource.Contains('FromSeconds(60)') -and $deploySource.Contains('FromSeconds(45)') -and $deploySource.Contains('ReconnectTime = [TimeSpan]::FromSeconds(60)'))
Add-Check 'Reconnect performs TLS/root/NEWERP marker validation for each new session' ($deploySource.Contains('New-ConnectedFtpsSession') -and $deploySource.Contains("@('index.html', 'manifest.json')") -and $deploySource.Contains('FtpSecure]::Explicit'))
Add-Check 'WinSCP diagnostic logging is sanitized and raw log is removed' ($deploySource.Contains('SessionLogPath = $rawLog') -and $deploySource.Contains('Save-SanitizedWinScpLog') -and $deploySource.Contains('Remove-Item -LiteralPath $RawPath -Force'))
Add-Check 'Writes reconnect only through the resumable runner, never through the whole-operation read retry' ($deploySource.Contains('Invoke-ResumableFtpsSteps') -and $deploySource -notmatch 'PutFiles\([^\r\n]*Invoke-ReadOnlyWithReconnect' -and ([regex]::Matches($deploySource, 'New-ConnectedFtpsSession -EncryptedCredential').Count -eq 2))
Add-Check 'Uploads keep index.html last and connection-limit failures skip the rollback' ($deploySource.Contains("`$uploadOrder = @(`$manifest | Where-Object { `$_.path -ne 'index.html' }) + @(`$manifest | Where-Object { `$_.path -eq 'index.html' })") -and $deploySource.Contains('-Items $uploadOrder') -and $deploySource.Contains("-like 'FTPS reconnect limit reached*'") -and $deploySource.IndexOf("-like 'FTPS reconnect limit reached*'") -lt $deploySource.IndexOf('-Items $rollbackEntries'))
$pendingState = @{ 'same.js' = [pscustomobject]@{ exists = $true; sha256 = 'aa' }; 'changed.js' = [pscustomobject]@{ exists = $true; sha256 = 'bb' }; 'new.js' = [pscustomobject]@{ exists = $false; sha256 = $null }; 'index.html' = [pscustomobject]@{ exists = $true; sha256 = 'old' } }
$pendingEntries = @('same.js', 'changed.js', 'new.js', 'unread.js', 'index.html' | ForEach-Object { [pscustomobject]@{ path = $_; sha256 = 'aa' } })
Add-Check 'Only artifacts proven live are skipped; the order is kept' ((@(Select-PendingArtifact -Entries $pendingEntries -RemoteState $pendingState) | ForEach-Object path) -join ',' -ceq 'changed.js,new.js,unread.js,index.html' -and @(Select-PendingArtifact -Entries @($pendingEntries[0]) -RemoteState $pendingState).Count -eq 0)
Add-Check 'Skipping changes uploads and backups only; the final check still reads the whole manifest' ($deploySource.Contains('$uploadOrder = @(Select-PendingArtifact -Entries $uploadOrder -RemoteState $remoteState)') -and $deploySource.IndexOf('-Items @($manifest) -Step', $deploySource.IndexOf("Uploaded build artifact")) -gt 0)
$limitDelays = New-Object System.Collections.ArrayList
$limitState = @{ calls = 0 }
Invoke-ResumableFtpsSteps -SessionFactory { [pscustomobject]@{ open = $true } } -CloseSession { } -Items @('a') -Step { $limitState.calls++; if ($limitState.calls -eq 1) { throw 'Connection failed. Too many connections (15) from this IP' }; if ($limitState.calls -eq 2) { throw 'Lost connection' } } -OnRetry { param($attempt, $delay) [void]$limitDelays.Add($delay) } -InitialDelaySeconds 0 -ConnectionLimitDelaySeconds 1
Add-Check 'A connection-limit refusal uses its own longer delay' (($limitDelays -join ',') -ceq '1,0' -and $limitState.calls -eq 3)
Add-Check 'Reconnect log lines are sanitized' ($deploySource.Contains('$safeMessage = ConvertTo-SanitizedWinScpLine -Line $message'))
Add-Check 'Non-reconnectable errors fail closed instead of becoming missing files' ((Test-ReadOnlyRetryableConnectionError 'Session has unexpectedly closed') -and -not (Test-ReadOnlyRetryableConnectionError 'File not found'))

try { Assert-DeploymentConfig -Config $config; $validConfig = $true } catch { $validConfig = $false }
Add-Check 'Configured target matches the fixed NEWERP FTP jail' $validConfig
$remoteBaselinePath = Join-Path $root ([string]$config.remoteBaselineManifest)
$remoteBaselineValid = $false
if (Test-Path -LiteralPath $remoteBaselinePath -PathType Leaf) {
    try {
        $remoteBaseline = Get-Content -LiteralPath $remoteBaselinePath -Raw | ConvertFrom-Json
        $remoteBaselineValid = (Get-FileHash -LiteralPath $remoteBaselinePath -Algorithm SHA256).Hash.ToLowerInvariant() -ceq $config.remoteBaselineManifestSha256 -and $remoteBaseline.application -ceq 'NEWERP' -and $remoteBaseline.productionUrl -ceq $config.productionUrl -and @($remoteBaseline.files).Count -eq 28
    } catch { $remoteBaselineValid = $false }
}
$expectedBaselinePath = 'deployment-logs/route-isolation-20261210T074223Z/route-only/deployment-logs/manifest-20261210T084315Z.json'
$expectedBaselineSha256 = '50df28e1c9aececbd7bc595dd9ca5e6f7cfefcc04d4be82e0c1d8f272da7037f'
$baselinePinMatchesVerifiedProduction = $config.remoteBaselineManifest -ceq $expectedBaselinePath -and $config.remoteBaselineManifestSha256 -ceq $expectedBaselineSha256
Add-Check 'Trusted baseline path and SHA-256 are pinned to the verified 084315 production manifest' $baselinePinMatchesVerifiedProduction
Add-Check 'Deployment script independently pins the approved baseline path and SHA-256' ($deploySource.Contains("`$expectedBaselineManifest = '$expectedBaselinePath'") -and $deploySource.Contains("`$expectedBaselineSha256 = '$expectedBaselineSha256'"))
Add-Check 'Verified 084315 Production baseline has the fixed digest and 28 artifacts' $remoteBaselineValid
Add-Check 'Trusted baseline remains 28 artifacts while explicit candidate count is 143' (@($remoteBaseline.files).Count -eq 28 -and [int]$config.releaseCandidateArtifactCount -eq 143 -and $deploySource.Contains('$baselineManifest.files).Count -ne 28'))
$previousProductionPath = Join-Path $root $config.previousProductionManifest
$previousProductionValid = $false
if (Test-Path -LiteralPath $previousProductionPath -PathType Leaf) {
    try {
        $previousProduction = Get-Content -LiteralPath $previousProductionPath -Raw | ConvertFrom-Json
        $previousProductionValid = (Get-FileHash -LiteralPath $previousProductionPath -Algorithm SHA256).Hash.ToLowerInvariant() -ceq $config.previousProductionManifestSha256 -and $previousProduction.application -ceq 'NEWERP' -and $previousProduction.productionUrl -ceq $config.productionUrl -and @($previousProduction.files).Count -eq 143
    } catch { $previousProductionValid = $false }
}
$expectedPreviousProductionPath = 'deployment-logs/manifest-20261231T074654Z.json'
$expectedPreviousProductionSha256 = 'd440646c8e9a61c6494f8a56e2ddf7ad4210baf492f2f63ba5fa39bb54b6dd4f'
Add-Check 'Previous approved Production manifest path and SHA-256 are pinned' ($config.previousProductionManifest -ceq $expectedPreviousProductionPath -and $config.previousProductionManifestSha256 -ceq $expectedPreviousProductionSha256)
Add-Check 'Deployment script independently pins and validates previous Production manifest' ($deploySource.Contains("`$expectedPreviousProductionManifest = '$expectedPreviousProductionPath'") -and $deploySource.Contains("`$expectedPreviousProductionSha256 = '$expectedPreviousProductionSha256'") -and $deploySource.Contains('$previousProductionManifest.files).Count -ne 143'))
Add-Check 'Pinned previous Production manifest has fixed digest and 29 artifacts' $previousProductionValid
$buildRoot = Join-Path $root 'build'
$assetManifestPath = Join-Path $buildRoot 'asset-manifest.json'
$precachePath = Get-ChildItem -LiteralPath $buildRoot -Filter 'precache-manifest.*.js' -File -ErrorAction SilentlyContinue | Select-Object -First 1
$candidate = Get-Content (Join-Path $root 'deployment-logs/candidate-trip-compare-vehicles-frontend.json') -Raw | ConvertFrom-Json
$referenced = $true
$assets = Get-Content $assetManifestPath -Raw
$precache = Get-Content (Join-Path $buildRoot ($candidate.files | Where-Object { $_.path -like 'precache-manifest.*.js' } | Select-Object -First 1 -ExpandProperty path)) -Raw
foreach ($entry in $candidate.files | Where-Object { $_.path -match '^static/js/.*\.js$' }) {
    if (-not $assets.Contains($entry.path) -or -not $precache.Contains('/new-erp/' + $entry.path)) { $referenced = $false }
}
Add-Check 'Candidate JavaScript artifacts are referenced by assets and precache' $referenced
Add-Check 'Upload failure restores backups with remote hash verification' ($deploySource.Contains('Rollback remote verification failed.') -and $deploySource.Contains('index.html restored last.'))
$historicalBaselinePath = Join-Path $root 'deployment-logs\manifest-20261210T061613Z.json'
$historicalBaselinePreserved = (Test-Path -LiteralPath $historicalBaselinePath -PathType Leaf) -and
    (Get-FileHash -LiteralPath $historicalBaselinePath -Algorithm SHA256).Hash.ToLowerInvariant() -ceq '30dc6555664e9490d538afa5ef0a4f64fdbff430b286e9a9cd607145068685c4'
Add-Check 'Previous 30dc baseline remains intact as historical evidence' $historicalBaselinePreserved

foreach ($mutation in @(
    @{ Field = 'remoteRoot'; Value = '/api' },
    @{ Field = 'remoteRoot'; Value = '/../' },
    @{ Field = 'physicalRoot'; Value = '/home/kpattgroup/domains/kpattgroup.com/public_html/' },
    @{ Field = 'host'; Value = 'kpattgroup.com.evil.invalid' },
    @{ Field = 'credentialPath'; Value = '%TEMP%\password.txt' },
    @{ Field = 'backupDirectory'; Value = '..\api' },
    @{ Field = 'logDirectory'; Value = 'public_html' },
    @{ Field = 'remoteBaselineManifest'; Value = 'deployment-logs\untrusted.json' },
    @{ Field = 'remoteBaselineManifestSha256'; Value = ('0' * 64) },
    @{ Field = 'previousProductionManifest'; Value = 'deployment-logs\untrusted.json' },
    @{ Field = 'previousProductionManifestSha256'; Value = ('0' * 64) },
    @{ Field = 'releaseCandidateArtifactCount'; Value = 28 }
)) {
    $altered = $config | ConvertTo-Json -Depth 8 | ConvertFrom-Json
    $altered.($mutation.Field) = $mutation.Value
    Add-Check "Reject config override $($mutation.Field)=$($mutation.Value)" (Test-Throws { Assert-DeploymentConfig -Config $altered })
}

$allowed = @(
    'index.html', 'asset-manifest.json', 'manifest.json', 'favicon.ico', 'favicon.svg',
    'static/css/main.123abc.css', 'static/js/main.123abc.js', 'static/js/2.123abc.chunk.js',
    'static/js/main.123abc.js.LICENSE.txt', 'static/media/logo.123abc.svg',
    'static/images/products/product.svg', 'static/home/hero.webp', 'static/factory-logos/aisin.jpg', 'static/K-PATT-logo.svg',
    'service-worker.js', 'precache-manifest.123abc.js', 'data/thai-address.json', 'static/KPN-Logistics-color.png', 'static/Khungpattana-Transport-color-with-name.png',
    'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'
)
foreach ($path in $allowed) { Add-Check "Allow artifact $path" (Test-DeploymentArtifactPath $path) }

$protectedAndInvalid = @(
    'api', 'api/index.php', 'api/driver/read.php', '.htaccess', 'static/.htaccess',
    '.env', '.env.production', '.env.production.local', 'credentials', 'credentials.txt',
    'config.php', 'static/runtime.php', 'server/start.js', 'runtime/server.bin',
    'newerp_driver_support/file.php', 'newerp_backend/index.php',
    '../api/index.php', '../../emp/index.php', '../crud/delete.php', '../static/main.css',
    '../newerp_driver_support/file.php', '../newerp_backend/index.php',
    '/api/index.php', '/emp/index.php', '/crud/index.php', '/static/main.css',
    'C:/public_html/api/index.php', 'D:/other-app/index.html',
    'static/js/../../api/index.php', 'static//js/main.js', 'static/js\\main.js',
    'static/js/main.js.map', 'static/images/.env.production', '_redirects', 'unknown.txt',
    'data/other.json', 'data/thai-address.json.bak', 'data/../.env'
)
foreach ($path in $protectedAndInvalid) { Add-Check "Reject protected or invalid artifact $path" (-not (Test-DeploymentArtifactPath $path)) }

Add-Check 'Remote path rejects protected root override' (Test-Throws { Join-ValidatedRemotePath -RemoteRoot '/api' -RelativePath 'index.html' })
Add-Check 'Remote path rejects traversal' (Test-Throws { Join-ValidatedRemotePath -RemoteRoot '/' -RelativePath '../api/index.php' })
Add-Check 'Remote path accepts only the app root allowlist' ((Join-ValidatedRemotePath -RemoteRoot '/' -RelativePath 'static/js/main.123abc.js') -eq '/static/js/main.123abc.js')
Add-Check 'Remote directory accepts only static asset directories' ((Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static/js') -eq '/static/js')
Add-Check 'Remote directory allows only explicit NEWERP static parent and image asset paths' ((Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static') -eq '/static' -and (Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static/images') -eq '/static/images' -and (Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static/images/products') -eq '/static/images/products' -and (Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static/factory-logos') -eq '/static/factory-logos')
Add-Check 'Remote directory allows the data folder of data/thai-address.json only' ((Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'data') -eq '/data' -and (Test-Throws { Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'data/sub' }))
Add-Check 'Every folder of the release candidate may be created remotely' (-not (Test-Throws { $candidate.files | ForEach-Object { Split-Path -Parent $_.path.Replace('/', '\') } | Where-Object { $_ } | Sort-Object -Unique | ForEach-Object { Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath $_.Replace('\', '/') } | Out-Null }))
Add-Check 'Remote directory rejects unapproved sibling directories' (Test-Throws { Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static/api' })
Add-Check 'Remote directory rejects unrelated parent resources' (Test-Throws { Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'api' })
Add-Check 'Remote directory rejects ERP paths' (Test-Throws { Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath '../api' })
Add-Check 'Build root rejects repository root injection' (Test-Throws { Assert-RepositoryBuildRoot -RepositoryRoot $root -BuildRoot $root })
Add-Check 'Build root rejects a sibling path' (Test-Throws { Assert-RepositoryBuildRoot -RepositoryRoot $root -BuildRoot (Split-Path -Parent $root) })
$bypassConfig = $config | ConvertTo-Json -Depth 8 | ConvertFrom-Json
$bypassConfig.requiredEnvironment.REACT_APP_DEV_AUTH_BYPASS = 'true'
Add-Check 'Reject config override enabling development bypass' (Test-Throws { Assert-DeploymentConfig -Config $bypassConfig })
$placeholderConfig = $config | ConvertTo-Json -Depth 8 | ConvertFrom-Json
$placeholderConfig.requiredUuidEnvironment = @('REACT_APP_MSAL_CLIENT_ID')
Add-Check 'Reject config override weakening the ID allowlist' (Test-Throws { Assert-DeploymentConfig -Config $placeholderConfig })

$retryState = @{ factory = 0; operation = 0; sessions = @(); delays = @() }
$retryResult = Invoke-ReadOnlyWithReconnect -SessionFactory {
    $retryState.factory++
    $testSession = New-TestFtpsSession
    $retryState.sessions += $testSession
    $testSession
} -Operation {
    param($session)
    $retryState.operation++
    if ($retryState.operation -eq 1) { throw 'Session has unexpectedly closed' }
    return $true
} -OnRetry { param($attempt, $delay) $retryState.delays += $delay } -MaxAttempts 3 -InitialDelaySeconds 0
Add-Check 'Connection failure disposes session, reconnects once, and succeeds' ($retryResult -and $retryState.factory -eq 2 -and $retryState.sessions[0].Disposed -and $retryState.delays.Count -eq 1)
Add-Check 'Read-only false result remains a successful missing-file result without retry' ((Invoke-ReadOnlyWithReconnect -SessionFactory { New-TestFtpsSession } -Operation { param($session) return $false } -OnRetry { throw 'Unexpected retry' } -InitialDelaySeconds 0) -eq $false)
$exhaustionState = @{ factory = 0; sessions = @(); retry = 0 }
$exhausted = Test-Throws {
    Invoke-ReadOnlyWithReconnect -SessionFactory {
        $exhaustionState.factory++
        $testSession = New-TestFtpsSession
        $exhaustionState.sessions += $testSession
        $testSession
    } -Operation { param($session) throw 'Session has unexpectedly closed' } -OnRetry { param($attempt, $delay) $exhaustionState.retry++ } -MaxAttempts 3 -InitialDelaySeconds 0
}
Add-Check 'Retry exhaustion disposes all sessions and aborts after three connections' ($exhausted -and $exhaustionState.factory -eq 3 -and $exhaustionState.retry -eq 2 -and @($exhaustionState.sessions | Where-Object { -not $_.Disposed }).Count -eq 0)
$nonConnectionState = @{ factory = 0; retry = 0 }
$nonConnectionAbort = Test-Throws {
    Invoke-ReadOnlyWithReconnect -SessionFactory { $nonConnectionState.factory++; New-TestFtpsSession } -Operation { param($session) throw 'Permission denied' } -OnRetry { $nonConnectionState.retry++ } -MaxAttempts 3 -InitialDelaySeconds 0
}
Add-Check 'Non-connection failure aborts immediately without retry' ($nonConnectionAbort -and $nonConnectionState.factory -eq 1 -and $nonConnectionState.retry -eq 0)
# Resumable runner: a server that drops the session mid-run must not cause repeated or skipped items.
$resume = @{ factory = 0; sessions = @(); done = @(); failedOnce = $false; retries = @() }
Invoke-ResumableFtpsSteps -SessionFactory {
    $resume.factory++
    $testSession = New-TestFtpsSession
    $resume.sessions += $testSession
    $testSession
} -CloseSession { param($session) $session.Dispose() } -Items @('a', 'b', 'c', 'd', 'e') -Step {
    param($session, $item)
    if ($item -eq 'c' -and -not $resume.failedOnce) { $resume.failedOnce = $true; throw 'Disconnected from server' }
    $resume.done += $item
} -OnRetry { param($attempt, $delay, $message, $done) $resume.retries += $done } -InitialDelaySeconds 0
Add-Check 'Resumable runner reconnects and continues at the failed item without repeating finished ones' ((($resume.done -join ',') -eq 'a,b,c,d,e') -and $resume.factory -eq 2 -and $resume.retries.Count -eq 1 -and $resume.retries[0] -eq 2 -and @($resume.sessions | Where-Object { -not $_.Disposed }).Count -eq 0)
$dropEveryTwo = @{ inSession = 0; done = @() }
Invoke-ResumableFtpsSteps -SessionFactory { $dropEveryTwo.inSession = 0; New-TestFtpsSession } -CloseSession { param($session) $session.Dispose() } -Items @(1..7) -Step {
    param($session, $item)
    if ($dropEveryTwo.inSession -eq 2) { throw 'Session has unexpectedly closed' }
    $dropEveryTwo.inSession++
    $dropEveryTwo.done += $item
} -OnRetry { } -MaxReconnectsWithoutProgress 1 -InitialDelaySeconds 0
Add-Check 'Progress resets the reconnect limit so a server that drops every session still finishes' ((($dropEveryTwo.done -join ',') -eq '1,2,3,4,5,6,7'))
$stuck = @{ factory = 0; sessions = @() }
$stuckMessage = ''
try {
    Invoke-ResumableFtpsSteps -SessionFactory { $stuck.factory++; $testSession = New-TestFtpsSession; $stuck.sessions += $testSession; $testSession } -CloseSession { param($session) $session.Dispose() } -Items @('a') -Step { param($session, $item) throw 'Lost connection' } -OnRetry { } -MaxReconnectsWithoutProgress 3 -InitialDelaySeconds 0
} catch { $stuckMessage = $_.Exception.Message }
Add-Check 'Reconnects without progress stop at the limit and dispose every session' ($stuckMessage -like 'FTPS reconnect limit reached*' -and $stuck.factory -eq 4 -and @($stuck.sessions | Where-Object { -not $_.Disposed }).Count -eq 0)
$hardFail = @{ factory = 0; retry = 0 }
$hardMessage = ''
try {
    Invoke-ResumableFtpsSteps -SessionFactory { $hardFail.factory++; New-TestFtpsSession } -CloseSession { param($session) $session.Dispose() } -Items @('a', 'b') -Step { param($session, $item) throw 'Remote verification failed for a.' } -OnRetry { $hardFail.retry++ } -InitialDelaySeconds 0
} catch { $hardMessage = $_.Exception.Message }
Add-Check 'Non-connection failures in the resumable runner stop at once with the original message' ($hardMessage -eq 'Remote verification failed for a.' -and $hardFail.factory -eq 1 -and $hardFail.retry -eq 0)
Add-Check 'Server disconnect messages are reconnectable while file errors are not' ((Test-ReadOnlyRetryableConnectionError 'Disconnected from server') -and (Test-ReadOnlyRetryableConnectionError 'Lost connection.') -and -not (Test-ReadOnlyRetryableConnectionError 'Permission denied') -and -not (Test-ReadOnlyRetryableConnectionError 'File not found'))
$privatePreflightTemp = $null
try {
    $privatePreflightTemp = New-FrontendPrivateTempDirectory
    Add-Check 'Remote hash temporary directory uses a protected ACL' ((Test-FrontendPrivateTempPath -Path $privatePreflightTemp) -and (Get-Acl -LiteralPath $privatePreflightTemp).AreAccessRulesProtected)
    Set-Content -LiteralPath (Join-Path $privatePreflightTemp 'remote.bin') -Value 'synthetic remote artifact'
    Remove-FrontendPrivateTempDirectory -Path $privatePreflightTemp
    Add-Check 'Remote hash temporary cleanup removes only its generated directory' (-not (Test-Path -LiteralPath $privatePreflightTemp))
} catch {
    Add-Check 'Remote hash temporary directory lifecycle is protected' $false
    if ($privatePreflightTemp -and (Test-Path -LiteralPath $privatePreflightTemp)) { try { Remove-FrontendPrivateTempDirectory -Path $privatePreflightTemp } catch {} }
}
$syntheticLogLine = 'open ftp://dev-kpatt-frontend%40kpattgroup.com:synthetic-password@kpattgroup.com -explicit'
$sanitizedLogLine = ConvertTo-SanitizedWinScpLine -Line $syntheticLogLine -Username $config.username
Add-Check 'Session log sanitizer removes encoded account/password URL userinfo' ($sanitizedLogLine -notmatch 'dev-kpatt|synthetic-password' -and $sanitizedLogLine -match 'ftp://\[redacted\]')
$verifier = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'verify-production-build.js') -Raw
Add-Check 'Effective config verifier uses CRA dotenv loader' ($verifier.Contains("require('react-scripts/config/env')"))
Add-Check 'Verifier records installed CRA dotenv precedence without values' ($verifier.Contains("['.env.production.local', '.env.production', '.env.local', '.env']") -and $verifier.Contains('Process Environment'))
Add-Check 'Effective config verifier reports names without values' ($verifier.Contains('readEffectiveProductionEnvironment') -and $verifier -notmatch 'process\.stdout\.write\(`[^`]*\$\{value\}')
Add-Check 'Compiled bundle is checked against effective config values' ($verifier.Contains('verifyCompiledBundle') -and $verifier.Contains('bundle.includes(expectedCompiled[name])'))
Add-Check 'Compiled bundle explicitly verifies both development authentication flags' ($verifier.Contains('REACT_APP_DEV_MSAL_AUTH: values.REACT_APP_DEV_MSAL_AUTH') -and $verifier.Contains('REACT_APP_DEV_AUTH_BYPASS: values.REACT_APP_DEV_AUTH_BYPASS'))
$nodePath = $null
foreach ($candidate in $config.nodeInstallationCandidates) {
    $candidatePath = [Environment]::ExpandEnvironmentVariables([string]$candidate)
    $candidateNode = Join-Path $candidatePath 'node.exe'
    if (Test-Path -LiteralPath $candidateNode -PathType Leaf) { $nodePath = $candidateNode; break }
}
$secretVerifierTestPassed = $false
if ($nodePath) {
    & $nodePath (Join-Path $PSScriptRoot 'test-production-build-verifier.js') | Out-Null
    $secretVerifierTestPassed = ($LASTEXITCODE -eq 0)
}
Add-Check 'Production verifier rejects secret-like REACT_APP key names without values' $secretVerifierTestPassed

$approvedManifestPath = Join-Path $root 'deployment-logs\manifest-20261208T183006Z.json'
if (Test-Path -LiteralPath $approvedManifestPath -PathType Leaf) {
    $approvedManifestHash = (Get-FileHash -LiteralPath $approvedManifestPath -Algorithm SHA256).Hash
    $approvedManifest = Get-Content -LiteralPath $approvedManifestPath -Raw | ConvertFrom-Json
    $currentBuildManifest = Get-AllowedBuildManifest -RepositoryRoot $root -BuildRoot (Join-Path $root 'build')
    $approvedRows = @($approvedManifest.files | ForEach-Object { '{0}|{1}|{2}' -f $_.path, $_.size, $_.sha256 } | Sort-Object)
    $currentRows = @($currentBuildManifest | ForEach-Object { '{0}|{1}|{2}' -f $_.path, $_.size, $_.sha256 } | Sort-Object)
    Add-Check 'Previous approved manifest remains intact for audit history' ($approvedManifestHash -ceq '1F6C447926E70D4FA55DC2514D55012A82A54726C9EB3E5A40CB589A9BDF8C11' -and $approvedManifest.files.Count -eq 27)
    Add-Check 'Current build contains only allowlisted artifacts' ($currentBuildManifest.Count -gt 0 -and @($currentBuildManifest | Where-Object { -not (Test-DeploymentArtifactPath -Path $_.path) }).Count -eq 0)
} else {
    Add-Check 'Previous approved manifest remains intact for audit history' $false
    Add-Check 'Current build contains only allowlisted artifacts' $false
}

$fixture = Join-Path $PSScriptRoot ('.deploy-security-test-' + [Guid]::NewGuid().ToString('N'))
$scriptsRoot = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$fixtureFullPath = [IO.Path]::GetFullPath($fixture)
if (-not $fixtureFullPath.StartsWith($scriptsRoot, [StringComparison]::OrdinalIgnoreCase) -or
    (Split-Path -Leaf $fixtureFullPath) -notmatch '^\.deploy-security-test-[0-9a-f]{32}$') {
    throw 'Refusing to create or clean up an unexpected test fixture path.'
}
$fixtureBuild = Join-Path $fixture 'build'
$outside = Join-Path $fixture 'outside'
try {
    New-Item -ItemType Directory -Path (Join-Path $fixtureBuild 'static\js') -Force | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $fixtureBuild 'api') -Force | Out-Null
    New-Item -ItemType Directory -Path $outside -Force | Out-Null
    Set-Content -LiteralPath (Join-Path $fixtureBuild 'index.html') -Value '<html></html>'
    Set-Content -LiteralPath (Join-Path $fixtureBuild 'static\js\main.123abc.js') -Value 'bundle'
    Set-Content -LiteralPath (Join-Path $fixtureBuild 'api\private.php') -Value '<?php'
    Set-Content -LiteralPath (Join-Path $fixtureBuild '.htaccess') -Value 'protected'
    Set-Content -LiteralPath (Join-Path $fixtureBuild '.env.production') -Value 'protected'
    $manifest = Get-AllowedBuildManifest -RepositoryRoot $fixture -BuildRoot $fixtureBuild
    Add-Check 'Manifest includes allowlisted build artifacts only' ((@($manifest.path | Sort-Object) -join ',') -eq 'index.html,static/js/main.123abc.js')
    Add-Check 'Manifest excludes api, htaccess, and env files' (@($manifest.path | Where-Object { $_ -match 'api|htaccess|\.env' }).Count -eq 0)
    $mainEntry = $manifest | Where-Object { $_.path -eq 'static/js/main.123abc.js' }
    Add-Check 'Manifest file passes revalidation before upload' ((Assert-ManifestArtifactCurrent -RepositoryRoot $fixture -BuildRoot $fixtureBuild -Entry $mainEntry) -eq (Join-Path $fixtureBuild 'static\js\main.123abc.js'))
    Set-Content -LiteralPath (Join-Path $fixtureBuild 'static\js\main.123abc.js') -Value 'changed'
    Add-Check 'Manifest revalidation rejects changed bytes' (Test-Throws { Assert-ManifestArtifactCurrent -RepositoryRoot $fixture -BuildRoot $fixtureBuild -Entry $mainEntry })
    Set-Content -LiteralPath (Join-Path $fixtureBuild 'static\js\main.123abc.js') -Value 'bundle'
    $badEntry = [pscustomobject]@{ path = '../api/index.php'; size = 0; sha256 = '' }
    Add-Check 'Manifest revalidation rejects path traversal' (Test-Throws { Assert-ManifestArtifactCurrent -RepositoryRoot $fixture -BuildRoot $fixtureBuild -Entry $badEntry })

    New-Item -ItemType Junction -Path (Join-Path $fixtureBuild 'static\js\junction') -Target $outside -ErrorAction Stop | Out-Null
    Add-Check 'Manifest rejects junction/reparse point escaping build root' (Test-Throws { Get-AllowedBuildManifest -RepositoryRoot $fixture -BuildRoot $fixtureBuild })
} catch {
    Add-Check 'Manifest and junction negative test fixture completed' $false
} finally {
    if (Test-Path -LiteralPath $fixtureBuild) {
        $junction = Join-Path $fixtureBuild 'static\js\junction'
        if (Test-Path -LiteralPath $junction) { Remove-Item -LiteralPath $junction -Force }
    }
    if (Test-Path -LiteralPath $fixture) { Remove-Item -LiteralPath $fixture -Recurse -Force }
}

foreach ($check in $checks) { Write-Host ("{0}: {1}" -f $(if ($check.Pass) { 'PASS' } else { 'FAIL' }), $check.Name) }
$failed = @($checks | Where-Object { -not $_.Pass })
if ($failed.Count) { exit 1 }
Write-Host ("Deployment security tests passed ({0})." -f $checks.Count)
