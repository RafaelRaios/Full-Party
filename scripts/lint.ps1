# Equivalent of `make lint`.
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

function Invoke-Checked {
    param([string]$Exe, [string[]]$Arguments)
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe $($Arguments -join ' ') failed with exit code $LASTEXITCODE" }
}

Push-Location (Join-Path $root "api")
try {
    $unformatted = gofmt -l .
    if ($unformatted) { throw "gofmt needed: $unformatted" }
    Invoke-Checked "go" @("vet", "./...")
    Invoke-Checked "go" @("run", "honnef.co/go/tools/cmd/staticcheck@v0.8.2", "./...")
} finally {
    Pop-Location
}

Push-Location (Join-Path $root "web")
try {
    Invoke-Checked "npm" @("run", "lint")
    Invoke-Checked "npx" @("tsc", "-b")
} finally {
    Pop-Location
}
