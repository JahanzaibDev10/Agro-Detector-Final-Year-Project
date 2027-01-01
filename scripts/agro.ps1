param([ValidateSet("setup","atlas","init","seed","admin","check","smtp","gmail","backend","frontend","dev","test","integration")][string]$Action="dev")
$ErrorActionPreference="Stop"
$root=Split-Path -Parent $PSScriptRoot
$backend=Join-Path $root "backend"
$python=Join-Path $backend ".venv\Scripts\python.exe"
Push-Location -LiteralPath $root
try {
function Assert-CommandSuccess {
 if ($LASTEXITCODE -ne 0) { throw "Command failed with exit code $LASTEXITCODE" }
}
function Invoke-AgroNpm {
 # Windows PowerShell redirects native warnings to its error stream.
 # Preserve that output and use npm's exit code as the result.
 $ErrorActionPreference="Continue"
 & npm.cmd @args
 Assert-CommandSuccess
}
if ($Action -eq "frontend") {Invoke-AgroNpm run dev "--" --host localhost --port 5173 --strictPort; exit}
if ($Action -eq "setup"){
 if (!(Test-Path -LiteralPath $python)){python -m venv backend\.venv; Assert-CommandSuccess}
 & $python -m pip install -r backend\requirements.txt
 Assert-CommandSuccess
 Invoke-AgroNpm install --no-audit --no-fund
}
if (!(Test-Path -LiteralPath $python)) {throw "Run scripts\agro.ps1 setup first."}
Set-Location -LiteralPath $backend
if ($Action -in "setup","init","seed","atlas","admin","check","smtp","gmail"){
 & $python -m scripts.manage $Action
 Assert-CommandSuccess
 exit
}
if ($Action -in "test","integration") {
 if ($Action -eq "integration"){
 & $python -m pytest -q tests/test_browser.py
 Assert-CommandSuccess
 exit
 }
 & $python -m ruff check app scripts tests
 Assert-CommandSuccess
 & $python -m pytest -q
 Assert-CommandSuccess
 Set-Location -LiteralPath $root
 Invoke-AgroNpm run lint
 Invoke-AgroNpm test
 Invoke-AgroNpm run build
 exit
}
$serverArgs=@("-m","uvicorn","app.main:app","--host","127.0.0.1","--port","8000","--no-access-log")
if ($Action -eq "backend") { & $python @serverArgs; Assert-CommandSuccess; exit }
if(Get-NetTCPConnection -State Listen -LocalPort 8000 -ErrorAction SilentlyContinue){throw "Port 8000 already in use. No process was stopped."}
$server=Start-Process -FilePath $python -ArgumentList $serverArgs -WorkingDirectory $backend -WindowStyle Hidden -PassThru
try{
 $ready=$false
 for($attempt=0;$attempt -lt 60;$attempt++){
   if ($server.HasExited){throw "API failed to start. Run the backend action to view the error."}
   try {
     $result=Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -TimeoutSec 2
     if ($result.status -eq "Connected"){ $ready=$true; break }
   } catch { Start-Sleep -Milliseconds 500 }
 }
 if(!$ready){throw "Timed out waiting for FastAPI."}
 Set-Location -LiteralPath $root
 Invoke-AgroNpm run dev "--" --host localhost --port 5173 --strictPort
}finally{
 if(!$server.HasExited){taskkill.exe /PID $server.Id /T /F | Out-Null}
}

} finally { Pop-Location }
