<#
.SYNOPSIS
    One-command updater and auto_update configurator for installed ystack plugins.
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
        Write-Host "[ystack] Updating source cache ($CacheRepo)..."
        git -C $CacheRepo fetch --quiet origin $TargetBranch
        if ($LASTEXITCODE -ne 0) { throw "git fetch failed." }
        git -C $CacheRepo checkout --quiet $TargetBranch
        if ($LASTEXITCODE -ne 0) { throw "git checkout $TargetBranch failed." }
        git -C $CacheRepo pull --ff-only --quiet origin $TargetBranch
        if ($LASTEXITCODE -ne 0) { throw "git pull failed." }
    } else {
        Write-Host "[ystack] Cloning $Url ($TargetBranch branch)..."
        git clone --quiet --branch $TargetBranch --single-branch $Url $CacheRepo
        if ($LASTEXITCODE -ne 0) { throw "git clone failed." }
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
    $jsonText = ($cfg | ConvertTo-Json -Depth 4) + "`n"
    [System.IO.File]::WriteAllText($tmp, $jsonText, [System.Text.UTF8Encoding]::new($false))
    Move-Item -Path $tmp -Destination $configPath -Force
    Write-Host "[ystack] Updated config: $configPath (auto_update=$($cfg.auto_update))"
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
        Write-Host "[ystack] Install target not found: $destDir"
        exit 1
    }
    Write-Host "[ystack] Installing ystack to: $destDir"
    if ([string]::IsNullOrWhiteSpace($Workspace) -and $agyExe -and $RepoUrl -eq "https://github.com/y-moriya/ystack.git" -and $Branch -eq "antigravity") {
        & $agyExe plugin install https://github.com/y-moriya/ystack
        if ($LASTEXITCODE -ne 0) { throw "agy plugin install failed." }
    } else {
        $sha = Sync-CacheRepo -CacheRepo $cacheRepo -Url $RepoUrl -TargetBranch $Branch
        Sync-PluginTree -Src $cacheRepo -Dest $destDir
        [System.IO.File]::WriteAllText((Join-Path $destDir ".ystack-commit"), "$sha`n", [System.Text.UTF8Encoding]::new($false))
    }
} else {
    $fromVer = Read-ManifestVersion -Dir $destDir
    if (Test-Path (Join-Path $destDir ".git")) {
        $dirty = (git -C $destDir status --porcelain)
        if ($dirty) {
            throw "Aborted update because install directory has uncommitted changes: $destDir"
        }
        $fromSha = (git -C $destDir rev-parse HEAD).Trim()
        git -C $destDir fetch --quiet origin $Branch
        if ($LASTEXITCODE -ne 0) { throw "git fetch failed." }
        $remoteSha = (git -C $destDir rev-parse "origin/$Branch").Trim()
        if ($fromSha -eq $remoteSha) {
            Write-Host "[ystack] Already up-to-date (git): $fromVer ($($fromSha.Substring(0,7)))"
        } elseif ($Check) {
            Write-Host "[ystack] Update available (git): $($fromSha.Substring(0,7)) -> $($remoteSha.Substring(0,7))"
        } else {
            git -C $destDir pull --ff-only --quiet origin $Branch
            if ($LASTEXITCODE -ne 0) { throw "git pull --ff-only failed." }
            $toVer = Read-ManifestVersion -Dir $destDir
            $toSha = (git -C $destDir rev-parse HEAD).Trim()
            Write-Host "[ystack] Updated (git): $fromVer ($($fromSha.Substring(0,7))) -> $toVer ($($toSha.Substring(0,7)))"
        }
    } else {
        $remoteSha = Sync-CacheRepo -CacheRepo $cacheRepo -Url $RepoUrl -TargetBranch $Branch
        $markerPath = Join-Path $destDir ".ystack-commit"
        $fromSha = if (Test-Path $markerPath) { (Get-Content -Path $markerPath -Raw).Trim() } else { "" }
        if ($fromSha -eq $remoteSha -and -not [string]::IsNullOrEmpty($fromSha)) {
            Write-Host "[ystack] Already up-to-date (copy): $fromVer ($($remoteSha.Substring(0,7)))"
        } elseif ($Check) {
            $toVer = Read-ManifestVersion -Dir $cacheRepo
            $fromShort = if ($fromSha) { $fromSha.Substring(0, [Math]::Min(7, $fromSha.Length)) } else { "legacy" }
            Write-Host "[ystack] Update available (copy): $fromVer ($fromShort) -> $toVer ($($remoteSha.Substring(0,7)))"
        } else {
            Sync-PluginTree -Src $cacheRepo -Dest $destDir
            [System.IO.File]::WriteAllText($markerPath, "$remoteSha`n", [System.Text.UTF8Encoding]::new($false))
            $toVer = Read-ManifestVersion -Dir $destDir
            $fromShort = if ($fromSha) { $fromSha.Substring(0, [Math]::Min(7, $fromSha.Length)) } else { "legacy" }
            Write-Host "[ystack] Updated (copy): $fromVer ($fromShort) -> $toVer ($($remoteSha.Substring(0,7)))"
        }
    }
}

if (-not $SkipValidate -and -not $Check -and $agyExe -and (Test-Path $destDir)) {
    Write-Host "[ystack] Running agy plugin validate --strict..."
    & $agyExe plugin validate $destDir --strict
    if ($LASTEXITCODE -ne 0) {
        throw "Plugin validation (agy plugin validate --strict) failed after update."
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
        if ($LASTEXITCODE -ne 0) { throw "Failed to update ystack config." }
    } else {
        Save-YstackConfigFallback -TargetWorkspace $Workspace -AutoVal $AutoUpdate -IntervalVal $IntervalMinutes -TargetBranch $Branch -Url $RepoUrl
    }
} elseif (-not $Check -and $nodeCmd -and (Test-Path $updateScript)) {
    $showArgs = @($updateScript, "config", "--show", "--target", $destDir)
    if (-not [string]::IsNullOrWhiteSpace($Workspace)) { $showArgs += @("--workspace", (Resolve-Path $Workspace).Path) }
    & $nodeCmd.Source @showArgs
}
