@echo off
echo ========================================
echo   SAGE AI - Instalacion
echo ========================================
echo.

REM Crear entorno virtual
echo [1/3] Creando entorno virtual...
python -m venv venv
if errorlevel 1 (
    echo [ERROR] No se pudo crear el entorno virtual.
    echo Verifica que Python este instalado correctamente.
    pause
    exit /b 1
)

REM Activar entorno virtual
echo [2/3] Activando entorno virtual...
call venv\Scripts\activate.bat

REM Instalar dependencias
echo [3/3] Instalando dependencias...
pip install --upgrade pip
pip install -r requirements.txt

echo.
echo ========================================
echo   Instalacion completada!
echo ========================================
echo.
echo Para iniciar el servidor ejecuta: run.bat
echo.
pause
