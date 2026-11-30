& {
    $ErrorActionPreference = 'Stop'

    if ($env:OS -ne 'Windows_NT') {
        throw 'Use install.ps1 on Windows, or install.sh on macOS.'
    }
    $node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $node) {
        throw 'Install Node.js 22 or newer from https://nodejs.org/ and run this command again.'
    }
    & $node.Source -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'
    if ($LASTEXITCODE -ne 0) {
        throw 'Install Node.js 22 or newer from https://nodejs.org/ and run this command again.'
    }
    if (-not (Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'Programs\OpenBot\OpenBot.exe') -PathType Leaf)) {
        throw 'Install OpenBot in its default location before installing the theme.'
    }

    $work = Join-Path ([System.IO.Path]::GetTempPath()) ('openbot-theme-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        $archive = Join-Path $work 'theme.zip'
        Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/chikacya/openbot-theme/archive/refs/heads/main.zip' -OutFile $archive
        Expand-Archive -LiteralPath $archive -DestinationPath $work
        & $node.Source (Join-Path $work 'openbot-theme-main\setup.mjs') install
        if ($LASTEXITCODE -ne 0) {
            throw "The OpenBot Theme installer failed (exit code $LASTEXITCODE)."
        }
    }
    finally {
        Remove-Item -LiteralPath $work -Recurse -Force
    }
}
