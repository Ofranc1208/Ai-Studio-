# Creates "AI Production Studio.lnk" (starts what's needed, then opens the studio)
# and "AI Production Studio (open).url" (just opens the page) on the desktop.
$Repo = Split-Path -Parent $PSScriptRoot
$Desktop = [Environment]::GetFolderPath("Desktop")
$sh = New-Object -ComObject WScript.Shell
$lnk = $sh.CreateShortcut((Join-Path $Desktop "AI Production Studio.lnk"))
$lnk.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Repo\scripts\launch-studio.ps1`""
$lnk.WorkingDirectory = $Repo
$lnk.Description = "Start AI Production Studio (dev server + ComfyUI if needed) and open http://127.0.0.1:3000"
$icon = Join-Path $Repo "public\studio.ico"
$lnk.IconLocation = if (Test-Path $icon) { "$icon,0" } else { "$env:SystemRoot\System32\imageres.dll,190" }
$lnk.WindowStyle = 7
$lnk.Save()
Set-Content -Path (Join-Path $Desktop "AI Production Studio (open).url") -Value "[InternetShortcut]`r`nURL=http://127.0.0.1:3000/`r`nIconIndex=0`r`n" -Encoding ASCII
Write-Output "Created shortcuts in $Desktop"
