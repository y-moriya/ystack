#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const DEFAULT_CONFIG = Object.freeze({
  auto_update: false,
  channel: "antigravity",
  repo_url: "https://github.com/y-moriya/ystack.git",
  check_interval_minutes: 60,
});

export const PLUGIN_ITEMS = Object.freeze([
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
  "automations",
]);

const YU_MODE_PATTERN = /(?:^|[^a-z0-9_/-])\/?(?:ystack:)?yu-mode(?=$|[^a-z0-9_/-])/iu;

export function parseConfig(raw, base = DEFAULT_CONFIG) {
  const src = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const autoUpdate = typeof src.auto_update === "boolean" ? src.auto_update : base.auto_update;
  const channel =
    typeof src.channel === "string" && src.channel.trim().length > 0
      ? src.channel.trim()
      : base.channel;
  const repoUrl =
    typeof src.repo_url === "string" && src.repo_url.trim().length > 0
      ? src.repo_url.trim()
      : base.repo_url;
  const interval =
    typeof src.check_interval_minutes === "number" &&
    Number.isFinite(src.check_interval_minutes) &&
    src.check_interval_minutes >= 0
      ? src.check_interval_minutes
      : base.check_interval_minutes;

  return {
    auto_update: autoUpdate,
    channel,
    repo_url: repoUrl,
    check_interval_minutes: interval,
  };
}

export function isYuModePrompt(text) {
  if (typeof text !== "string" || text.trim().length === 0) {
    return false;
  }
  return YU_MODE_PATTERN.test(text);
}

export function shouldRunHookCheck({ payload, config, state, nowMs = Date.now() }) {
  if (typeof payload?.invocationNum === "number" && payload.invocationNum > 1) {
    return { run: false, reason: "subsequent-invocation" };
  }
  if (!isYuModePrompt(payload?.lastUserInput)) {
    return { run: false, reason: "not-yu-mode" };
  }
  if (!config?.auto_update) {
    return { run: false, reason: "auto-update-disabled" };
  }
  const intervalMin = config.check_interval_minutes ?? DEFAULT_CONFIG.check_interval_minutes;
  if (intervalMin > 0 && typeof state?.lastCheckedAt === "string" && state.lastCheckedAt.length > 0) {
    const lastMs = Date.parse(state.lastCheckedAt);
    if (Number.isFinite(lastMs) && nowMs - lastMs < intervalMin * 60_000) {
      return { run: false, reason: "cooldown" };
    }
  }
  return { run: true, reason: "due" };
}

export function isSafeAutoUpdateTarget(pluginRoot, env = process.env) {
  if (env?.YSTACK_ALLOW_ANY_TARGET === "1") {
    return true;
  }
  if (typeof pluginRoot !== "string" || pluginRoot.trim().length === 0) {
    return false;
  }
  const normalized = resolve(pluginRoot).replaceAll("\\", "/").toLowerCase();
  return (
    normalized.includes("/.gemini/config/plugins/") ||
    normalized.includes("/.agents/plugins/") ||
    normalized.includes("/.agent/plugins/")
  );
}

export function formatHookOutput(result) {
  if (result?.status !== "updated") {
    return {};
  }
  const fromVersion = result.fromVersion ?? "unknown";
  const toVersion = result.toVersion ?? "unknown";
  const fromShort = result.fromCommit ? result.fromCommit.slice(0, 7) : "none";
  const toShort = result.toCommit ? result.toCommit.slice(0, 7) : "unknown";

  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: `[ystack] auto-updated plugin (${fromVersion} -> ${toVersion}, ${fromShort} -> ${toShort}). Updated skill files on disk are now active for reads and subsequent turns.`,
          metadata: {
            user_markdown: `**[ystack]** プラグインを自動アップデートしました（\`${fromVersion}\` → \`${toVersion}\` / \`${toShort}\`）。この後に読み込むスキル・プレイブックおよび次ターンから最新版が反映されます。`,
          },
        },
      },
    ],
  };
}

export function resolveHomeDir(env = process.env) {
  return env.YSTACK_HOME || env.HOME || env.USERPROFILE || homedir();
}

export function resolvePaths({ env = process.env, workspaceDir = null, pluginRoot = null } = {}) {
  const home = resolveHomeDir(env);
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const defaultRoot = resolve(scriptDir, "..", "..");
  return {
    home,
    globalConfigPath: join(home, ".gemini", "config", "ystack-config.json"),
    workspaceConfigPath:
      typeof workspaceDir === "string" && workspaceDir.trim().length > 0
        ? join(resolve(workspaceDir), ".agents", "ystack-config.json")
        : null,
    statePath: join(home, ".gemini", "cache", "ystack-update-state.json"),
    cacheRepoDir: join(home, ".gemini", "cache", "ystack-src"),
    pluginRoot: pluginRoot ? resolve(pluginRoot) : resolve(env.PLUGIN_ROOT || defaultRoot),
  };
}

export function readJsonSafe(filePath) {
  if (!filePath || !existsSync(filePath)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

export function writeTextAtomic(filePath, content) {
  const dir = dirname(filePath);
  mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Math.random().toString(16).slice(2, 8)}`;
  writeFileSync(tmpPath, content, "utf8");
  renameSync(tmpPath, filePath);
}

export function writeJsonAtomic(filePath, data) {
  writeTextAtomic(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

export function loadMergedConfig({ globalConfigPath, workspaceConfigPath = null }) {
  const globalRaw = readJsonSafe(globalConfigPath);
  let config = parseConfig(globalRaw, DEFAULT_CONFIG);
  if (workspaceConfigPath) {
    const wsRaw = readJsonSafe(workspaceConfigPath);
    if (wsRaw !== null) {
      config = parseConfig(wsRaw, config);
    }
  }
  return config;
}

export function loadState(statePath) {
  const raw = readJsonSafe(statePath);
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  return raw;
}

export function readPluginVersion(pluginRoot) {
  const manifest = readJsonSafe(join(pluginRoot, "plugin.json"));
  return typeof manifest?.version === "string" ? manifest.version : null;
}

export function detectInstallMode(pluginRoot) {
  return existsSync(join(pluginRoot, ".git")) ? "git" : "copy";
}

export function runGit(args, { cwd, timeoutMs = 15_000, env = process.env } = {}) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    timeout: timeoutMs,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...env,
      GIT_TERMINAL_PROMPT: "0",
    },
  }).trim();
}

export function updateGitPlugin({
  pluginRoot,
  branch = DEFAULT_CONFIG.channel,
  timeoutMs = 15_000,
  checkOnly = false,
  env = process.env,
}) {
  const fromVersion = readPluginVersion(pluginRoot);
  const fromCommit = runGit(["rev-parse", "HEAD"], { cwd: pluginRoot, timeoutMs, env });
  const dirty = runGit(["status", "--porcelain"], { cwd: pluginRoot, timeoutMs, env });
  if (dirty.length > 0) {
    return {
      mode: "git",
      status: "dirty-skipped",
      fromVersion,
      toVersion: fromVersion,
      fromCommit,
      toCommit: fromCommit,
      message: "未コミットの変更があるため git pull をスキップしました。",
    };
  }

  runGit(["fetch", "--quiet", "origin", branch], { cwd: pluginRoot, timeoutMs, env });
  const remoteCommit = runGit(["rev-parse", `origin/${branch}`], {
    cwd: pluginRoot,
    timeoutMs,
    env,
  });

  if (fromCommit === remoteCommit) {
    return {
      mode: "git",
      status: "up-to-date",
      fromVersion,
      toVersion: fromVersion,
      fromCommit,
      toCommit: remoteCommit,
    };
  }

  if (checkOnly) {
    return {
      mode: "git",
      status: "update-available",
      fromVersion,
      toVersion: fromVersion,
      fromCommit,
      toCommit: remoteCommit,
    };
  }

  runGit(["pull", "--ff-only", "--quiet", "origin", branch], {
    cwd: pluginRoot,
    timeoutMs,
    env,
  });

  const toCommit = runGit(["rev-parse", "HEAD"], { cwd: pluginRoot, timeoutMs, env });
  const toVersion = readPluginVersion(pluginRoot);

  return {
    mode: "git",
    status: "updated",
    fromVersion,
    toVersion,
    fromCommit,
    toCommit,
  };
}

export function syncPluginTree(srcRoot, destRoot) {
  mkdirSync(destRoot, { recursive: true });
  for (const item of PLUGIN_ITEMS) {
    const srcPath = join(srcRoot, item);
    const destPath = join(destRoot, item);
    if (existsSync(srcPath)) {
      rmSync(destPath, { recursive: true, force: true });
      cpSync(srcPath, destPath, { recursive: true, force: true });
    } else if (existsSync(destPath)) {
      rmSync(destPath, { recursive: true, force: true });
    }
  }
}

export function updateCopyPlugin({
  pluginRoot,
  cacheRepoDir,
  repoUrl = DEFAULT_CONFIG.repo_url,
  branch = DEFAULT_CONFIG.channel,
  timeoutMs = 15_000,
  checkOnly = false,
  env = process.env,
}) {
  const fromVersion = readPluginVersion(pluginRoot);
  const markerPath = join(pluginRoot, ".ystack-commit");
  const fromCommit = existsSync(markerPath) ? readFileSync(markerPath, "utf8").trim() || null : null;

  if (existsSync(join(cacheRepoDir, ".git"))) {
    runGit(["fetch", "--quiet", "origin", branch], { cwd: cacheRepoDir, timeoutMs, env });
    runGit(["checkout", "--quiet", branch], { cwd: cacheRepoDir, timeoutMs, env });
    runGit(["pull", "--ff-only", "--quiet", "origin", branch], {
      cwd: cacheRepoDir,
      timeoutMs,
      env,
    });
  } else {
    mkdirSync(dirname(cacheRepoDir), { recursive: true });
    runGit(["clone", "--quiet", "--branch", branch, "--single-branch", repoUrl, cacheRepoDir], {
      cwd: dirname(cacheRepoDir),
      timeoutMs,
      env,
    });
  }

  const remoteCommit = runGit(["rev-parse", "HEAD"], { cwd: cacheRepoDir, timeoutMs, env });

  if (fromCommit !== null && fromCommit === remoteCommit) {
    return {
      mode: "copy",
      status: "up-to-date",
      fromVersion,
      toVersion: fromVersion,
      fromCommit,
      toCommit: remoteCommit,
    };
  }

  if (checkOnly) {
    return {
      mode: "copy",
      status: "update-available",
      fromVersion,
      toVersion: readPluginVersion(cacheRepoDir),
      fromCommit,
      toCommit: remoteCommit,
    };
  }

  syncPluginTree(cacheRepoDir, pluginRoot);
  writeTextAtomic(markerPath, `${remoteCommit}\n`);
  const toVersion = readPluginVersion(pluginRoot);

  return {
    mode: "copy",
    status: "updated",
    fromVersion,
    toVersion,
    fromCommit,
    toCommit: remoteCommit,
  };
}

export function runUpdate({
  pluginRoot,
  config,
  statePath,
  cacheRepoDir,
  checkOnly = false,
  timeoutMs = 15_000,
  nowMs = Date.now(),
  env = process.env,
}) {
  const mode = detectInstallMode(pluginRoot);
  const prevState = loadState(statePath);
  const checkedAt = new Date(nowMs).toISOString();

  try {
    const result =
      mode === "git"
        ? updateGitPlugin({
            pluginRoot,
            branch: config.channel,
            timeoutMs,
            checkOnly,
            env,
          })
        : updateCopyPlugin({
            pluginRoot,
            cacheRepoDir,
            repoUrl: config.repo_url,
            branch: config.channel,
            timeoutMs,
            checkOnly,
            env,
          });

    const nextState = {
      ...prevState,
      lastCheckedAt: checkedAt,
      lastResult: result.status,
      currentVersion: result.toVersion ?? prevState.currentVersion ?? null,
      currentCommit: result.toCommit ?? prevState.currentCommit ?? null,
      lastError: null,
      ...(result.status === "updated" ? { lastUpdatedAt: checkedAt } : {}),
    };
    writeJsonAtomic(statePath, nextState);
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    try {
      writeJsonAtomic(statePath, {
        ...prevState,
        lastCheckedAt: checkedAt,
        lastResult: "error",
        lastError: message,
      });
    } catch {
      // Ignore state write errors so hook/CLI callers still receive structured output
    }
    return {
      mode,
      status: "error",
      fromVersion: readPluginVersion(pluginRoot),
      toVersion: readPluginVersion(pluginRoot),
      fromCommit: prevState.currentCommit ?? null,
      toCommit: prevState.currentCommit ?? null,
      error: message,
    };
  }
}

export function runHook({ stdinText = "", env = process.env, nowMs = Date.now(), pluginRoot = null } = {}) {
  let payload = {};
  if (typeof stdinText === "string" && stdinText.trim().length > 0) {
    try {
      const parsed = JSON.parse(stdinText);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        payload = parsed;
      }
    } catch {
      return { output: {}, decision: { run: false, reason: "invalid-stdin" } };
    }
  }

  const workspaceDir =
    Array.isArray(payload.workspacePaths) && typeof payload.workspacePaths[0] === "string"
      ? payload.workspacePaths[0]
      : typeof payload.cwd === "string"
        ? payload.cwd
        : null;

  const paths = resolvePaths({ env, workspaceDir, pluginRoot });
  const config = loadMergedConfig({
    globalConfigPath: paths.globalConfigPath,
    workspaceConfigPath: paths.workspaceConfigPath,
  });
  const state = loadState(paths.statePath);

  const decision = shouldRunHookCheck({ payload, config, state, nowMs });
  if (!decision.run) {
    return { output: {}, decision };
  }

  if (!isSafeAutoUpdateTarget(paths.pluginRoot, env)) {
    return { output: {}, decision: { run: false, reason: "unsafe-target" } };
  }

  const timeoutMs = Number(env.YSTACK_UPDATE_TIMEOUT_MS) > 0 ? Number(env.YSTACK_UPDATE_TIMEOUT_MS) : 8000;
  const result = runUpdate({
    pluginRoot: paths.pluginRoot,
    config,
    statePath: paths.statePath,
    cacheRepoDir: paths.cacheRepoDir,
    checkOnly: false,
    timeoutMs,
    nowMs,
    env,
  });

  return {
    output: formatHookOutput(result),
    decision,
    result,
  };
}

function parseCliArgs(argv) {
  const args = [...argv];
  const subcommand = args[0] === "config" ? args.shift() : "update";
  const flags = {
    subcommand,
    hook: false,
    check: false,
    force: false,
    quiet: false,
    json: false,
    show: false,
    autoUpdate: null,
    interval: null,
    branch: null,
    repoUrl: null,
    target: null,
    workspace: null,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case "--hook":
        flags.hook = true;
        break;
      case "--check":
        flags.check = true;
        break;
      case "--force":
        flags.force = true;
        break;
      case "--quiet":
        flags.quiet = true;
        break;
      case "--json":
        flags.json = true;
        break;
      case "--show":
        flags.show = true;
        break;
      case "--auto-update":
        flags.autoUpdate = args[++i] ?? "";
        break;
      case "--interval":
        flags.interval = Number(args[++i]);
        break;
      case "--branch":
        flags.branch = args[++i] ?? "";
        break;
      case "--repo-url":
        flags.repoUrl = args[++i] ?? "";
        break;
      case "--target":
        flags.target = args[++i] ?? "";
        break;
      case "--workspace":
        flags.workspace = args[++i] ?? "";
        break;
      case "-h":
      case "--help":
        flags.help = true;
        break;
      default:
        throw new Error(`不明なオプションです: ${arg}`);
    }
  }
  return flags;
}

function printHelp() {
  console.log(`ystack updater

使い方:
  node update.mjs [--check] [--quiet] [--json] [--target <dir>] [--branch <name>] [--repo-url <url>]
  node update.mjs config [--auto-update on|off] [--interval <min>] [--branch <name>] [--repo-url <url>] [--workspace <dir>] [--show] [--json]
  node update.mjs --hook`);
}

function handleConfigCommand(flags) {
  const paths = resolvePaths({
    workspaceDir: flags.workspace,
    pluginRoot: flags.target,
  });
  const targetConfigPath =
    flags.workspace && paths.workspaceConfigPath ? paths.workspaceConfigPath : paths.globalConfigPath;

  const existingRaw = readJsonSafe(targetConfigPath);
  const base = flags.workspace
    ? loadMergedConfig({
        globalConfigPath: paths.globalConfigPath,
        workspaceConfigPath: paths.workspaceConfigPath,
      })
    : parseConfig(existingRaw, DEFAULT_CONFIG);

  const next = { ...base };
  let mutated = false;

  if (flags.autoUpdate !== null) {
    const normalized = flags.autoUpdate.toLowerCase();
    if (normalized === "on" || normalized === "true") {
      next.auto_update = true;
    } else if (normalized === "off" || normalized === "false") {
      next.auto_update = false;
    } else {
      throw new Error(`--auto-update には on または off を指定してください: ${flags.autoUpdate}`);
    }
    mutated = true;
  }

  if (flags.interval !== null) {
    if (!Number.isFinite(flags.interval) || flags.interval < 0) {
      throw new Error(`--interval には 0 以上の数値を指定してください: ${flags.interval}`);
    }
    next.check_interval_minutes = flags.interval;
    mutated = true;
  }

  if (flags.branch !== null && flags.branch.trim().length > 0) {
    next.channel = flags.branch.trim();
    mutated = true;
  }

  if (flags.repoUrl !== null && flags.repoUrl.trim().length > 0) {
    next.repo_url = flags.repoUrl.trim();
    mutated = true;
  }

  if (mutated) {
    writeJsonAtomic(targetConfigPath, next);
  }

  const effective = loadMergedConfig({
    globalConfigPath: paths.globalConfigPath,
    workspaceConfigPath: paths.workspaceConfigPath,
  });
  const state = loadState(paths.statePath);
  const payload = {
    configPath: targetConfigPath,
    config: effective,
    state,
    pluginRoot: paths.pluginRoot,
    pluginVersion: readPluginVersion(paths.pluginRoot),
    installMode: detectInstallMode(paths.pluginRoot),
  };

  if (flags.json) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(`[ystack] 設定ファイル: ${targetConfigPath}`);
    console.log(`[ystack] auto_update: ${effective.auto_update ? "on" : "off"}`);
    console.log(`[ystack] check_interval_minutes: ${effective.check_interval_minutes}`);
    console.log(`[ystack] channel: ${effective.channel}`);
    console.log(`[ystack] version: ${payload.pluginVersion ?? "unknown"} (${payload.installMode})`);
    if (state.lastCheckedAt) {
      console.log(`[ystack] lastCheckedAt: ${state.lastCheckedAt} (${state.lastResult ?? "unknown"})`);
    }
  }
}

function main() {
  const flags = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    printHelp();
    return;
  }

  if (flags.hook) {
    let stdinText = "";
    try {
      stdinText = readFileSync(0, "utf8");
    } catch {
      stdinText = "";
    }
    const { output } = runHook({ stdinText });
    process.stdout.write(`${JSON.stringify(output)}\n`);
    return;
  }

  if (flags.subcommand === "config") {
    handleConfigCommand(flags);
    return;
  }

  const paths = resolvePaths({
    workspaceDir: flags.workspace,
    pluginRoot: flags.target,
  });
  const merged = loadMergedConfig({
    globalConfigPath: paths.globalConfigPath,
    workspaceConfigPath: paths.workspaceConfigPath,
  });
  const effectiveConfig = {
    ...merged,
    ...(flags.branch ? { channel: flags.branch.trim() } : {}),
    ...(flags.repoUrl ? { repo_url: flags.repoUrl.trim() } : {}),
  };

  const result = runUpdate({
    pluginRoot: paths.pluginRoot,
    config: effectiveConfig,
    statePath: paths.statePath,
    cacheRepoDir: paths.cacheRepoDir,
    checkOnly: flags.check,
    timeoutMs: 30_000,
  });

  if (flags.json) {
    console.log(JSON.stringify({ ...result, config: effectiveConfig, pluginRoot: paths.pluginRoot }, null, 2));
  } else if (!flags.quiet) {
    const fromShort = result.fromCommit ? result.fromCommit.slice(0, 7) : "none";
    const toShort = result.toCommit ? result.toCommit.slice(0, 7) : "unknown";
    if (result.status === "updated") {
      console.log(
        `[ystack] 更新しました (${result.mode}): ${result.fromVersion ?? "?"} (${fromShort}) -> ${result.toVersion ?? "?"} (${toShort})`,
      );
    } else if (result.status === "up-to-date") {
      console.log(`[ystack] すでに最新です (${result.mode}): ${result.toVersion ?? "?"} (${toShort})`);
    } else if (result.status === "update-available") {
      console.log(
        `[ystack] 更新が利用可能です (${result.mode}): ${fromShort} -> ${toShort} (${result.toVersion ?? "?"})`,
      );
    } else if (result.status === "dirty-skipped") {
      console.log(`[ystack] ${result.message}`);
    } else {
      console.error(`[ystack] 更新エラー (${result.mode}): ${result.error}`);
    }
  }

  if (result.status === "error") {
    process.exitCode = 1;
  }
}

const isDirectRun =
  typeof process.argv[1] === "string" && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  try {
    main();
  } catch (err) {
    if (process.argv.includes("--hook")) {
      process.stdout.write("{}\n");
      process.exitCode = 0;
    } else {
      console.error(`[ystack] ${err instanceof Error ? err.message : String(err)}`);
      process.exitCode = 1;
    }
  }
}
