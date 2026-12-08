$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
& "$PSScriptRoot\migrate.ps1"
Start-Process -FilePath "go" -ArgumentList "run ./cmd/server" -WorkingDirectory (Join-Path (Get-Location) "api")
Set-Location web
npm run dev
