$ErrorActionPreference = 'Stop'
$repoRoot = $PSScriptRoot
$runtimeRoot = Join-Path $env:USERPROFILE 'Documents\Codex\Paint95-Plus-DevRuntime'
$nodeRoot = Join-Path $runtimeRoot 'node-v26.15.1-win-x64'
$projectRoot = Join-Path $runtimeRoot 'project'
$server = $null
try {
    $nodePath = Join-Path $nodeRoot 'node.exe'
    $npmPath = Join-Path $nodeRoot 'npm.cmd'
    if (-not (Test-Path -LiteralPath $nodePath) -or -not (Test-Path -LiteralPath $npmPath)) {
        throw 'The Paint95+ Dev runtime is missing. Reinstall Node.js 26 and try again.'
    }

    if (-not (Test-Path -LiteralPath $projectRoot)) {
        New-Item -ItemType Directory -Path $projectRoot | Out-Null
    }
    foreach ($item in @('package.json', 'package-lock.json', 'tsconfig.json', 'index.html', 'vite.config.mjs', 'src', 'public', 'types')) {
        Copy-Item -LiteralPath (Join-Path $repoRoot $item) -Destination $projectRoot -Recurse -Force
    }

    $env:PATH = $nodeRoot + ';' + $env:PATH
    $viteShim = Join-Path $projectRoot 'node_modules\.bin\vite.cmd'
    $lockHash = (Get-FileHash -LiteralPath (Join-Path $projectRoot 'package-lock.json') -Algorithm SHA256).Hash
    $hashMarker = Join-Path $projectRoot '.paint95-lock-hash'
    $storedHash = if (Test-Path -LiteralPath $hashMarker) { Get-Content -LiteralPath $hashMarker -Raw } else { '' }
    if (-not (Test-Path -LiteralPath $viteShim) -or $storedHash.Trim() -ne $lockHash) {
        Push-Location $projectRoot
        try {
            & $npmPath ci --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) {
                throw 'Dependency setup failed in the Paint95+ Dev runtime.'
            }
            Set-Content -LiteralPath $hashMarker -Value $lockHash -NoNewline
        } finally {
            Pop-Location
        }
    }

    $port = $null
    $startServer = $false
    $sourceHash = (Get-FileHash -LiteralPath (Join-Path $repoRoot 'src\elements\tool-box.ts') -Algorithm SHA256).Hash
    foreach ($candidate in @(4173, 5173, 5174, 5175, 5176)) {
        $probe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $candidate)
        try {
            $probe.Start()
            $probe.Stop()
            $port = $candidate
            $startServer = $true
            break
        } catch {
            $probe.Stop()
            try {
                $existing = Invoke-WebRequest -Uri "http://127.0.0.1:$candidate/__paint_source_version" -UseBasicParsing -TimeoutSec 2
                if ($existing.StatusCode -eq 200 -and $existing.Content.Trim() -eq $sourceHash) {
                    $port = $candidate
                    break
                }
                if ($existing.StatusCode -eq 200 -and $existing.Content.Trim() -match '^[a-fA-F0-9]{64}$') {
                    Invoke-WebRequest -Method Post -Uri "http://127.0.0.1:$candidate/__paint_dev_stop" -UseBasicParsing -TimeoutSec 3 | Out-Null
                    for ($retry = 0; $retry -lt 20; $retry++) {
                        Start-Sleep -Milliseconds 100
                        $retryProbe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $candidate)
                        try {
                            $retryProbe.Start()
                            $port = $candidate
                            $startServer = $true
                            break
                        } catch {
                        } finally {
                            $retryProbe.Stop()
                        }
                    }
                    if ($port) { break }
                }
            } catch {
                # Try the other stable local app port.
            }
        } finally {
        }
    }
    if (-not $port) {
        throw 'The available Paint95+ Dev ports are busy. Close the older Dev servers and try again.'
    }
    $url = "http://127.0.0.1:$port/"

    if ($startServer) {
        $npmCli = Join-Path $nodeRoot 'node_modules\npm\bin\npm-cli.js'
        $server = Start-Process -FilePath $nodePath -ArgumentList @(
            $npmCli,
            'start',
            '--',
            '--host',
            '127.0.0.1',
            '--port',
            [string]$port,
            '--strictPort'
        ) -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru

        $ready = $false
        for ($attempt = 0; $attempt -lt 40; $attempt++) {
            try {
                $page = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
                if ($page.StatusCode -eq 200 -and $page.Content.Contains('<title>Paint95+</title>')) {
                    $ready = $true
                    break
                }
            } catch { }
            if ($server.HasExited) { break }
            Start-Sleep -Milliseconds 500
        }
        if (-not $ready) {
            throw 'The latest source did not start. Check the Paint95+ Dev runtime and try again.'
        }
    }

    $browsers = @(
        (Join-Path $env:ProgramFiles 'BraveSoftware\Brave-Browser\Application\brave.exe'),
        (Join-Path $env:LOCALAPPDATA 'BraveSoftware\Brave-Browser\Application\brave.exe'),
        (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
        (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
    )
    $browser = $browsers | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if ($browser) {
        Start-Process -FilePath $browser -ArgumentList @('--app=' + $url, '--new-window')
    } else {
        Start-Process -FilePath $url
    }
}
catch {
    $_.ToString() | Set-Content -LiteralPath (Join-Path $runtimeRoot 'last-launch-error.txt')
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show($_.Exception.Message, 'Paint95+ Dev', 'OK', 'Error') | Out-Null
    if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue }
    exit 1
}
