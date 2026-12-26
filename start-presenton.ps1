$ErrorActionPreference = "SilentlyContinue"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$AppData = Join-Path $Root "app_data"
$TempDir = Join-Path $Root "temp"
$LogsDir = Join-Path $AppData "logs"
New-Item -ItemType Directory -Force -Path $AppData, $TempDir, $LogsDir | Out-Null

function Test-LocalPort([int]$Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        if ($async.AsyncWaitHandle.WaitOne(800)) {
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

$env:APP_DATA_DIRECTORY = $AppData
$env:TEMP_DIRECTORY = $TempDir
$env:NEXT_PUBLIC_FAST_API = "http://127.0.0.1:8000"
$env:FAST_API_INTERNAL_URL = "http://127.0.0.1:8000"
$env:NEXT_PUBLIC_URL = "http://localhost:3200"
$env:PRESENTON_DESKTOP_ORIGINS = "http://127.0.0.1:3200,http://localhost:3200"
$env:USER_CONFIG_PATH = Join-Path $AppData "userConfig.json"
$env:LLM = "ollama"
$env:OLLAMA_URL = "http://127.0.0.1:11434"
$env:OLLAMA_MODEL = "qwen2.5:14b-instruct-q4_K_M"
$env:DISABLE_IMAGE_GENERATION = "false"
$env:IMAGE_PROVIDER = "local"
$env:LOCAL_IMAGE_PRELOAD = "true"
$env:LOCAL_IMAGE_MODEL_DIR = Join-Path $Root "models\dreamshaper-8"
$env:HF_HUB_OFFLINE = "1"
$env:TRANSFORMERS_OFFLINE = "1"
$env:DIFFUSERS_OFFLINE = "1"
$env:PUPPETEER_EXECUTABLE_PATH = Join-Path $env:USERPROFILE ".cache\puppeteer\chrome\win64-158.0.8127.88\chrome-win64\chrome.exe"
$env:PUPPETEER_CACHE_DIR = Join-Path $env:USERPROFILE ".cache\puppeteer"
$env:MEM0_ENABLED = "false"
$env:PRESENTON_COMMUNITY_ENABLED = "false"
$env:DISABLE_ANONYMOUS_TRACKING = "true"
$env:AUTH_USERNAME = "admin"
$env:AUTH_PASSWORD = "Admin123@"
$env:PYTHONUNBUFFERED = "1"

$Python = Join-Path $Root "servers\fastapi\.venv\Scripts\python.exe"
$Node = "C:\Program Files\nodejs\node.exe"

if (-not (Test-LocalPort 11434)) {
    $Ollama = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
    if (-not (Test-Path $Ollama)) { $Ollama = "C:\Program Files\Ollama\ollama.exe" }
    if (Test-Path $Ollama) {
        Start-Process -FilePath $Ollama `
            -ArgumentList "serve" `
            -WindowStyle Hidden `
            -RedirectStandardOutput (Join-Path $LogsDir "ollama.log") `
            -RedirectStandardError (Join-Path $LogsDir "ollama.err.log")
    }
}

if (-not (Test-LocalPort 8000)) {
    Start-Process -FilePath $Python `
        -ArgumentList "server.py", "--port", "8000" `
        -WorkingDirectory (Join-Path $Root "servers\fastapi") `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogsDir "fastapi.log") `
        -RedirectStandardError (Join-Path $LogsDir "fastapi.err.log")
}

if (-not (Test-LocalPort 3200)) {
    Start-Process -FilePath $Node `
        -ArgumentList "node_modules\next\dist\bin\next", "dev", "--webpack", "-p", "3200" `
        -WorkingDirectory (Join-Path $Root "servers\nextjs") `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogsDir "nextjs.log") `
        -RedirectStandardError (Join-Path $LogsDir "nextjs.err.log")
}

# Wait for both local servers, then open the app in the default browser.
for ($i = 0; $i -lt 90; $i++) {
    if ((Test-LocalPort 8000) -and (Test-LocalPort 3200)) { break }
    Start-Sleep -Seconds 1
}
if ($args -notcontains "-NoBrowser") {
    Start-Sleep -Seconds 5
    Start-Process "http://localhost:3200"
}
