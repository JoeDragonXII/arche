param(
    [string]$Prompt,
    [switch]$Print
)

$worktree = (Get-Location).Path
$commonGit = (& git -C $worktree rev-parse --path-format=absolute --git-common-dir 2>$null | Select-Object -First 1)
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($commonGit)) {
    throw "无法从当前工作树解析 Git 公共目录：$worktree"
}

$repoRoot = Split-Path -Parent $commonGit.Trim()
$agyArgs = @('--no-server', '--add-dir', $repoRoot)

if ($Print) {
    if ([string]::IsNullOrWhiteSpace($Prompt)) {
        throw '-Print 需要同时提供 -Prompt'
    }
    $agyArgs += @('--output-format', 'json', '--print-timeout', '360s', "--print=$Prompt")
} else {
    $agyArgs += '--prompt-interactive'
    if (-not [string]::IsNullOrWhiteSpace($Prompt)) {
        $agyArgs += "--prompt=$Prompt"
    }
}

Write-Host "工作树：$worktree"
Write-Host "Git 公共目录授权仅用于本次 AGY 会话：$repoRoot"
& agy @agyArgs
exit $LASTEXITCODE
