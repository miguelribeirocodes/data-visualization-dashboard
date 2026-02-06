# Access Control Dashboard - Windows Service Uninstallation Script
# This script removes the Access Dashboard Windows Service
# Run as Administrator

param(
    [string]$ServiceName = "AccessDashboard"
)

# Check if running as Administrator
if (-NOT ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")) {
    Write-Host "ERROR: This script must be run as Administrator" -ForegroundColor Red
    exit 1
}

Write-Host "Access Control Dashboard - Service Uninstallation" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# Check if NSSM is installed
$nssmPath = "$env:ProgramFiles\nssm\win64\nssm.exe"
if (!(Test-Path $nssmPath)) {
    Write-Host "ERROR: NSSM is not installed at $nssmPath" -ForegroundColor Red
    exit 1
}

# Check if service exists
Write-Host "`nChecking if service exists..." -ForegroundColor Yellow
$service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue

if (!$service) {
    Write-Host "ERROR: Service '$ServiceName' not found" -ForegroundColor Red
    exit 1
}

Write-Host "✓ Service found: $ServiceName" -ForegroundColor Green

# Confirm removal
Write-Host "`nWARNING: This will permanently remove the '$ServiceName' service" -ForegroundColor Yellow
$response = Read-Host "Are you sure? (yes/no)"

if ($response -ne "yes") {
    Write-Host "Uninstallation cancelled." -ForegroundColor Yellow
    exit 0
}

# Stop the service if running
Write-Host "`nStopping service..." -ForegroundColor Yellow
if ($service.Status -eq "Running") {
    Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue | Out-Null
    Start-Sleep -Seconds 2
    Write-Host "✓ Service stopped" -ForegroundColor Green
}
else {
    Write-Host "✓ Service already stopped" -ForegroundColor Green
}

# Remove the service
Write-Host "`nRemoving service..." -ForegroundColor Yellow
& $nssmPath remove $ServiceName confirm 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Service removed successfully" -ForegroundColor Green
}
else {
    Write-Host "ERROR: Failed to remove service" -ForegroundColor Red
    exit 1
}

Write-Host "`n==================================================" -ForegroundColor Cyan
Write-Host "Uninstallation Complete!" -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "`nThe '$ServiceName' service has been removed."
Write-Host ""
