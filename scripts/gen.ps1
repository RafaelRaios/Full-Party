# Regenerates code from api/openapi.yaml (Go + TS) and api/db/queries (sqlc).
# Equivalent of `make gen`.
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

function Invoke-Checked {
    param([string]$Exe, [string[]]$Arguments)
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe failed with exit code $LASTEXITCODE" }
}

# sqlc needs cgo, which does not link with MinGW on Windows. Use the official
# release binary instead of `go run`, pinned by version and SHA-256.
$sqlcVersion = "1.30.0"
$sqlcSha256 = "1f18956ac8b38740420d5ab275df3425ee62e154310aee2dc42d5457181a2c06"
$binDir = Join-Path $root "api\bin\sqlc-$sqlcVersion"
$sqlc = Join-Path $binDir "sqlc.exe"
if (-not (Test-Path $sqlc)) {
    New-Item -ItemType Directory -Force $binDir | Out-Null
    $zip = Join-Path $binDir "sqlc.zip"
    $url = "https://github.com/sqlc-dev/sqlc/releases/download/v$sqlcVersion/sqlc_${sqlcVersion}_windows_amd64.zip"
    Write-Host "Downloading sqlc $sqlcVersion"
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
    $hash = (Get-FileHash -Algorithm SHA256 $zip).Hash.ToLowerInvariant()
    if ($hash -ne $sqlcSha256) {
        Remove-Item $zip -Confirm:$false
        throw "sqlc checksum mismatch: got $hash"
    }
    Expand-Archive -Path $zip -DestinationPath $binDir -Force
    Remove-Item $zip -Confirm:$false
}

Push-Location (Join-Path $root "api")
try {
    Invoke-Checked $sqlc @("generate")
    Invoke-Checked "go" @("run", "github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen@v2.5.0", "--config=oapi-codegen.yaml", "openapi.yaml")
} finally {
    Pop-Location
}

Push-Location (Join-Path $root "web")
try {
    Invoke-Checked "npm" @("run", "gen")
} finally {
    Pop-Location
}
