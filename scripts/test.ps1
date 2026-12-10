# Equivalent of `make test`. API tests (db/tests/test_schema.sql included) use
# TEST_DATABASE_URL from api/.env (Neon `test` branch); without it, database
# tests are skipped with a message.
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

function Invoke-Checked {
    param([string]$Exe, [string[]]$Arguments)
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe $($Arguments -join ' ') failed with exit code $LASTEXITCODE" }
}

Push-Location (Join-Path $root "api")
try {
    Invoke-Checked "go" @("test", "./...")
} finally {
    Pop-Location
}

Push-Location (Join-Path $root "web")
try {
    Invoke-Checked "npm" @("test")
} finally {
    Pop-Location
}
