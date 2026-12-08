# Equivalent of `make migrate`. Reads the URLs from api/.env.
#   .\scripts\migrate.ps1                  # dev branch (DATABASE_URL_UNPOOLED, direct URL)
#   .\scripts\migrate.ps1 -Target test     # test branch (TEST_DATABASE_URL)
#   .\scripts\migrate.ps1 status           # any goose command
param(
    [string]$Command = "up",
    [ValidateSet("dev", "test")][string]$Target = "dev"
)
$ErrorActionPreference = "Stop"
Push-Location (Join-Path (Split-Path $PSScriptRoot -Parent) "api")
try {
    & go run ./cmd/migrate -target $Target $Command
    if ($LASTEXITCODE -ne 0) { throw "migrate $Command on $Target failed with exit code $LASTEXITCODE" }
} finally {
    Pop-Location
}
