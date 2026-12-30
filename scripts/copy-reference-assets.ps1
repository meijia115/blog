# 岁月博客 · Win11 一键搬运原版静态视觉素材脚本
# 仅搬运 10 片字体、图标字体、宣纸纸纹与 favicon，绝不复制任何旧 PHP/CSS/JS 业务代码

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$RefAssets = Join-Path $ProjectRoot "2028blog-flyio-main\assets"
$TargetAssets = Join-Path $ProjectRoot "public\assets"

if (-not (Test-Path $RefAssets)) {
    Write-Host "[错误] 未找到原仓库素材目录: $RefAssets" -ForegroundColor Red
    Write-Host "请确认 2028blog-flyio-main 已解压在项目根目录。" -ForegroundColor Yellow
    exit 1
}

$Dirs = @("fonts", "icons", "images", "static")
foreach ($d in $Dirs) {
    $src = Join-Path $RefAssets $d
    $dst = Join-Path $TargetAssets $d
    if (Test-Path $src) {
        New-Item -ItemType Directory -Force -Path $dst | Out-Null
        Copy-Item -Path (Join-Path $src "*") -Destination $dst -Recurse -Force
        Write-Host "[完成] 已搬运 assets\$d -> public\assets\$d" -ForegroundColor Green
    } else {
        Write-Host "[跳过] 未找到目录: $src" -ForegroundColor Yellow
    }
}

Write-Host "`n全部宣纸视觉素材搬运完毕！共搬运文件数：" -ForegroundColor Cyan
(Get-ChildItem -Path $TargetAssets -Recurse -File).Count
