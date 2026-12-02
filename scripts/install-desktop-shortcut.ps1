# Installs the desktop launcher for AI Production Studio.
# Creates exactly one icon on the desktop: "AI Production Studio.lnk"
# (starts the dev server and ComfyUI if needed, then opens http://127.0.0.1:3000).
# The code itself lives at Desktop\Projects\AI-Production-Studio — open that folder in Cursor.
# Also removes the leftover "AI Production Studio (open).url" if it is present.
$ErrorActionPreference = "Stop"
$Repo = Split-Path -Parent $PSScriptRoot
$Desktop = [Environment]::GetFolderPath("Desktop")
$sh = New-Object -ComObject WScript.Shell

$lnkPath = Join-Path $Desktop "AI Production Studio.lnk"
$lnk = $sh.CreateShortcut($lnkPath)
$lnk.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Repo\scripts\launch-studio.ps1`""
$lnk.WorkingDirectory = $Repo
$lnk.Description = "Start AI Production Studio (dev server + ComfyUI if needed) and open http://127.0.0.1:3000"
$icon = Join-Path $Repo "public\studio.ico"
$lnk.IconLocation = if (Test-Path $icon) { "$icon,0" } else { "$env:SystemRoot\System32\imageres.dll,190" }
$lnk.WindowStyle = 7
$lnk.Save()

# Optional: an "Open in Cursor" shortcut inside Desktop\Projects (not on the desktop root).
$cursor = Join-Path $env:LOCALAPPDATA "Programs\cursor\Cursor.exe"
$projects = Join-Path $Desktop "Projects"
if (Test-Path $cursor) {
  $codeLnk = $sh.CreateShortcut((Join-Path $projects "AI Production Studio - Open in Cursor.lnk"))
  $codeLnk.TargetPath = $cursor
  $codeLnk.Arguments = "`"$Repo`""
  $codeLnk.WorkingDirectory = $Repo
  $codeLnk.Description = "Open the AI Production Studio repo in Cursor"
  $codeLnk.IconLocation = "$cursor,0"
  $codeLnk.Save()
}

$staleUrl = Join-Path $Desktop "AI Production Studio (open).url"
if (Test-Path $staleUrl) { Remove-Item $staleUrl -Force }

Write-Output "Created $lnkPath"
Write-Output "Repo: $Repo"
