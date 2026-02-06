# Access Control Dashboard - Windows Service Installation Script
# This script installs the Access Dashboard backend as a Windows Service using NSSM
# Run as Administrator

param(
    [string]$ServiceName = "AccessDashboard",
    [string]$DisplayName = "Access Control Dashboard",
    [string]$Description = "Access Control Dashboard backend service"
)

# Check if running as Administrator
if (-NOT ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")) {
    Write-Host "ERROR: This script must be run as Administrator" -ForegroundColor Red
    exit 1
}

Write-Host "Access Control Dashboard - Service Installation" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan

# Get script directory
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Definition
$projectRoot = Split-Path -Parent $scriptPath
$backendPath = Join-Path $projectRoot "backend"
$logsPath = Join-Path $backendPath "logs"

Write-Host "`nProject Root: $projectRoot"
Write-Host "Backend Path: $backendPath"
Write-Host "Logs Path: $logsPath"

# Check if backend directory exists
if (!(Test-Path $backendPath)) {
    Write-Host "ERROR: Backend directory not found at $backendPath" -ForegroundColor Red
    exit 1
}

# Create logs directory if it doesn't exist
if (!(Test-Path $logsPath)) {
    Write-Host "Creating logs directory..." -ForegroundColor Yellow
    New-Item -ItemType Directory -Path $logsPath -Force | Out-Null
}

# Check if Node.js is installed
Write-Host "`nChecking prerequisites..." -ForegroundColor Yellow
$nodeCheck = & node -v 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Node.js is not installed or not in PATH" -ForegroundColor Red
    Write-Host "Please install Node.js from https://nodejs.org/" -ForegroundColor Yellow
    exit 1
}
Write-Host "✓ Node.js found: $nodeCheck" -ForegroundColor Green

# Check if NSSM is installed
$nssmPath = "$env:ProgramFiles\nssm\win64\nssm.exe"
if (!(Test-Path $nssmPath)) {
    Write-Host "ERROR: NSSM is not installed at $nssmPath" -ForegroundColor Red
    Write-Host "`nTo install NSSM:" -ForegroundColor Yellow
    Write-Host "1. Download from: https://nssm.cc/download" -ForegroundColor Yellow
    Write-Host "2. Extract to: C:\Program Files\nssm\" -ForegroundColor Yellow
    Write-Host "3. Run this script again" -ForegroundColor Yellow
    exit 1
}
Write-Host "✓ NSSM found at: $nssmPath" -ForegroundColor Green

# Check if service already exists
Write-Host "`nChecking if service already exists..." -ForegroundColor Yellow
$existingService = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
if ($existingService) {
    Write-Host "Service '$ServiceName' already exists. Would you like to replace it?" -ForegroundColor Yellow
    Write-Host "WARNING: This will stop and remove the existing service" -ForegroundColor Yellow
    $response = Read-Host "Continue? (y/n)"

    if ($response -ne "y") {
        Write-Host "Installation cancelled." -ForegroundColor Yellow
        exit 0
    }

    Write-Host "Removing existing service..." -ForegroundColor Yellow
    & $nssmPath stop $ServiceName 2>&1 | Out-Null
    Start-Sleep -Seconds 2
    & $nssmPath remove $ServiceName confirm 2>&1 | Out-Null
    Write-Host "✓ Existing service removed" -ForegroundColor Green
}

# Install dependencies
Write-Host "`nInstalling npm dependencies..." -ForegroundColor Yellow
Push-Location $backendPath
try {
    $npmInstall = & npm install 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Failed to install npm dependencies" -ForegroundColor Red
        Write-Host $npmInstall
        exit 1
    }
    Write-Host "✓ npm dependencies installed" -ForegroundColor Green
}
finally {
    Pop-Location
}

# Create the Windows Service
Write-Host "`nCreating Windows Service..." -ForegroundColor Yellow

$nodeExe = (Get-Command node).Source
$appJs = Join-Path $backendPath "src\server.js"

Write-Host "Node.exe: $nodeExe"
Write-Host "App file: $appJs"

# Install service with NSSM
& $nssmPath install $ServiceName $nodeExe $appJs 2>&1 | Out-Null

if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Failed to create service" -ForegroundColor Red
    exit 1
}

Write-Host "✓ Service created" -ForegroundColor Green

# Configure service properties
Write-Host "`nConfiguring service properties..." -ForegroundColor Yellow

& $nssmPath set $ServiceName DisplayName $DisplayName 2>&1 | Out-Null
& $nssmPath set $ServiceName Description $Description 2>&1 | Out-Null

# Set working directory
& $nssmPath set $ServiceName AppDirectory $backendPath 2>&1 | Out-Null

# Configure logging
& $nssmPath set $ServiceName AppStdout "$logsPath\stdout.log" 2>&1 | Out-Null
& $nssmPath set $ServiceName AppStderr "$logsPath\stderr.log" 2>&1 | Out-Null

# Restart behavior
& $nssmPath set $ServiceName AppRestartDelay 1000 2>&1 | Out-Null
& $nssmPath set $ServiceName StartupType auto 2>&1 | Out-Null

Write-Host "✓ Service configured" -ForegroundColor Green

# Start the service
Write-Host "`nStarting service..." -ForegroundColor Yellow
Start-Service -Name $ServiceName -ErrorAction SilentlyContinue | Out-Null
Start-Sleep -Seconds 2

# Check if service is running
$service = Get-Service -Name $ServiceName
if ($service.Status -eq "Running") {
    Write-Host "✓ Service is running" -ForegroundColor Green
}
else {
    Write-Host "WARNING: Service is not running. Check logs at: $logsPath" -ForegroundColor Yellow
}

Write-Host "`n================================================" -ForegroundColor Cyan
Write-Host "Installation Complete!" -ForegroundColor Green
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "`nService Information:" -ForegroundColor Cyan
Write-Host "  Service Name: $ServiceName"
Write-Host "  Display Name: $DisplayName"
Write-Host "  Status: $($service.Status)"
Write-Host "  Start Type: $($service.StartType)"
Write-Host "`nUseful Commands:" -ForegroundColor Cyan
Write-Host "  Start service:   Start-Service -Name `"$ServiceName`""
Write-Host "  Stop service:    Stop-Service -Name `"$ServiceName`""
Write-Host "  Restart service: Restart-Service -Name `"$ServiceName`""
Write-Host "  View logs:       Get-Content `"$logsPath\stdout.log`" -Tail 50"
Write-Host "  Remove service:  & '.\uninstall-windows-service.ps1'"
Write-Host "`nAccess the dashboard at: http://localhost:3000"
Write-Host ""
