$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
Set-Location (Join-Path $root "api")
if (-not $env:TEST_DATABASE_URL -and -not $env:CI) {
    Write-Warning "TEST_DATABASE_URL is not set; database tests will be skipped"
}
go test ./...
if ($env:TEST_DATABASE_URL) {
    psql $env:TEST_DATABASE_URL -v ON_ERROR_STOP=1 -f db/tests/test_schema.sql
}
Set-Location (Join-Path $root "web")
npm test
