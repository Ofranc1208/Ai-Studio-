# AI Production Studio launcher (desktop shortcut target).
# Starts the dev server and ComfyUI only when they are not already running, then opens the studio.
$ErrorActionPreference = "SilentlyContinue"
$Repo = Split-Path -Parent $PSScriptRoot
$Url = "http://127.0.0.1:3000/"
$ComfyExe = "C:\Program Files\Comfy Desktop\Comfy Desktop.exe"   # the existing Comfy Desktop launch method

function Test-Url($u) {
  try { $r = Invoke-WebRequest -Uri $u -UseBasicParsing -TimeoutSec 3; return $r.StatusCode -lt 500 } catch { return $false }
}

# 1. ComfyUI (generation engine) on 127.0.0.1:8188.
if (-not (Test-Url "http://127.0.0.1:8188/system_stats")) {
  if (-not (Get-Process -Name "Comfy Desktop" -ErrorAction SilentlyContinue)) {
    if (Test-Path $ComfyExe) { Start-Process -FilePath $ComfyExe }
  }
}

# 2. Studio dev server on 127.0.0.1:3000 (npm run dev in its own minimized window).
if (-not (Test-Url $Url)) {
  Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "title AI Production Studio - dev server && npm run dev" -WorkingDirectory $Repo -WindowStyle Minimized
  for ($i = 0; $i -lt 90; $i++) { Start-Sleep -Seconds 1; if (Test-Url $Url) { break } }
}

# 3. Open the studio.
Start-Process $Url
