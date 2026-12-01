<#
.SYNOPSIS
    One-command installer for ystack (Japanese, Antigravity-optimized fork of pstack).
.DESCRIPTION
    Validates and installs from the local checkout when run inside the repo,
    or clones the antigravity branch from GitHub when run standalone.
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
        Write-Host "[ystack] Updating existing cache ($cacheRepo)..."
        git -C $cacheRepo fetch origin $Branch
        if ($LASTEXITCODE -ne 0) { throw "git fetch failed." }
        git -C $cacheRepo checkout $Branch
        if ($LASTEXITCODE -ne 0) { throw "git checkout $Branch failed." }
        git -C $cacheRepo pull --ff-only origin $Branch
        if ($LASTEXITCODE -ne 0) { throw "git pull failed." }
    } else {
        Write-Host "[ystack] Cloning $RepoUrl ($Branch branch)..."
        git clone --branch $Branch --single-branch $RepoUrl $cacheRepo
        if ($LASTEXITCODE -ne 0) { throw "git clone failed. Check network or GitHub auth." }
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
            [System.IO.File]::WriteAllText((Join-Path $Dest ".ystack-commit"), "$($sha.Trim())`n", [System.Text.UTF8Encoding]::new($false))
        }
    }
}

$sourceDir = Resolve-SourceDir
$agyExe = Resolve-AgyPath

Write-Host "[ystack] Source directory: $sourceDir"

if (-not $SkipValidate -and $agyExe) {
    Write-Host "[ystack] Running agy plugin validate --strict..."
    & $agyExe plugin validate $sourceDir --strict
    if ($LASTEXITCODE -ne 0) {
        throw "Plugin validation (agy plugin validate --strict) failed."
    }
}

if (-not [string]::IsNullOrWhiteSpace($Workspace)) {
    $wsRoot = (Resolve-Path $Workspace).Path
    $destDir = Join-Path $wsRoot ".agents\plugins\ystack"
    Write-Host "[ystack] Installing to workspace: $destDir"
    Copy-PluginClean -Src $sourceDir -Dest $destDir
    if (-not $SkipValidate -and $agyExe) {
        & $agyExe plugin validate $destDir --strict
        if ($LASTEXITCODE -ne 0) { throw "Post-install validation failed." }
    }
    Write-Host "[ystack] Workspace install complete."
} elseif ($agyExe) {
    Write-Host "[ystack] Installing globally to Antigravity..."
    $existing = & $agyExe plugin list 2>&1
    if (($existing -join "`n") -match '(?m)^-\s+ystack\b') {
        Write-Host "[ystack] Updating existing ystack plugin..."
        & $agyExe plugin uninstall ystack | Out-Null
    }

    # Stage clean files so tools/review-site/node_modules is excluded
    $stageDir = Join-Path $env:TEMP ("ystack-stage-" + [Guid]::NewGuid().ToString("N"))
    try {
        Copy-PluginClean -Src $sourceDir -Dest $stageDir
        & $agyExe plugin install $stageDir
        if ($LASTEXITCODE -ne 0) { throw "agy plugin install failed." }
    } finally {
        if (Test-Path $stageDir) {
            Remove-Item -Recurse -Force $stageDir
        }
    }

    if ($DisablePstack) {
        Write-Host "[ystack] Disabling upstream pstack plugin..."
        & $agyExe plugin disable pstack
    }

    Write-Host ""
    Write-Host "=== Installed plugins ==="
    & $agyExe plugin list
} else {
    $globalDest = Join-Path $env:USERPROFILE ".gemini\config\plugins\ystack"
    Write-Warning "agy CLI not found; copying directly to $globalDest."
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
Write-Host "[ystack] Install complete (coexists with pstack). Start with /yu-mode in Antigravity chat."
