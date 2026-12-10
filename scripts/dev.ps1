# Equivalent of `make dev`: migrates the Neon `dev` branch, then starts the API
# (:8080, in a new window) and the web app (http://127.0.0.1:5173).
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

& "$PSScriptRoot\migrate.ps1"

Start-Process -FilePath "go" -ArgumentList "run", "./cmd/server" -WorkingDirectory (Join-Path $root "api")

Push-Location (Join-Path $root "web")
try {
    & npm run dev
} finally {
    Pop-Location
}
