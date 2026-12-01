<#
.SYNOPSIS
    インストール済みの ystack プラグインを最新化し、auto_update 設定を変更するワンコマンドアップデーターです。
.EXAMPLE
    irm https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/update.ps1 | iex
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\antigravity\update.ps1 -AutoUpdate on
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\antigravity\update.ps1 -Workspace C:\path\to\repo -Check
#>
param(
    [string]$Workspace = "",
    [string]$Branch = "antigravity",
    [string]$RepoUrl = "https://github.com/y-moriya/ystack.git",
    [ValidateSet("", "on", "off")][string]$AutoUpdate = "",
    [int]$IntervalMinutes = -1,
    [switch]$Check,
    [switch]$SkipValidate
)

$ErrorActionPreference = 'Stop'

$PluginItems = @(
    "plugin.json",
    "hooks.json",
    "LICENSE",
    "README.md",
    "skills",
    "agents",
    "rules",
    "assets",
    "antigravity",
    "docs",
    "automations"
)

function Resolve-AgyPath {
    $cmd = Get-Command agy -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $localBin = Join-Path $env:LOCALAPPDATA "agy\bin\agy.exe"
    if (Test-Path $localBin) { return $localBin }
    return $null
}

function Read-ManifestVersion([string]$Dir) {
    $manifestPath = Join-Path $Dir "plugin.json"
    if (-not (Test-Path $manifestPath)) { return "unknown" }
    try {
        $json = Get-Content -Path $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($json.version) { return [string]$json.version }
    } catch { }
    return "unknown"
}

function Sync-CacheRepo([string]$CacheRepo, [string]$Url, [string]$TargetBranch) {
    $cacheRoot = Split-Path -Parent $CacheRepo
    if (-not (Test-Path $cacheRoot)) {
        New-Item -ItemType Directory -Path $cacheRoot -Force | Out-Null
    }
    if (Test-Path (Join-Path $CacheRepo ".git")) {
        Write-Host "[ystack] ソースキャッシュを更新しています ($CacheRepo)..."
        git -C $CacheRepo fetch --quiet origin $TargetBranch
        if ($LASTEXITCODE -ne 0) { throw "git fetch に失敗しました。" }
        git -C $CacheRepo checkout --quiet $TargetBranch
        if ($LASTEXITCODE -ne 0) { throw "git checkout $TargetBranch に失敗しました。" }
        git -C $CacheRepo pull --ff-only --quiet origin $TargetBranch
        if ($LASTEXITCODE -ne 0) { throw "git pull に失敗しました。" }
    } else {
        Write-Host "[ystack] $Url ($TargetBranch ブランチ) をクローンしています..."
        git clone --quiet --branch $TargetBranch --single-branch $Url $CacheRepo
        if ($LASTEXITCODE -ne 0) { throw "git clone に失敗しました。" }
    }
    $sha = (git -C $CacheRepo rev-parse HEAD).Trim()
    return $sha
}

function Sync-PluginTree([string]$Src, [string]$Dest) {
    if (-not (Test-Path $Dest)) {
        New-Item -ItemType Directory -Path $Dest -Force | Out-Null
    }
    foreach ($item in $PluginItems) {
        $srcPath = Join-Path $Src $item
        $destPath = Join-Path $Dest $item
        if (Test-Path $destPath) {
            Remove-Item -Recurse -Force $destPath
        }
        if (Test-Path $srcPath) {
            Copy-Item -Path $srcPath -Destination $destPath -Recurse -Force
        }
    }
}

function Save-YstackConfigFallback([string]$TargetWorkspace, [string]$AutoVal, [int]$IntervalVal, [string]$TargetBranch, [string]$Url) {
    $configPath = if (-not [string]::IsNullOrWhiteSpace($TargetWorkspace)) {
        Join-Path (Resolve-Path $TargetWorkspace).Path ".agents\ystack-config.json"
    } else {
        Join-Path $env:USERPROFILE ".gemini\config\ystack-config.json"
    }
    $configDir = Split-Path -Parent $configPath
    if (-not (Test-Path $configDir)) {
        New-Item -ItemType Directory -Path $configDir -Force | Out-Null
    }
    $cfg = [ordered]@{
        auto_update = $false
        channel = $TargetBranch
        repo_url = $Url
        check_interval_minutes = 60
    }
    if (Test-Path $configPath) {
        try {
            $prev = Get-Content -Path $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($null -ne $prev.auto_update) { $cfg.auto_update = [bool]$prev.auto_update }
            if ($prev.channel) { $cfg.channel = [string]$prev.channel }
            if ($prev.repo_url) { $cfg.repo_url = [string]$prev.repo_url }
            if ($null -ne $prev.check_interval_minutes) { $cfg.check_interval_minutes = [int]$prev.check_interval_minutes }
        } catch { }
    }
    if ($AutoVal -eq "on") { $cfg.auto_update = $true }
    elseif ($AutoVal -eq "off") { $cfg.auto_update = $false }
    if ($IntervalVal -ge 0) { $cfg.check_interval_minutes = $IntervalVal }

    $tmp = "$configPath.tmp.$PID"
    ($cfg | ConvertTo-Json -Depth 4) + "`n" | Set-Content -Path $tmp -Encoding UTF8 -NoNewline
    Move-Item -Path $tmp -Destination $configPath -Force
    Write-Host "[ystack] 設定を更新しました: $configPath (auto_update=$($cfg.auto_update))"
}

$destDir = if (-not [string]::IsNullOrWhiteSpace($Workspace)) {
    $wsRoot = (Resolve-Path $Workspace).Path
    Join-Path $wsRoot ".agents\plugins\ystack"
} else {
    Join-Path $env:USERPROFILE ".gemini\config\plugins\ystack"
}

$agyExe = Resolve-AgyPath
$cacheRepo = Join-Path $env:USERPROFILE ".gemini\cache\ystack-src"

if (-not (Test-Path $destDir)) {
    if ($Check) {
        Write-Host "[ystack] インストール先が見つかりません: $destDir"
        exit 1
    }
    Write-Host "[ystack] 未導入のため新規インストールを実行します: $destDir"
    if ([string]::IsNullOrWhiteSpace($Workspace) -and $agyExe -and $RepoUrl -eq "https://github.com/y-moriya/ystack.git" -and $Branch -eq "antigravity") {
        & $agyExe plugin install https://github.com/y-moriya/ystack
        if ($LASTEXITCODE -ne 0) { throw "agy plugin install に失敗しました。" }
    } else {
        $sha = Sync-CacheRepo -CacheRepo $cacheRepo -Url $RepoUrl -TargetBranch $Branch
        Sync-PluginTree -Src $cacheRepo -Dest $destDir
        Set-Content -Path (Join-Path $destDir ".ystack-commit") -Value "$sha`n" -Encoding UTF8 -NoNewline
    }
} else {
    $fromVer = Read-ManifestVersion -Dir $destDir
    if (Test-Path (Join-Path $destDir ".git")) {
        $dirty = (git -C $destDir status --porcelain)
        if ($dirty) {
            throw "インストール先に未コミットの変更があるため更新を中断しました: $destDir"
        }
        $fromSha = (git -C $destDir rev-parse HEAD).Trim()
        git -C $destDir fetch --quiet origin $Branch
        if ($LASTEXITCODE -ne 0) { throw "git fetch に失敗しました。" }
        $remoteSha = (git -C $destDir rev-parse "origin/$Branch").Trim()
        if ($fromSha -eq $remoteSha) {
            Write-Host "[ystack] すでに最新です (git): $fromVer ($($fromSha.Substring(0,7)))"
        } elseif ($Check) {
            Write-Host "[ystack] 更新が利用可能です (git): $($fromSha.Substring(0,7)) -> $($remoteSha.Substring(0,7))"
        } else {
            git -C $destDir pull --ff-only --quiet origin $Branch
            if ($LASTEXITCODE -ne 0) { throw "git pull --ff-only に失敗しました。" }
            $toVer = Read-ManifestVersion -Dir $destDir
            $toSha = (git -C $destDir rev-parse HEAD).Trim()
            Write-Host "[ystack] 更新しました (git): $fromVer ($($fromSha.Substring(0,7))) -> $toVer ($($toSha.Substring(0,7)))"
        }
    } else {
        $remoteSha = Sync-CacheRepo -CacheRepo $cacheRepo -Url $RepoUrl -TargetBranch $Branch
        $markerPath = Join-Path $destDir ".ystack-commit"
        $fromSha = if (Test-Path $markerPath) { (Get-Content -Path $markerPath -Raw).Trim() } else { "" }
        if ($fromSha -eq $remoteSha -and -not [string]::IsNullOrEmpty($fromSha)) {
            Write-Host "[ystack] すでに最新です (copy): $fromVer ($($remoteSha.Substring(0,7)))"
        } elseif ($Check) {
            $toVer = Read-ManifestVersion -Dir $cacheRepo
            $fromShort = if ($fromSha) { $fromSha.Substring(0, [Math]::Min(7, $fromSha.Length)) } else { "legacy" }
            Write-Host "[ystack] 更新が利用可能です (copy): $fromVer ($fromShort) -> $toVer ($($remoteSha.Substring(0,7)))"
        } else {
            Sync-PluginTree -Src $cacheRepo -Dest $destDir
            Set-Content -Path $markerPath -Value "$remoteSha`n" -Encoding UTF8 -NoNewline
            $toVer = Read-ManifestVersion -Dir $destDir
            $fromShort = if ($fromSha) { $fromSha.Substring(0, [Math]::Min(7, $fromSha.Length)) } else { "legacy" }
            Write-Host "[ystack] 更新しました (copy): $fromVer ($fromShort) -> $toVer ($($remoteSha.Substring(0,7)))"
        }
    }
}

if (-not $SkipValidate -and -not $Check -and $agyExe -and (Test-Path $destDir)) {
    Write-Host "[ystack] agy plugin validate --strict を実行しています..."
    & $agyExe plugin validate $destDir --strict
    if ($LASTEXITCODE -ne 0) {
        throw "更新後のプラグイン検証（agy plugin validate --strict）に失敗しました。"
    }
}

$updateScript = Join-Path $destDir "antigravity\scripts\update.mjs"
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not [string]::IsNullOrWhiteSpace($AutoUpdate) -or $IntervalMinutes -ge 0) {
    if ($nodeCmd -and (Test-Path $updateScript)) {
        $cfgArgs = @($updateScript, "config", "--target", $destDir)
        if (-not [string]::IsNullOrWhiteSpace($AutoUpdate)) { $cfgArgs += @("--auto-update", $AutoUpdate) }
        if ($IntervalMinutes -ge 0) { $cfgArgs += @("--interval", [string]$IntervalMinutes) }
        if (-not [string]::IsNullOrWhiteSpace($Workspace)) { $cfgArgs += @("--workspace", (Resolve-Path $Workspace).Path) }
        & $nodeCmd.Source @cfgArgs
        if ($LASTEXITCODE -ne 0) { throw "設定の更新に失敗しました。" }
    } else {
        Save-YstackConfigFallback -TargetWorkspace $Workspace -AutoVal $AutoUpdate -IntervalVal $IntervalMinutes -TargetBranch $Branch -Url $RepoUrl
    }
} elseif (-not $Check -and $nodeCmd -and (Test-Path $updateScript)) {
    $showArgs = @($updateScript, "config", "--show", "--target", $destDir)
    if (-not [string]::IsNullOrWhiteSpace($Workspace)) { $showArgs += @("--workspace", (Resolve-Path $Workspace).Path) }
    & $nodeCmd.Source @showArgs
}
