#Requires -Version 5.1
<#
.SYNOPSIS
Removes the Presenton logon launcher created by install-autostart.ps1.
#>
$ErrorActionPreference = "Stop"

$StartupDir = [Environment]::GetFolderPath("Startup")
$Launcher = Join-Path $StartupDir "presenton-autostart.vbs"
if (Test-Path $Launcher) {
    Remove-Item -Force $Launcher
    Write-Host "[OK] Startup launcher removed: $Launcher"
} else {
    Write-Host "[INFO] No startup launcher found at: $Launcher"
}
Write-Host "Running services were not stopped. To stop them, close the FastAPI/Next.js/Ollama processes."
