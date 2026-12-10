param([string]$outdir, [string[]]$ids)
$ads = 'C:\Users\wetzl\OneDrive\Apps\Desktop\Mobius Digital\Mobius Digital Tools\.claude\worktrees\bonk-bfcm-ads-76369a\docs\bfcm-bonk\ads'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
New-Item -ItemType Directory -Force $outdir | Out-Null
foreach ($id in $ids) {
  $f = Join-Path $ads "season_fix\$id.html"
  $out = Join-Path $outdir "$id.png"
  $prof = Join-Path $env:TEMP "bonkfix-$id"
  $url = "file:///" + $f.Replace('\','/').Replace(' ','%20')
  $p = Start-Process -FilePath $chrome -PassThru -WindowStyle Hidden -ArgumentList @('--headless=new','--disable-gpu','--hide-scrollbars','--force-device-scale-factor=1',"--user-data-dir=`"$prof`"",'--window-size=1080,1350','--virtual-time-budget=6000',"--screenshot=`"$out`"",$url)
  if (-not $p.WaitForExit(90000)) { Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like "*bonkfix-$id*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Write-Output "TIMEOUT $id" }
  else { Write-Output "ok $id $((Get-Item $out -ErrorAction SilentlyContinue).Length)" }
}
