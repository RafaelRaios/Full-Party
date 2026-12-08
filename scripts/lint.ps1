$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
Set-Location (Join-Path $root "api")
go vet ./...
Set-Location (Join-Path $root "web")
npm run lint
