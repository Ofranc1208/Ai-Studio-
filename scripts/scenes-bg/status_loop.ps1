# Keeps STATUS.md current and builds a contact sheet for every location whose pack just finished. Runs on its own.
$s='C:\Users\oscar\AppData\Local\Temp\mm-decision\scenes-bg'; $root='D:\AI-Movie-Studio\_library\scenes-bg'
$queue='conference-room','construction-site','product-demo-table','clinic-consult-room','office','office-desk','podcast-set','hotel-lobby','pharmacy-counter','gym','living-room','cozy-kitchen','bedroom','bathroom-vanity','dining-table','window-nook','yoga-studio','city-street','park','car-interior','garage-workshop','forest-trail','grocery-aisle','train-station','restaurant'
while($true){
  $log=Get-Content "$s\cinema.log" -ErrorAction SilentlyContinue
  $done=@($log | ? { $_ -match 'LOC_DONE (\S+)' } | % { $Matches[1] } | select -Unique)
  foreach($l in $done){ if(-not (Test-Path "$s\sheets\$l.jpg") -or ((Get-Item "$s\sheets\$l.jpg").LastWriteTime -lt (Get-Item "$s\cinema.log").LastWriteTime.AddHours(-3))){ & powershell -NoProfile -File "$s\contact.ps1" -locs $l -master | Out-Null } }
  $qaDone=@(Get-ChildItem $root -Directory | ? { Test-Path "$root\$($_.Name)\cinematic\qa.json" } | % Name)
  $lines=@("# Scenes build STATUS (auto-updated $(Get-Date -Format 'yyyy-MM-dd HH:mm') ET)","","Queue: pro_queue.ps1 -> cinema_runner_pro.py (waits for gpu.lock, then ComfyUI queue). Logs: cinema.log, pro_err.txt. Contact sheets: sheets\<loc>.jpg. QA: apply_qa.py <loc> [angle=reason]. A location is QA'd when cinematic\qa.json exists.","","| # | location | plates | pack done | QA'd | last log |","|---|---|---|---|---|---|")
  $i=0; foreach($l in $queue){ $i++; $n=(Get-ChildItem "$root\$l\cinematic\${l}_*_v*.png" -ErrorAction SilentlyContinue | % { $_.Name -replace "^${l}_(.*)_v\d+\.png$",'$1' } | select -Unique | measure).Count
    $lines+="| $i | $l | $n/11 | $(if($done -contains $l){'yes'}else{'no'}) | $(if($qaDone -contains $l){'yes'}else{'no'}) | |" }
  $lines+=""; $lines+="Last log lines:"; $lines+=(Get-Content "$s\cinema.log" -Tail 4); $lines+="gpu.lock: $(if(Test-Path C:\Users\oscar\AppData\Local\Temp\mm-decision\gpu.lock){ (Get-Content C:\Users\oscar\AppData\Local\Temp\mm-decision\gpu.lock) }else{'free'})"
  $lines | Set-Content "$s\STATUS.md" -Encoding UTF8
  Start-Sleep 240 }
