@echo off
TITLE EchoPenalty Starter

:: Frontend starten (Neues Fenster)
start "Frontend: EchoPenalty" cmd /k "cd /d C:\Streaming\Code\echopanalty && npm run dev"

:: Whisper Server starten (Neues Fenster)
start "Whisper Server" cmd /k "cd /d C:\Streaming\Code\echopanalty\python && .\venv\Scripts\activate && python whisper_server.py"

exit