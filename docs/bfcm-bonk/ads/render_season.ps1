# Renders season\<id>.html to out\<phase>\<id>.png at 1080x1350 (phase = the id's prefix: ebf, bf, cm, g->gift, gc, rb).
# Usage: .\render_season.ps1 [id ...]   (no ids = every html in season\)
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$prof = Join-Path $env:TEMP 'bonk-season-render-r2'
$ids = $args
$files = if ($ids) { $ids | ForEach-Object { Get-Item (Join-Path $dir "season\$_.html") } } else { Get-ChildItem -Path (Join-Path $dir 'season') -Filter '*.html' }
foreach ($f in $files) {
  $p = ($f.BaseName -split '-')[0]; if ($p -eq 'g') { $p = 'gift' }
  $od = Join-Path $dir "out\$p"; New-Item -ItemType Directory -Force $od | Out-Null
  $out = Join-Path $od "$($f.BaseName).png"
  & $chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --user-data-dir="$prof" --window-size="1080,1350" --virtual-time-budget=6000 --screenshot="$out" ("file:///" + $f.FullName.Replace('\','/')) 2>$null | Out-Null
  Write-Output $out
}
