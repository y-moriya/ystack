<#
.SYNOPSIS
    Sync upstream cursor/plugins (pstack/) into the local 'upstream' branch (--ff-only) and summarize diffs.
.DESCRIPTION
    Automates Section 2 of docs/UPSTREAM_SYNC.md (clean check, full-history fetch, subtree split, ff-only merge, diff summary).
    Does not merge into ja/antigravity or push to origin.
#>
$ErrorActionPreference = 'Stop'

function Invoke-GitChecked([string[]]$GitArgs, [switch]$CaptureOutput) {
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($CaptureOutput) {
            $out = & git @GitArgs
            $code = $LASTEXITCODE
            if ($code -ne 0) {
                throw "git $($GitArgs -join ' ') failed (exit $code)."
            }
            return ($out | Out-String).Trim()
        }
        & git @GitArgs
        $code = $LASTEXITCODE
        if ($code -ne 0) {
            throw "git $($GitArgs -join ' ') failed (exit $code)."
        }
    } finally {
        $ErrorActionPreference = $prevPref
    }
}

$repoRoot = (& git rev-parse --show-toplevel 2>$null | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($repoRoot)) {
    throw "Run this script inside the ystack Git repository."
}

Push-Location $repoRoot
$originalBranch = $null
$originalHead = $null

try {
    $statusPorcelain = Invoke-GitChecked -GitArgs @('status', '--porcelain') -CaptureOutput
    if (-not [string]::IsNullOrWhiteSpace($statusPorcelain)) {
        Write-Host "Working tree changes:" -ForegroundColor Red
        & git status --short
        throw "Working tree is not clean. Commit or stash changes before syncing."
    }

    $isShallow = Invoke-GitChecked -GitArgs @('rev-parse', '--is-shallow-repository') -CaptureOutput
    if ($isShallow -eq 'true') {
        throw "Shallow repository detected. A full history clone is required so git subtree split preserves shared commits."
    }

    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & git remote get-url upstream-src *> $null
        $remoteExit = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevPref
    }
    if ($remoteExit -ne 0) {
        throw "Remote 'upstream-src' is not configured. Run: git remote add upstream-src https://github.com/cursor/plugins.git ; git remote set-url --push upstream-src DISABLED"
    }

    & git show-ref --verify --quiet refs/heads/upstream
    if ($LASTEXITCODE -ne 0) {
        throw "Local 'upstream' branch not found. Run: git checkout -b upstream origin/upstream"
    }

    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $branchOut = (& git symbolic-ref --short -q HEAD 2>$null | Out-String).Trim()
        $branchExit = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevPref
    }
    if ($branchExit -eq 0 -and -not [string]::IsNullOrWhiteSpace($branchOut)) {
        $originalBranch = $branchOut
    }
    $originalHead = Invoke-GitChecked -GitArgs @('rev-parse', 'HEAD') -CaptureOutput

    $oldUpstream = Invoke-GitChecked -GitArgs @('rev-parse', 'upstream') -CaptureOutput
    Write-Output "OLD_UPSTREAM=$oldUpstream"

    Write-Output "Fetching upstream-src main (full history; shallow fetch is never used)..."
    Invoke-GitChecked -GitArgs @('fetch', 'upstream-src', 'main')

    Write-Output "Running git subtree split --prefix=pstack upstream-src/main..."
    $splitSha = Invoke-GitChecked -GitArgs @('subtree', 'split', '--prefix=pstack', 'upstream-src/main') -CaptureOutput
    if ($splitSha -notmatch '^[0-9a-f]{40}$') {
        throw "Unexpected subtree split SHA: '$splitSha'"
    }
    Write-Output "SPLIT_SHA=$splitSha"

    Write-Output "Fast-forwarding local 'upstream' branch (--ff-only)..."
    Invoke-GitChecked -GitArgs @('checkout', 'upstream')
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & git merge --ff-only $splitSha
        $mergeExit = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevPref
    }
    if ($mergeExit -ne 0) {
        throw "Cannot fast-forward 'upstream' ($oldUpstream) to $splitSha. Do not merge or rebase automatically; inspect common history per docs/UPSTREAM_SYNC.md."
    }

    $newUpstream = Invoke-GitChecked -GitArgs @('rev-parse', 'upstream') -CaptureOutput
    Write-Output "NEW_UPSTREAM=$newUpstream"

    Write-Output ""
    Write-Output "=== Upstream diff summary ($oldUpstream..$newUpstream) ==="
    if ($oldUpstream -eq $newUpstream) {
        Write-Output "No upstream changes."
        Write-Output "Added skills:   (none)"
        Write-Output "Modified skills:(none)"
        Write-Output "Deleted skills: (none)"
    } else {
        $added = @(& git diff --name-only --diff-filter=A "$oldUpstream..upstream" -- 'skills/*/SKILL.md')
        $modified = @(& git diff --name-only --diff-filter=M "$oldUpstream..upstream" -- 'skills/*/SKILL.md')
        $deleted = @(& git diff --name-only --diff-filter=D "$oldUpstream..upstream" -- 'skills/*/SKILL.md')

        Write-Output "Added skills:"
        if ($added.Count -gt 0) { $added | ForEach-Object { Write-Output "  - $_" } } else { Write-Output "  (none)" }
        Write-Output "Modified skills:"
        if ($modified.Count -gt 0) { $modified | ForEach-Object { Write-Output "  - $_" } } else { Write-Output "  (none)" }
        Write-Output "Deleted skills:"
        if ($deleted.Count -gt 0) { $deleted | ForEach-Object { Write-Output "  - $_" } } else { Write-Output "  (none)" }

        Write-Output ""
        Write-Output "git diff --stat:"
        Invoke-GitChecked -GitArgs @('diff', '--stat', "$oldUpstream..upstream")
    }

    Write-Output ""
    Write-Output "=== Next steps (docs/UPSTREAM_SYNC.md Section 3) ==="
    Write-Output "1. Merge 'upstream' into 'ja' and resolve conflicts (plugin.json, .cursor-plugin/plugin.json, README.md, etc.)."
    Write-Output "2. Update ja version to <upstream-version>-ja.1 and translate added/changed skills per docs/GLOSSARY.md (preserve unchanged paragraphs)."
    Write-Output "3. Merge 'ja' into 'antigravity', apply Antigravity optimizations per docs/ANTIGRAVITY.md, and set version to <upstream-version>-ag.1."
    Write-Output "4. Push all 3 branches to origin: git push origin upstream ja antigravity (NEVER push to upstream-src)."
} finally {
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $currentBranch = (& git symbolic-ref --short -q HEAD 2>$null | Out-String).Trim()
        if ($originalBranch -and $currentBranch -ne $originalBranch) {
            & git checkout -q $originalBranch 2>$null
        } elseif (-not $originalBranch -and $originalHead) {
            & git checkout -q $originalHead 2>$null
        }
    } finally {
        $ErrorActionPreference = $prevPref
    }
    Pop-Location
}
