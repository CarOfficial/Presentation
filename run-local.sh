#!/usr/bin/env bash
# Local (non-Docker) dev runner for Presenton: FastAPI on 8000, Next.js on 3000.
set -e

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="/c/Program Files/nodejs:$PATH"
export APP_DATA_DIRECTORY="$ROOT/app_data"
export TEMP_DIRECTORY="$ROOT/temp"
export NEXT_PUBLIC_FAST_API="http://127.0.0.1:8000"
export FAST_API_INTERNAL_URL="http://127.0.0.1:8000"
export NEXT_PUBLIC_URL="http://127.0.0.1:3100"
export USER_CONFIG_PATH="$APP_DATA_DIRECTORY/userConfig.json"

# Local LLM through Ollama
export LLM="ollama"
export OLLAMA_URL="http://127.0.0.1:11434"
export OLLAMA_MODEL="qwen2.5:14b-instruct-q4_K_M"

# Image generation stays on; Pollinations needs no API key.
export DISABLE_IMAGE_GENERATION="false"
export IMAGE_PROVIDER="local"
export MEM0_ENABLED="false"
export PRESENTON_COMMUNITY_ENABLED="false"
export DISABLE_ANONYMOUS_TRACKING="true"
export HF_HUB_OFFLINE="1"

export AUTH_USERNAME="admin"
export AUTH_PASSWORD="Admin123@"

mkdir -p "$APP_DATA_DIRECTORY" "$TEMP_DIRECTORY"

cd "$ROOT/servers/fastapi"
".venv/Scripts/python.exe" server.py --port 8000 > /tmp/fastapi.log 2>&1 &
FASTAPI_PID=$!

cd "$ROOT/servers/nextjs"
"/c/Program Files/nodejs/node.exe" node_modules/next/dist/bin/next dev --webpack -p 3100 > /tmp/nextjs.log 2>&1 &
NEXT_PID=$!

echo "FastAPI  (pid $FASTAPI_PID) -> http://127.0.0.1:8000/docs"
echo "Presenton UI (pid $NEXT_PID) -> http://127.0.0.1:3100"
echo "Logs: /tmp/fastapi.log and /tmp/nextjs.log"

trap 'kill $FASTAPI_PID $NEXT_PID 2>/dev/null' INT TERM
wait
