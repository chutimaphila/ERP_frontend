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
Add-Check 'Only higher-priority CRA .env.production.local is blocked' ($deploySource.Contains("@('.env.production.local')"))
Add-Check 'Production deployment requires a caller-supplied SHA-256 and validates manifest path' ($deploySource.Contains("ExpectedManifestSha256 -notmatch '^[0-9A-Fa-f]{64}$'") -and $deploySource.Contains('ApprovedManifestPath') -and $deploySource.Contains('approvedEntries'))
Add-Check 'Approved manifest artifacts must match current build before remote writes' ($deploySource.Contains('Current build artifacts differ from the approved 27-file manifest'))
Add-Check 'Remote plan enforces 27 entries and explicit backup/overwrite actions' ($deploySource.Contains("$plan.Count -ne 27") -and $deploySource.Contains("'backup then overwrite'").Equals($true))
Add-Check 'Approved plan requires current main bundle and precache as two new files, with 25 existing files' ($deploySource.Contains('$mainBundleEntry.Count -ne 1') -and $deploySource.Contains('$precacheEntry.Count -ne 1') -and $deploySource.Contains('$actualNew.Count -ne 2') -and $deploySource.Contains('$actualOverwrite.Count -ne 25'))
Add-Check 'Approved dry run compares exact remote file map and index-last order' ($deploySource.Contains('expectedOverwrite') -and $deploySource.Contains('expectedNew') -and $deploySource.Contains("$plan[-1].path -cne 'index.html'"))
Add-Check 'Approved main bundle and precache names are derived from current manifest' ($deploySource.Contains('$mainBundleEntry') -and $deploySource.Contains('$precacheEntry') -and $deploySource.Contains('current versioned NEWERP main bundle or precache manifest'))
Add-Check 'Every uploaded artifact is downloaded and SHA-256 verified' ($deploySource.Contains('Remote SHA-256 verification passed') -and $deploySource.Contains('Get-FileHash -LiteralPath $localVerify'))
Add-Check 'Session, server-response, and reconnect timeouts are explicitly bounded' ($deploySource.Contains('FromSeconds(60)') -and $deploySource.Contains('FromSeconds(45)') -and $deploySource.Contains('ReconnectTime = [TimeSpan]::Zero'))
Add-Check 'Reconnect performs TLS/root/NEWERP marker validation for each new session' ($deploySource.Contains('New-ConnectedFtpsSession') -and $deploySource.Contains("@('index.html', 'manifest.json')") -and $deploySource.Contains('FtpSecure]::Explicit'))
Add-Check 'WinSCP diagnostic logging is sanitized and raw log is removed' ($deploySource.Contains('SessionLogPath = $rawLog') -and $deploySource.Contains('Save-SanitizedWinScpLog') -and $deploySource.Contains('Remove-Item -LiteralPath $RawPath -Force'))
Add-Check 'Retry wrapper is used only by read-only remote probes' ($deploySource.Contains('Invoke-ReadOnlyWithReconnect') -and $deploySource.Contains('Invoke-RemoteReadOnly') -and $deploySource -notmatch 'PutFiles\([^\r\n]*Invoke-ReadOnlyWithReconnect')
Add-Check 'Non-reconnectable errors fail closed instead of becoming missing files' ((Test-ReadOnlyRetryableConnectionError 'Session has unexpectedly closed') -and -not (Test-ReadOnlyRetryableConnectionError 'File not found'))

try { Assert-DeploymentConfig -Config $config; $validConfig = $true } catch { $validConfig = $false }
Add-Check 'Configured target matches the fixed NEWERP FTP jail' $validConfig

foreach ($mutation in @(
    @{ Field = 'remoteRoot'; Value = '/api' },
    @{ Field = 'remoteRoot'; Value = '/../' },
    @{ Field = 'physicalRoot'; Value = '/home/kpattgroup/domains/kpattgroup.com/public_html/' },
    @{ Field = 'host'; Value = 'kpattgroup.com.evil.invalid' },
    @{ Field = 'credentialPath'; Value = '%TEMP%\password.txt' },
    @{ Field = 'backupDirectory'; Value = '..\api' },
    @{ Field = 'logDirectory'; Value = 'public_html' }
)) {
    $altered = $config | ConvertTo-Json -Depth 8 | ConvertFrom-Json
    $altered.($mutation.Field) = $mutation.Value
    Add-Check "Reject config override $($mutation.Field)=$($mutation.Value)" (Test-Throws { Assert-DeploymentConfig -Config $altered })
}

$allowed = @(
    'index.html', 'asset-manifest.json', 'manifest.json', 'favicon.ico', 'favicon.svg',
    'static/css/main.123abc.css', 'static/js/main.123abc.js', 'static/js/2.123abc.chunk.js',
    'static/js/main.123abc.js.LICENSE.txt', 'static/media/logo.123abc.svg',
    'static/images/products/product.svg', 'static/home/hero.webp', 'static/K-PATT-logo.svg',
    'service-worker.js', 'precache-manifest.123abc.js'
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
    'static/js/main.js.map', 'static/images/.env.production', '_redirects', 'unknown.txt'
)
foreach ($path in $protectedAndInvalid) { Add-Check "Reject protected or invalid artifact $path" (-not (Test-DeploymentArtifactPath $path)) }

Add-Check 'Remote path rejects protected root override' (Test-Throws { Join-ValidatedRemotePath -RemoteRoot '/api' -RelativePath 'index.html' })
Add-Check 'Remote path rejects traversal' (Test-Throws { Join-ValidatedRemotePath -RemoteRoot '/' -RelativePath '../api/index.php' })
Add-Check 'Remote path accepts only the app root allowlist' ((Join-ValidatedRemotePath -RemoteRoot '/' -RelativePath 'static/js/main.123abc.js') -eq '/static/js/main.123abc.js')
Add-Check 'Remote directory accepts only static asset directories' ((Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static/js') -eq '/static/js')
Add-Check 'Remote directory allows only explicit NEWERP static parent and image asset paths' ((Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static') -eq '/static' -and (Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static/images') -eq '/static/images' -and (Join-ValidatedRemoteDirectory -RemoteRoot '/' -RelativePath 'static/images/products') -eq '/static/images/products')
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
$syntheticLogLine = 'open ftp://dev-kpatt-frontend%40kpattgroup.com:synthetic-password@kpattgroup.com -explicit'
$sanitizedLogLine = ConvertTo-SanitizedWinScpLine -Line $syntheticLogLine -Username $config.username
Add-Check 'Session log sanitizer removes encoded account/password URL userinfo' ($sanitizedLogLine -notmatch 'dev-kpatt|synthetic-password' -and $sanitizedLogLine -match 'ftp://\[redacted\]')
$verifier = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'verify-production-build.js') -Raw
Add-Check 'Effective config verifier uses CRA dotenv loader' ($verifier.Contains("require('react-scripts/config/env')"))
Add-Check 'Verifier records installed CRA dotenv precedence without values' ($verifier.Contains("['.env.production.local', '.env.production', '.env.local', '.env']") -and $verifier.Contains('Process Environment'))
Add-Check 'Effective config verifier reports names without values' ($verifier.Contains('readEffectiveProductionEnvironment') -and $verifier -notmatch 'process\.stdout\.write\(`[^`]*\$\{value\}')
Add-Check 'Compiled bundle is checked against effective config values' ($verifier.Contains('verifyCompiledBundle') -and $verifier.Contains('bundle.includes(expectedCompiled[name])'))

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
