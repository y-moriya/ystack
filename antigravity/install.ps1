<#
.SYNOPSIS
    ystack (pstack 日本語・Antigravity 最適化版) を Antigravity へコマンド一発で導入するインストーラーです。
.DESCRIPTION
    ローカルクローン内から実行した場合はそのディレクトリをそのまま検証・インストールします。
    スタンドアロン実行した場合は GitHub から antigravity ブランチを取得して導入します。
.EXAMPLE
    irm https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/install.ps1 | iex
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\antigravity\install.ps1
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\antigravity\install.ps1 -Workspace C:\path\to\repo
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\antigravity\install.ps1 -DisablePstack
#>
param(
    [string]$Workspace = "",
    [string]$Branch = "antigravity",
    [string]$RepoUrl = "https://github.com/y-moriya/ystack.git",
    [switch]$DisablePstack,
    [switch]$AutoUpdate,
    [switch]$SkipValidate
)

$ErrorActionPreference = 'Stop'

function Resolve-AgyPath {
    $cmd = Get-Command agy -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $localBin = Join-Path $env:LOCALAPPDATA "agy\bin\agy.exe"
    if (Test-Path $localBin) { return $localBin }
    return $null
}

function Resolve-SourceDir {
    if ($PSScriptRoot) {
        $parent = Split-Path -Parent $PSScriptRoot
        if ((Test-Path (Join-Path $parent "plugin.json")) -and (Test-Path (Join-Path $parent "skills\yu-mode\SKILL.md"))) {
            return $parent
        }
    }

    $cacheRoot = Join-Path $env:USERPROFILE ".gemini\cache"
    $cacheRepo = Join-Path $cacheRoot "ystack-src"
    if (-not (Test-Path $cacheRoot)) {
        New-Item -ItemType Directory -Path $cacheRoot -Force | Out-Null
    }

    if (Test-Path (Join-Path $cacheRepo ".git")) {
        Write-Host "[ystack] 既存キャッシュを更新しています ($cacheRepo)..."
        git -C $cacheRepo fetch origin $Branch
        if ($LASTEXITCODE -ne 0) { throw "git fetch に失敗しました。" }
        git -C $cacheRepo checkout $Branch
        if ($LASTEXITCODE -ne 0) { throw "git checkout $Branch に失敗しました。" }
        git -C $cacheRepo pull --ff-only origin $Branch
        if ($LASTEXITCODE -ne 0) { throw "git pull に失敗しました。" }
    } else {
        Write-Host "[ystack] $RepoUrl ($Branch ブランチ) をクローンしています..."
        git clone --branch $Branch --single-branch $RepoUrl $cacheRepo
        if ($LASTEXITCODE -ne 0) { throw "git clone に失敗しました。プライベートリポジトリの場合は GitHub 認証を確認してください。" }
    }
    return $cacheRepo
}

function Copy-PluginClean([string]$Src, [string]$Dest) {
    if (Test-Path $Dest) {
        Remove-Item -Recurse -Force $Dest
    }
    New-Item -ItemType Directory -Path $Dest -Force | Out-Null

    $itemsToCopy = @("plugin.json", "hooks.json", "LICENSE", "README.md", "skills", "agents", "rules", "assets", "antigravity", "docs", "automations")
    foreach ($item in $itemsToCopy) {
        $srcPath = Join-Path $Src $item
        if (Test-Path $srcPath) {
            Copy-Item -Path $srcPath -Destination (Join-Path $Dest $item) -Recurse -Force
        }
    }
    if (Test-Path (Join-Path $Src ".git")) {
        $sha = (git -C $Src rev-parse HEAD 2>$null)
        if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($sha)) {
            Set-Content -Path (Join-Path $Dest ".ystack-commit") -Value "$($sha.Trim())`n" -Encoding UTF8 -NoNewline
        }
    }
}

$sourceDir = Resolve-SourceDir
$agyExe = Resolve-AgyPath

Write-Host "[ystack] ソースディレクトリ: $sourceDir"

if (-not $SkipValidate -and $agyExe) {
    Write-Host "[ystack] agy plugin validate --strict を実行しています..."
    & $agyExe plugin validate $sourceDir --strict
    if ($LASTEXITCODE -ne 0) {
        throw "プラグイン検証（agy plugin validate --strict）に失敗しました。"
    }
}

if (-not [string]::IsNullOrWhiteSpace($Workspace)) {
    $wsRoot = (Resolve-Path $Workspace).Path
    $destDir = Join-Path $wsRoot ".agents\plugins\ystack"
    Write-Host "[ystack] ワークスペースローカルへ配置しています: $destDir"
    Copy-PluginClean -Src $sourceDir -Dest $destDir
    if (-not $SkipValidate -and $agyExe) {
        & $agyExe plugin validate $destDir --strict
        if ($LASTEXITCODE -ne 0) { throw "配置後の検証に失敗しました。" }
    }
    Write-Host "[ystack] ワークスペースへの導入が完了しました。"
} elseif ($agyExe) {
    Write-Host "[ystack] Antigravity へグローバルインストールしています..."
    $existing = & $agyExe plugin list 2>&1
    if (($existing -join "`n") -match '(?m)^-\s+ystack\b') {
        Write-Host "[ystack] 既存の ystack プラグインを更新します..."
        & $agyExe plugin uninstall ystack | Out-Null
    }

    # クリーンなステージングディレクトリ経由でインストールし、tools/review-site/node_modules 等を含めない
    $stageDir = Join-Path $env:TEMP ("ystack-stage-" + [Guid]::NewGuid().ToString("N"))
    try {
        Copy-PluginClean -Src $sourceDir -Dest $stageDir
        & $agyExe plugin install $stageDir
        if ($LASTEXITCODE -ne 0) { throw "agy plugin install に失敗しました。" }
    } finally {
        if (Test-Path $stageDir) {
            Remove-Item -Recurse -Force $stageDir
        }
    }

    if ($DisablePstack) {
        Write-Host "[ystack] 本家 pstack プラグインを無効化しています..."
        & $agyExe plugin disable pstack
    }

    Write-Host ""
    Write-Host "=== インストール済みプラグイン一覧 ==="
    & $agyExe plugin list
} else {
    $globalDest = Join-Path $env:USERPROFILE ".gemini\config\plugins\ystack"
    Write-Warning "agy CLI が見つからないため、直接 $globalDest へ配置します。"
    Copy-PluginClean -Src $sourceDir -Dest $globalDest
}

if ($AutoUpdate) {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    $installedRoot = if (-not [string]::IsNullOrWhiteSpace($Workspace)) {
        Join-Path (Resolve-Path $Workspace).Path ".agents\plugins\ystack"
    } else {
        Join-Path $env:USERPROFILE ".gemini\config\plugins\ystack"
    }
    $updateScript = Join-Path $installedRoot "antigravity\scripts\update.mjs"
    if ($nodeCmd -and (Test-Path $updateScript)) {
        $cfgArgs = @($updateScript, "config", "--auto-update", "on", "--target", $installedRoot)
        if (-not [string]::IsNullOrWhiteSpace($Workspace)) {
            $cfgArgs += @("--workspace", (Resolve-Path $Workspace).Path)
        }
        & $nodeCmd.Source @cfgArgs
    }
}

Write-Host ""
Write-Host "[ystack] 導入が完了しました。既存の pstack プラグインとも並存できます。Antigravity のチャットで /yu-mode を入力して開始してください。"
