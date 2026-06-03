@echo off
echo Starting RAG-Agent Services...

:: Start the Python Flask Backend API in a new window
echo Starting Backend API (api.py) on Port 5000...
start "RAG-Agent Backend API" cmd /c "python api.py"

:: Wait for a moment to ensure API starts
timeout /t 3 /nobreak > NUL

:: Start the Frontend HTTP server in a new window
echo Starting Frontend HTTP Server on Port 8000...
cd frontend
start "RAG-Agent Frontend" cmd /c "python -m http.server 8000"

:: Open the browser to the frontend url
echo Opening default browser...
start http://localhost:8000

echo Services started successfully!
pause
