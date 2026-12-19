param([string]$Src, [string]$OutBase)
# One 4K source image -> the three tiers the game uses (see js/img.js): name.jpg (1792 wide), name_2k.jpg (2048), name_4k.jpg (4096).
# Usage (System.Drawing must be loaded before the script is parsed):
#   powershell -Command "Add-Type -AssemblyName System.Drawing; & tools\mktiers.ps1 -Src src.jpg -OutBase assets\bg\fr_gate"
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$i = [System.Drawing.Image]::FromFile((Resolve-Path $Src))
foreach ($t in @(@('', 1792, 88), @('_2k', 2048, 88), @('_4k', 4096, 90))) {
  $w = $t[1]; $h = [int][math]::Round($i.Height * $w / $i.Width)
  $b = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($b); $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($i, 0, 0, $w, $h); $g.Dispose()
  $p = New-Object System.Drawing.Imaging.EncoderParameters 1
  $p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]$t[2])
  $b.Save((Join-Path (Get-Location).Path ($OutBase + $t[0] + '.jpg')), $codec, $p); $b.Dispose()      # .NET resolves relative paths against its own current dir, not PowerShell's
}
$i.Dispose()
