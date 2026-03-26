@echo off
echo ========================================
echo   SAGE AI - Backend Server
echo ========================================
echo.

REM Verificar si existe el entorno virtual
if not exist "venv\" (
    echo [ERROR] No se encontro el entorno virtual.
    echo Por favor ejecuta: python -m venv venv
    echo.
    pause
    exit /b 1
)

REM Activar entorno virtual
echo [1/3] Activando entorno virtual...
call venv\Scripts\activate.bat

REM Verificar si están instaladas las dependencias
echo [2/3] Verificando dependencias...
python -c "import fastapi" 2>nul
if errorlevel 1 (
    echo [AVISO] Instalando dependencias...
    pip install -r requirements.txt
)

REM Ejecutar servidor
echo [3/3] Iniciando servidor SAGE AI...
echo.
echo ========================================
echo   Servidor disponible en:
echo   - API: http://localhost:8000
echo   - Docs: http://localhost:8000/docs
echo ========================================
echo.
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

pause
