$ErrorActionPreference = 'Stop'
$repoRoot = $PSScriptRoot
Push-Location $repoRoot
try {
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
        throw 'Node.js is required to build from source. Install Node.js 26 or newer, then retry.'
    }
    $nodeMajor = [int](& node.exe -p "process.versions.node.split('.')[0]")
    if ($nodeMajor -lt 26) { throw 'Node.js 26 or newer is required to build Paint95+.' }
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'npm was not found. Repair the Node.js installation, then retry.'
    }
    if (-not (Get-Command dotnet.exe -ErrorAction SilentlyContinue)) {
        throw '.NET 8 SDK is required to build the Windows executable.'
    }

    if (-not (Test-Path (Join-Path $repoRoot 'node_modules\.bin\vite.cmd'))) {
        & npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    }

    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'The web app build failed.' }

    $archive = Join-Path $repoRoot 'work\Paint95Launcher\app-dist.zip'
    Compress-Archive -Path (Join-Path $repoRoot 'dist\*') -DestinationPath $archive -Force

    $output = Join-Path $repoRoot 'outputs\portable'
    & dotnet publish (Join-Path $repoRoot 'work\Paint95Launcher\Paint95Launcher.csproj') -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o $output
    if ($LASTEXITCODE -ne 0) { throw 'The Paint95+ executable publish failed.' }

    Write-Host "Built $output\Paint95+.exe"
}
finally {
    Pop-Location
}
