param(
  [switch]$ZipOnly,
  [switch]$Relogin,
  [string]$SiteName = "animated-moxie-51fa79",
  [string]$SiteId = "9fbda896-6f62-43ed-a83a-eab5e477baac"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "==> [1/2] 正在构建最新生产代码 (npm run build)..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) {
  throw "构建失败，请先修复 TypeScript 或 Vite 编译错误。"
}

if ($ZipOnly) {
  Write-Host "==> [2/2] 正在打包标准 POSIX 路径压缩包 (dist-deploy.zip)..." -ForegroundColor Cyan
  $ZipPath = Join-Path $ProjectRoot "dist-deploy.zip"
  if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }

  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [System.IO.Compression.ZipFile]::Open($ZipPath, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    $distRoot = (Resolve-Path (Join-Path $ProjectRoot "dist")).Path
    Get-ChildItem -Path $distRoot -Recurse -File | ForEach-Object {
      $relPath = $_.FullName.Substring($distRoot.Length + 1).Replace('\', '/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $zip,
        $_.FullName,
        $relPath,
        [System.IO.Compression.CompressionLevel]::Optimal
      ) | Out-Null
    }
  } finally {
    $zip.Dispose()
  }

  $sizeMB = [math]::Round((Get-Item $ZipPath).Length / 1MB, 2)
  Write-Host "打包完成: $ZipPath ($sizeMB MB)" -ForegroundColor Green
  exit 0
}

Write-Host "==> [2/2] 正在检查 Netlify 登录状态并上传 dist ($SiteName)..." -ForegroundColor Cyan

# Step 1: Check authentication; explicitly trigger browser OAuth login if not logged in!
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$isLoggedIn = $false

if (-not $Relogin) {
  $userJson = npx --yes netlify-cli api getCurrentUser 2>$null
  if ($LASTEXITCODE -eq 0 -and $userJson -and ($userJson -match '"email"|"id"')) {
    $isLoggedIn = $true
  }
}

if (-not $isLoggedIn) {
  Write-Host ""
  Write-Host "未检测到有效的 Netlify 登录授权，正在自动打开浏览器进行登录授权..." -ForegroundColor Yellow
  Write-Host "请在弹出的网页中点击 Authorize 完成授权，授权后会自动继续上传！" -ForegroundColor Yellow
  if ($Relogin) {
    npx --yes netlify-cli login --new
  } else {
    npx --yes netlify-cli login
  }
  if ($LASTEXITCODE -ne 0) {
    $ErrorActionPreference = $prevEAP
    throw "Netlify 浏览器授权登录未完成，请重试。"
  }
}

# Step 2: Use exact Site ID (UUID) directly, or resolve dynamically if custom SiteName provided
$deploySiteTarget = if ($SiteName -eq "animated-moxie-51fa79" -and $SiteId) { $SiteId } else { $SiteName }
try {
  $sitesRaw = npx --yes netlify-cli api listSites 2>$null
  if ($LASTEXITCODE -eq 0 -and $sitesRaw) {
    $sites = $sitesRaw | ConvertFrom-Json
    $matched = $sites | Where-Object { $_.name -eq $SiteName -or $_.id -eq $SiteName } | Select-Object -First 1
    if ($matched -and $matched.id) {
      $deploySiteTarget = $matched.id
      Write-Host "已匹配到 Netlify 站点: $($matched.name) (ID: $deploySiteTarget)" -ForegroundColor DarkCyan
    } elseif ($sites.Count -gt 0) {
      $availNames = ($sites | ForEach-Object { $_.name }) -join ", "
      Write-Host "警告：当前登录的 Netlify 账号下未找到站点 '$SiteName'。" -ForegroundColor Yellow
      Write-Host "当前账号已有站点：$availNames" -ForegroundColor Yellow
      Write-Host "提示：如需切换 Netlify 账号，请运行：.\scripts\deploy.ps1 -Relogin" -ForegroundColor Yellow
    }
  }
} catch {
  # Fallback cleanly to passing $SiteName if JSON parsing fails
}

$ErrorActionPreference = $prevEAP

Write-Host "正在上传 dist 到 Netlify..." -ForegroundColor Cyan
npx --yes netlify-cli deploy --prod --dir=dist --site=$deploySiteTarget
if ($LASTEXITCODE -ne 0) {
  throw "Netlify 上传失败。如果当前登录的不是拥有 $SiteName 的账号，请运行 .\scripts\deploy.ps1 -Relogin 切换账号后重试。"
}

Write-Host ""
Write-Host "部署成功！线上地址：https://$SiteName.netlify.app" -ForegroundColor Green
