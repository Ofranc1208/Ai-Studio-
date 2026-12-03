# Sequential GPU queue (pro + previews). Pause: create STOP_COVERAGE. Everything skips what exists.
$s='C:\Users\oscar\AppData\Local\Temp\mm-decision\scenes-bg'; cd $s; $log="$s\cinema.log"
Remove-Item "$s\STOP_COVERAGE" -ErrorAction SilentlyContinue
$locs='conference-room','construction-site','product-demo-table','clinic-consult-room','office','office-desk','podcast-set','hotel-lobby','pharmacy-counter','gym','living-room','cozy-kitchen','bedroom','bathroom-vanity','dining-table','window-nook','yoga-studio','city-street','park','car-interior','garage-workshop','forest-trail','grocery-aisle','train-station','restaurant'
"PRO_QUEUE start $(Get-Date -Format o)" | Add-Content $log
foreach($l in $locs){ if(Test-Path "$s\STOP_COVERAGE"){ "PRO_QUEUE stopped" | Add-Content $log; break }
  if($l -in 'train-station','restaurant'){ python cinema_runner_pro.py $l "${l}_master_wide" 2>&1 | Out-File -Append "$s\pro_err.txt" } else { python cinema_runner_pro.py $l 2>&1 | Out-File -Append "$s\pro_err.txt" } }
"PRO_QUEUE_DONE $(Get-Date -Format o)" | Add-Content $log
