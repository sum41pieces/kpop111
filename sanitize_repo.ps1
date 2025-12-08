# sanitize_repo.ps1
# 脱敏脚本：替换敏感信息为占位符

param(
    [string]$TargetDir = "repo-clean"
)

Write-Host "=== 开始脱敏处理 ===" -ForegroundColor Green

# 需要替换的占位符映射
$replacements = @{
    "otpXv609K7ExhvJ3QkrMrnpYPmu0" = "REPLACE_ME_OPENID"
    "wx963fcfce6b906274" = "REPLACE_ME_APPID"
    "cloud1-6gvr2dwv8adcc4b4" = "REPLACE_ME_ENV"
}

# 需要检查的文件类型
$filePatterns = @("*.js", "*.json", "*.md", "*.txt")

# 需要排除的目录
$excludeDirs = @("node_modules", ".git", "repo-clean", "release")

Write-Host "替换占位符..." -ForegroundColor Yellow

# 遍历所有文件
Get-ChildItem -Path . -Recurse -Include $filePatterns | Where-Object {
    $exclude = $false
    foreach ($excludeDir in $excludeDirs) {
        if ($_.FullName -like "*\$excludeDir\*") {
            $exclude = $true
            break
        }
    }
    return -not $exclude
} | ForEach-Object {
    $file = $_.FullName
    $content = Get-Content -Path $file -Raw -ErrorAction SilentlyContinue
    if ($content) {
        $modified = $false
        foreach ($key in $replacements.Keys) {
            if ($content -match [regex]::Escape($key)) {
                $content = $content -replace [regex]::Escape($key), $replacements[$key]
                $modified = $true
            }
        }
        if ($modified) {
            Set-Content -Path $file -Value $content -NoNewline
            Write-Host "已处理: $file" -ForegroundColor Cyan
        }
    }
}

Write-Host "=== 脱敏完成 ===" -ForegroundColor Green

