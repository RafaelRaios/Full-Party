# Review this script before running. It creates Google Cloud resources for Full Party.
# Do not run it until the project owner asks. It can incur cost once billing is enabled.
param(
    [Parameter(Mandatory = $true)][string]$ProjectId,
    [string]$Region = "southamerica-east1",
    [string]$Repo = "full-party"
)

$ErrorActionPreference = "Stop"

gcloud config set project $ProjectId
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com iamcredentials.googleapis.com
gcloud artifacts repositories create $Repo --repository-format=docker --location=$Region --description="Full Party API images"
gcloud secrets create database-url --replication-policy=automatic
gcloud secrets create email-api-key --replication-policy=automatic
gcloud secrets create admin-token --replication-policy=automatic

Write-Host "Created Artifact Registry repo '$Repo' in $Region."
Write-Host "Add secret versions for database-url, email-api-key and admin-token, then follow docs/migration-cloud-run.md."
