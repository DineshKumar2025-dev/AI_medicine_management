@echo off
cd /d "%~dp0"

if not exist ".env" (
    echo Missing .env file. Copy .env.example to .env and configure PostgreSQL first.
    pause
    exit /b 1
)

python -c "import dotenv, uvicorn" >nul 2>&1
if errorlevel 1 (
    echo FastAPI dependencies are missing.
    echo Install them with: python -m pip install -r API\requirements.txt
    pause
    exit /b 1
)

python -m uvicorn main:app --app-dir API --reload --host 127.0.0.1 --port 8000
