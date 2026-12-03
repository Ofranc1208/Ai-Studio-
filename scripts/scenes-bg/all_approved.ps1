param([string]$out='C:\Users\oscar\AppData\Local\Temp\mm-decision\scenes-bg\sheets\all-approved.jpg')
Add-Type -AssemblyName System.Drawing
$root='D:\AI-Movie-Studio\_library\scenes-bg'
$order='master_wide','front','side','left45','right45','reverse','medium','detail','low','high','evening'
$items=@()
Get-ChildItem $root -Directory | Sort-Object Name | % {
  $id=$_.Name; $dir="$($_.FullName)\cinematic"; if(!(Test-Path $dir)){return}
  $hero=$null
  foreach($a in $order){
    $f=Get-ChildItem "$dir\${id}_${a}_v*.png" -EA SilentlyContinue | Sort-Object { [int]($_.BaseName -replace '.*_v','') } | Select-Object -Last 1
    if(-not $f){continue}
    $j="$($f.FullName -replace '\.png$','.json')"; if(!(Test-Path $j)){continue}
    $st=(Get-Content $j -Raw | ConvertFrom-Json).approval.status
    if($st -eq 'approved'){ $hero=[pscustomobject]@{id=$id;a=$a;f=$f}; break }
  }
  if($hero){ $items+=$hero }
}
$W=240;$H=426;$cols=6;$rows=[Math]::Ceiling($items.Count/$cols)
$enc=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? { $_.MimeType -eq 'image/jpeg' }
$p=New-Object System.Drawing.Imaging.EncoderParameters 1
$p.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality),([long]85)
$bmp=New-Object System.Drawing.Bitmap ($cols*$W),($rows*($H+28))
$g=[System.Drawing.Graphics]::FromImage($bmp); $g.Clear([System.Drawing.Color]::FromArgb(18,18,18)); $g.InterpolationMode='HighQualityBicubic'
$font=New-Object System.Drawing.Font 'Arial',8
$i=0
foreach($it in $items){
  $img=[System.Drawing.Image]::FromFile($it.f.FullName)
  $x=($i%$cols)*$W; $y=[Math]::Floor($i/$cols)*($H+28)
  $g.DrawImage($img,$x,$y+20,$W,$H)
  $g.DrawString("$($it.id)  $($it.a)",$font,[System.Drawing.Brushes]::White,$x+3,$y+2)
  $img.Dispose(); $i++
}
$g.Dispose(); $bmp.Save($out,$enc,$p); $bmp.Dispose()
"locations $($items.Count) file $((Get-Item $out).Length)"
$items | % { "$($_.id) $($_.a)" }
