#Requires -Version 5.1
<#
.SYNOPSIS
Registers Presenton (Ollama + FastAPI + Next.js) to start automatically at
Windows logon, without opening a console window.

.DESCRIPTION
Creates a tiny VBS launcher in the current user's Startup folder that runs
start-presenton.ps1 -NoBrowser hidden. No administrator rights are required.
Re-running the script is safe: the launcher file is simply overwritten.
#>
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$StartScript = Join-Path $Root "start-presenton.ps1"
if (-not (Test-Path $StartScript)) {
    throw "start-presenton.ps1 not found next to scripts/: $StartScript"
}

$StartupDir = [Environment]::GetFolderPath("Startup")
if (-not (Test-Path $StartupDir)) {
    New-Item -ItemType Directory -Force -Path $StartupDir | Out-Null
}
$Launcher = Join-Path $StartupDir "presenton-autostart.vbs"

# Double quotes inside a VBScript string literal are written as "".
$EscapedScript = $StartScript.Replace('"', '""')
$Vbs = @"
Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""$EscapedScript"" -NoBrowser", 0, False
"@
[IO.File]::WriteAllText($Launcher, $Vbs, [Text.Encoding]::ASCII)
Write-Host "[OK] Startup launcher created: $Launcher"

# Start it now if the services are not already listening, then report status.
function Test-Port([int]$Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        if ($async.AsyncWaitHandle.WaitOne(500)) {
            $client.EndConnect($async)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

if (-not ((Test-Port 11434) -and (Test-Port 8000) -and (Test-Port 3200))) {
    Start-Process -FilePath "wscript.exe" -ArgumentList "`"$Launcher`"" -WindowStyle Hidden
    for ($i = 0; $i -lt 90; $i++) {
        if ((Test-Port 11434) -and (Test-Port 8000) -and (Test-Port 3200)) { break }
        Start-Sleep -Seconds 1
    }
}

$ollama = Test-Port 11434
$fastapi = Test-Port 8000
$nextjs = Test-Port 3200
Write-Host ("Services: ollama={0} fastapi={1} nextjs={2}" -f $ollama, $fastapi, $nextjs)
if (-not ($ollama -and $fastapi -and $nextjs)) {
    Write-Warning "Some services did not become ready. Check app_data\logs\ and run start-presenton.ps1 manually."
}
