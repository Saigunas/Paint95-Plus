$ErrorActionPreference = 'Stop'
$repoRoot = $PSScriptRoot
$server = $null
try {
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
        throw 'Install Node.js 26 or newer to run Paint95+ Dev.'
    }
    $nodeMajor = [int](& node.exe -p "process.versions.node.split('.')[0]")
    if ($nodeMajor -lt 26) {
        throw 'Paint95+ Dev requires Node.js 26 or newer. Install the current Node.js LTS, then try again.'
    }

    $npmPath = (Get-Command npm.cmd -ErrorAction Stop).Source
    if (-not (Test-Path (Join-Path $repoRoot 'node_modules\.bin\vite.cmd'))) {
        & $npmPath ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) {
            throw 'Dependency setup failed. Close any running Node-based Paint95+ window and try again.'
        }
    }

    $probe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $probe.Start()
    $port = ([Net.IPEndPoint]$probe.LocalEndpoint).Port
    $probe.Stop()
    $url = "http://127.0.0.1:$port/"

    $shell = $env:ComSpec
    if (-not $shell) { $shell = 'cmd.exe' }
    $arguments = '/c "' + $npmPath + '" start -- --host 127.0.0.1 --port ' + $port + ' --strictPort'
    $server = Start-Process -FilePath $shell -ArgumentList $arguments -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru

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
        throw 'The latest source did not start. Check the Node.js dependencies and try again.'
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
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show($_.Exception.Message, 'Paint95+ Dev', 'OK', 'Error') | Out-Null
    if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue }
    exit 1
}
