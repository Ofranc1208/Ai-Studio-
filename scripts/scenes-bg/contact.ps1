param([string]$locs,[switch]$master)
Add-Type -AssemblyName System.Drawing
$root='D:\AI-Movie-Studio\_library\scenes-bg'; $out='C:\Users\oscar\AppData\Local\Temp\mm-decision\scenes-bg\sheets'; New-Item -ItemType Directory $out -Force | Out-Null
$order='master_wide','front','side','left45','right45','reverse','medium','detail','low','high','evening'
$enc=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? { $_.MimeType -eq 'image/jpeg' }; $p=New-Object System.Drawing.Imaging.EncoderParameters 1; $p.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality),([long]85)
foreach($loc in $locs.Split(',')){ $d="$root\$loc\cinematic"; $items=@()
  foreach($a in $order){ $f=Get-ChildItem "$d\${loc}_${a}_v*.png" -ErrorAction SilentlyContinue | sort { [int]($_.BaseName -replace '.*_v','') } | select -Last 1; if($f){ $items+=[pscustomobject]@{a=$a;f=$f} } }
  if(!$items){continue}
  $W=300;$H=533;$cols=6;$rows=[Math]::Ceiling($items.Count/$cols)
  $bmp=New-Object System.Drawing.Bitmap ($cols*$W),($rows*($H+18)); $g=[System.Drawing.Graphics]::FromImage($bmp); $g.Clear([System.Drawing.Color]::FromArgb(20,20,20)); $g.InterpolationMode='HighQualityBicubic'
  $font=New-Object System.Drawing.Font 'Arial',9; $i=0
  foreach($it in $items){ $img=[System.Drawing.Image]::FromFile($it.f.FullName); $x=($i%$cols)*$W; $y=[Math]::Floor($i/$cols)*($H+18)
    $g.DrawImage($img,$x,$y+18,$W,$H); $g.DrawString("$($it.a) $($it.f.BaseName -replace '.*_v','v')",$font,[System.Drawing.Brushes]::White,$x+4,$y+2); $img.Dispose(); $i++ }
  $g.Dispose(); $bmp.Save("$out\$loc.jpg",$enc,$p); $bmp.Dispose()
  if($master){ $m=Get-ChildItem "$d\${loc}_master_wide_v*.png" | sort { [int]($_.BaseName -replace '.*_v','') } | select -Last 1; $img=[System.Drawing.Image]::FromFile($m.FullName); $b=New-Object System.Drawing.Bitmap 816,1440; $g=[System.Drawing.Graphics]::FromImage($b); $g.InterpolationMode='HighQualityBicubic'; $g.DrawImage($img,0,0,816,1440); $g.Dispose(); $b.Save("$out\${loc}_master.jpg",$enc,$p); $b.Dispose(); $img.Dispose() }
  "$loc $($items.Count)" }
