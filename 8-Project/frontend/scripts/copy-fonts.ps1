# 準備 dxf-viewer 繪製 DXF 文字用的字型 → public/fonts/（不進版控，每台開發機執行一次）。
# 用 Noto Sans TC（與 DinoCad 文字樣式 NotoSansTC-Regular 一致）。
# 注意：不要用標楷體 kaiu.ttf / 細明體 —— 它們的字形靠 TrueType hinting 組合筆畫，
#       dxf-viewer 用的 opentype.js 不執行 hinting，筆畫會錯位。
# Windows 內建的是可變字型（預設字重 Thin），用 fontTools 產生 Regular(400) 靜態版。
$dest = Join-Path $PSScriptRoot "..\public\fonts"
New-Item -ItemType Directory -Force $dest | Out-Null
$vf = Join-Path $env:WINDIR "Fonts\NotoSansTC-VF.ttf"
if (-not (Test-Path $vf)) { Write-Error "找不到 $vf（請安裝 Noto Sans TC）"; exit 1 }

$out = Join-Path $dest "NotoSansTC-Regular.ttf"
$py = (Get-Command python -ErrorAction SilentlyContinue).Source
if ($py) { & $py -I -m fontTools.varLib.instancer $vf wght=400 -o $out 2>&1 | Out-Null }
if (Test-Path $out) {
    Write-Host "created NotoSansTC-Regular.ttf"
} else {
    Write-Warning "fontTools 不可用（pip install fonttools），改複製可變字型（字會偏細）"
    Copy-Item $vf $dest -Force
}
