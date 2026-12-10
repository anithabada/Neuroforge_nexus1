
$jwtLine = Get-Content ".env" |
    Where-Object { $_ -match '^\s*JWT_SECRET=' } |
    Select-Object -First 1

if (-not $jwtLine) {
    Write-Host "ERROR: JWT_SECRET not found in .env"
    exit 1
}

$secret = ($jwtLine -split '=', 2)[1].Trim().Trim('"').Trim("'")

if ([string]::IsNullOrWhiteSpace($secret)) {
    Write-Host "ERROR: JWT_SECRET is empty."
    exit 1
}

$env:JWT_SECRET = $secret

Write-Host "JWT_SECRET loaded successfully."
Write-Host "Starting NeuroForge Nexus backend..."

mvn spring-boot:run
