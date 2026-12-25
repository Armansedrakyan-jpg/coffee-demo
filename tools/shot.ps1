# Делает скриншот страницы в headless-Chrome и уменьшает его до 1000px по ширине.
# Использование: .\tools\shot.ps1 -Name hero -Url http://localhost:4173/ [-Height 900] [-Budget 9000]
param(
  [Parameter(Mandatory = $true)][string]$Name,
  [string]$Url = 'http://localhost:4173/',
  [int]$Width = 1440,
  [int]$Height = 900,
  [int]$Budget = 9000,
  [int]$MaxWidth = 1200
)

$root = Split-Path -Parent $PSScriptRoot
$shots = Join-Path $root '.shots'
New-Item -ItemType Directory -Force -Path $shots | Out-Null

$raw = Join-Path $shots "$Name.png"
$small = Join-Path $shots "${Name}s.jpg"
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'

& $chrome --headless=new --enable-unsafe-swiftshader --hide-scrollbars `
  "--window-size=$Width,$Height" "--virtual-time-budget=$Budget" `
  "--screenshot=$raw" $Url 2>$null | Out-Null

if (-not (Test-Path $raw)) { throw "Chrome не записал $raw" }

Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile($raw)
$w = [Math]::Min($MaxWidth, $src.Width)
$h = [int]($src.Height * $w / $src.Width)
$bmp = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = 'HighQualityBicubic'
$g.DrawImage($src, 0, 0, $w, $h)
$bmp.Save($small)
$g.Dispose(); $bmp.Dispose(); $src.Dispose()

Write-Output "ok: $small ($((Get-Item $small).Length) bytes)"
