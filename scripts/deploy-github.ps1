param(
  [string]$RepoName = "kids-driving-web-game",
  [switch]$Private
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "==> [1/4] 检查 GitHub CLI 登录状态..." -ForegroundColor Cyan
gh auth status
if ($LASTEXITCODE -ne 0) {
  Write-Host "未登录 GitHub，正在启动 gh auth login..." -ForegroundColor Yellow
  gh auth login --web --git-protocol https
  if ($LASTEXITCODE -ne 0) { throw "GitHub 登录未完成。" }
}

$ghUser = (gh api user --jq ".login").Trim()
if (-not $ghUser) { throw "无法获取 GitHub 用户名。" }
Write-Host "已登录 GitHub 账号: $ghUser" -ForegroundColor Green

Write-Host "==> [2/4] 检查本地 Git 仓库并提交最新更改..." -ForegroundColor Cyan
if (-not (Test-Path ".git")) {
  git init -b main
}
git add -A
$pending = git status --porcelain
if ($pending) {
  git commit -m "feat: randomized non-repeating alphabet cycle, strict voice lock & GitHub Pages deploy"
}

Write-Host "==> [3/4] 创建或关联 GitHub 仓库并推送代码 ($ghUser/$RepoName)..." -ForegroundColor Cyan
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
gh repo view "$ghUser/$RepoName" 2>$null | Out-Null
$repoExists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = $prevEAP

if (-not $repoExists) {
  $visFlag = if ($Private) { "--private" } else { "--public" }
  gh repo create $RepoName $visFlag --source=. --remote=origin --push
} else {
  $hasOrigin = (git remote) -contains "origin"
  if (-not $hasOrigin) {
    git remote add origin "https://github.com/$ghUser/$RepoName.git"
  }
  git push -u origin main
}

Write-Host "==> [4/4] 开启 GitHub Pages (GitHub Actions 自动构建)..." -ForegroundColor Cyan
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
gh api -X POST "repos/$ghUser/$RepoName/pages" -f build_type=workflow 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  gh api -X PUT "repos/$ghUser/$RepoName/pages" -f build_type=workflow 2>$null | Out-Null
}
$ErrorActionPreference = $prevEAP

Write-Host ""
Write-Host "代码已推送到 GitHub：https://github.com/$ghUser/$RepoName" -ForegroundColor Green
Write-Host "GitHub Actions 正在自动构建部署，1-2 分钟后访问：https://$ghUser.github.io/$RepoName/" -ForegroundColor Green
