import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_CONFIG,
  formatHookOutput,
  isSafeAutoUpdateTarget,
  isYuModePrompt,
  loadMergedConfig,
  parseConfig,
  runHook,
  runUpdate,
  shouldRunHookCheck,
  writeJsonAtomic,
} from "./update.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const updateScriptPath = resolve(__dirname, "update.mjs");
const tempRoots = [];

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempRoots.push(dir);
  return dir;
}

function gitIn(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: "0",
      GIT_AUTHOR_NAME: "Test User",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test User",
      GIT_COMMITTER_EMAIL: "test@example.com",
    },
  }).trim();
}

function seedCommit(workDir, version, extraSkillText = "v1") {
  mkdirSync(join(workDir, "skills", "yu-mode"), { recursive: true });
  mkdirSync(join(workDir, "antigravity", "scripts"), { recursive: true });
  writeFileSync(
    join(workDir, "plugin.json"),
    `${JSON.stringify({ name: "ystack", version }, null, 2)}\n`,
    "utf8",
  );
  writeFileSync(
    join(workDir, "hooks.json"),
    `${JSON.stringify({ "ystack-auto-update": { PreInvocation: [{ type: "command", command: "node ./antigravity/scripts/update.mjs --hook", timeout: 15 }] } }, null, 2)}\n`,
    "utf8",
  );
  writeFileSync(
    join(workDir, "skills", "yu-mode", "SKILL.md"),
    `# Yu mode\n\n${extraSkillText}\n`,
    "utf8",
  );
  writeFileSync(join(workDir, "README.md"), `# ystack ${version}\n`, "utf8");
  gitIn(workDir, ["add", "."]);
  gitIn(workDir, ["commit", "-m", `release ${version}`]);
  return gitIn(workDir, ["rev-parse", "HEAD"]);
}

function createBareOriginWithWorktree() {
  const root = makeTempDir("ystack-git-fixture-");
  const bareDir = join(root, "origin.git");
  const seedDir = join(root, "seed");
  mkdirSync(bareDir, { recursive: true });
  mkdirSync(seedDir, { recursive: true });

  gitIn(bareDir, ["init", "--bare", "--initial-branch=antigravity"]);
  gitIn(seedDir, ["init", "--initial-branch=antigravity"]);
  gitIn(seedDir, ["remote", "add", "origin", bareDir]);
  const v1Sha = seedCommit(seedDir, "0.15.50-ag.1", "initial content");
  gitIn(seedDir, ["push", "-u", "origin", "antigravity"]);

  return { root, bareDir, seedDir, v1Sha };
}

after(() => {
  for (const dir of tempRoots) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("pure helpers", () => {
  it("parses valid config fields and falls back safely on invalid values", () => {
    assert.deepEqual(parseConfig(null), DEFAULT_CONFIG);
    assert.deepEqual(
      parseConfig({
        auto_update: true,
        channel: " custom ",
        repo_url: " https://example.com/ystack.git ",
        check_interval_minutes: 15,
      }),
      {
        auto_update: true,
        channel: "custom",
        repo_url: "https://example.com/ystack.git",
        check_interval_minutes: 15,
      },
    );
    assert.deepEqual(
      parseConfig({
        auto_update: "yes",
        channel: "",
        check_interval_minutes: -5,
      }),
      DEFAULT_CONFIG,
    );
  });

  it("detects /yu-mode invocations without false positives on file paths or unrelated words", () => {
    assert.equal(isYuModePrompt("/yu-mode バグを直して"), true);
    assert.equal(isYuModePrompt("/ystack:yu-mode upstreamを取り込んで"), true);
    assert.equal(isYuModePrompt("/yu-modeこれ修正して"), true);
    assert.equal(isYuModePrompt("please run yu-mode for this"), true);
    assert.equal(isYuModePrompt("check skills/yu-mode/SKILL.md"), false);
    assert.equal(isYuModePrompt("/setup-ystack"), false);
    assert.equal(isYuModePrompt("my-yu-mode-helper"), false);
  });

  it("evaluates hook run eligibility including invocationNum, auto_update, and cooldown", () => {
    const now = Date.parse("2026-12-01T10:00:00Z");
    const enabledCfg = { ...DEFAULT_CONFIG, auto_update: true, check_interval_minutes: 60 };

    assert.equal(
      shouldRunHookCheck({
        payload: { invocationNum: 2, lastUserInput: "/yu-mode test" },
        config: enabledCfg,
        state: {},
        nowMs: now,
      }).reason,
      "subsequent-invocation",
    );

    assert.equal(
      shouldRunHookCheck({
        payload: { invocationNum: 1, lastUserInput: "hello" },
        config: enabledCfg,
        state: {},
        nowMs: now,
      }).reason,
      "not-yu-mode",
    );

    assert.equal(
      shouldRunHookCheck({
        payload: { invocationNum: 1, lastUserInput: "/yu-mode test" },
        config: { ...enabledCfg, auto_update: false },
        state: {},
        nowMs: now,
      }).reason,
      "auto-update-disabled",
    );

    assert.equal(
      shouldRunHookCheck({
        payload: { invocationNum: 1, lastUserInput: "/yu-mode test" },
        config: enabledCfg,
        state: { lastCheckedAt: "2026-12-01T09:30:00Z" },
        nowMs: now,
      }).reason,
      "cooldown",
    );

    assert.equal(
      shouldRunHookCheck({
        payload: { invocationNum: 1, lastUserInput: "/yu-mode test" },
        config: enabledCfg,
        state: { lastCheckedAt: "2026-12-01T08:59:00Z" },
        nowMs: now,
      }).run,
      true,
    );
  });

  it("checks safe install paths and formats injectSteps only on update", () => {
    assert.equal(isSafeAutoUpdateTarget("C:\\Users\\alice\\.gemini\\config\\plugins\\ystack", {}), true);
    assert.equal(isSafeAutoUpdateTarget("/repo/.agents/plugins/ystack", {}), true);
    assert.equal(isSafeAutoUpdateTarget("C:\\Users\\alice\\project\\ystack", {}), false);
    assert.equal(
      isSafeAutoUpdateTarget("C:\\Users\\alice\\project\\ystack", { YSTACK_ALLOW_ANY_TARGET: "1" }),
      true,
    );

    assert.deepEqual(formatHookOutput({ status: "up-to-date" }), {});
    const injected = formatHookOutput({
      status: "updated",
      fromVersion: "0.15.50-ag.1",
      toVersion: "0.15.51-ag.1",
      fromCommit: "1111111aaaaaa",
      toCommit: "2222222bbbbbb",
    });
    assert.equal(injected.injectSteps.length, 1);
    assert.match(injected.injectSteps[0].systemMessage.systemMessage, /0\.15\.50-ag\.1 -> 0\.15\.51-ag\.1/);
    assert.match(injected.injectSteps[0].systemMessage.metadata.user_markdown, /自動アップデート/);
  });
});

describe("git and copy updates + hook E2E", () => {
  it("config CLI persists auto_update and workspace overrides atomically", () => {
    const fakeHome = makeTempDir("ystack-home-cfg-");
    const wsDir = makeTempDir("ystack-ws-cfg-");
    const pluginDir = join(fakeHome, ".gemini", "config", "plugins", "ystack");
    mkdirSync(pluginDir, { recursive: true });
    writeFileSync(join(pluginDir, "plugin.json"), JSON.stringify({ name: "ystack", version: "0.15.50-ag.1" }));

    const out = execFileSync(
      process.execPath,
      [updateScriptPath, "config", "--auto-update", "on", "--interval", "15", "--target", pluginDir, "--json"],
      { encoding: "utf8", env: { ...process.env, YSTACK_HOME: fakeHome } },
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.config.auto_update, true);
    assert.equal(parsed.config.check_interval_minutes, 15);

    execFileSync(
      process.execPath,
      [
        updateScriptPath,
        "config",
        "--auto-update",
        "off",
        "--workspace",
        wsDir,
        "--target",
        pluginDir,
      ],
      { encoding: "utf8", env: { ...process.env, YSTACK_HOME: fakeHome } },
    );

    const merged = loadMergedConfig({
      globalConfigPath: join(fakeHome, ".gemini", "config", "ystack-config.json"),
      workspaceConfigPath: join(wsDir, ".agents", "ystack-config.json"),
    });
    assert.equal(merged.auto_update, false);
    assert.equal(merged.check_interval_minutes, 15);
  });

  it("updates a git-backed plugin idempotently and skips dirty checkouts", () => {
    const { bareDir, seedDir } = createBareOriginWithWorktree();
    const fakeHome = makeTempDir("ystack-home-git-");
    const pluginDir = join(fakeHome, ".gemini", "config", "plugins", "ystack");
    mkdirSync(dirname(pluginDir), { recursive: true });
    gitIn(dirname(pluginDir), ["clone", "--branch", "antigravity", bareDir, "ystack"]);

    const statePath = join(fakeHome, ".gemini", "cache", "ystack-update-state.json");
    const cacheRepoDir = join(fakeHome, ".gemini", "cache", "ystack-src");
    const cfg = { ...DEFAULT_CONFIG, channel: "antigravity", repo_url: bareDir };

    // Push v2 to bare remote
    const v2Sha = seedCommit(seedDir, "0.15.51-ag.1", "updated content");
    gitIn(seedDir, ["push", "origin", "antigravity"]);

    const checkRes = runUpdate({ pluginRoot: pluginDir, config: cfg, statePath, cacheRepoDir, checkOnly: true });
    assert.equal(checkRes.status, "update-available");

    const updRes = runUpdate({ pluginRoot: pluginDir, config: cfg, statePath, cacheRepoDir });
    assert.equal(updRes.status, "updated");
    assert.equal(updRes.fromVersion, "0.15.50-ag.1");
    assert.equal(updRes.toVersion, "0.15.51-ag.1");
    assert.equal(updRes.toCommit, v2Sha);
    assert.match(readFileSync(join(pluginDir, "skills", "yu-mode", "SKILL.md"), "utf8"), /updated content/);

    // Re-running is idempotent
    const secondRes = runUpdate({ pluginRoot: pluginDir, config: cfg, statePath, cacheRepoDir });
    assert.equal(secondRes.status, "up-to-date");

    // Dirty working tree is protected
    writeFileSync(join(pluginDir, "local-note.txt"), "uncommitted", "utf8");
    const dirtyRes = runUpdate({ pluginRoot: pluginDir, config: cfg, statePath, cacheRepoDir });
    assert.equal(dirtyRes.status, "dirty-skipped");
  });

  it("updates a copy-installed plugin without .git via cache and writes .ystack-commit", () => {
    const { bareDir, seedDir, v1Sha } = createBareOriginWithWorktree();
    const fakeHome = makeTempDir("ystack-home-copy-");
    const pluginDir = join(fakeHome, ".gemini", "config", "plugins", "ystack");
    mkdirSync(pluginDir, { recursive: true });
    writeFileSync(join(pluginDir, "plugin.json"), JSON.stringify({ name: "ystack", version: "0.15.50-ag.1" }));
    writeFileSync(join(pluginDir, ".ystack-commit"), `${v1Sha}\n`, "utf8");

    const v2Sha = seedCommit(seedDir, "0.15.51-ag.1", "copy updated");
    gitIn(seedDir, ["push", "origin", "antigravity"]);

    const statePath = join(fakeHome, ".gemini", "cache", "ystack-update-state.json");
    const cacheRepoDir = join(fakeHome, ".gemini", "cache", "ystack-src");
    const cfg = { ...DEFAULT_CONFIG, channel: "antigravity", repo_url: bareDir };

    const updRes = runUpdate({ pluginRoot: pluginDir, config: cfg, statePath, cacheRepoDir });
    assert.equal(updRes.status, "updated");
    assert.equal(updRes.toVersion, "0.15.51-ag.1");
    assert.equal(readFileSync(join(pluginDir, ".ystack-commit"), "utf8").trim(), v2Sha);
    assert.equal(existsSync(join(pluginDir, "hooks.json")), true);

    const againRes = runUpdate({ pluginRoot: pluginDir, config: cfg, statePath, cacheRepoDir });
    assert.equal(againRes.status, "up-to-date");
  });

  it("runs PreInvocation hook end-to-end: auto-updates on /yu-mode, respects cooldown, and fails open on errors", () => {
    const { bareDir, seedDir } = createBareOriginWithWorktree();
    const fakeHome = makeTempDir("ystack-home-hook-");
    const pluginDir = join(fakeHome, ".gemini", "config", "plugins", "ystack");
    mkdirSync(dirname(pluginDir), { recursive: true });
    gitIn(dirname(pluginDir), ["clone", "--branch", "antigravity", bareDir, "ystack"]);

    const globalConfigPath = join(fakeHome, ".gemini", "config", "ystack-config.json");
    writeJsonAtomic(globalConfigPath, {
      auto_update: true,
      channel: "antigravity",
      repo_url: bareDir,
      check_interval_minutes: 60,
    });

    // Push v2 to bare remote
    seedCommit(seedDir, "0.15.52-ag.1", "hook updated content");
    gitIn(seedDir, ["push", "origin", "antigravity"]);

    // Non yu-mode prompt does nothing
    const nonYuOut = execFileSync(process.execPath, [updateScriptPath, "--hook"], {
      input: JSON.stringify({ invocationNum: 1, lastUserInput: "普通の質問です" }),
      encoding: "utf8",
      env: { ...process.env, YSTACK_HOME: fakeHome, PLUGIN_ROOT: pluginDir },
    });
    assert.deepEqual(JSON.parse(nonYuOut), {});

    // /yu-mode triggers update and returns injectSteps
    const hookOut = execFileSync(process.execPath, [updateScriptPath, "--hook"], {
      input: JSON.stringify({ invocationNum: 1, lastUserInput: "/yu-mode このバグを直して" }),
      encoding: "utf8",
      env: { ...process.env, YSTACK_HOME: fakeHome, PLUGIN_ROOT: pluginDir },
    });
    const hookJson = JSON.parse(hookOut);
    assert.equal(hookJson.injectSteps.length, 1);
    assert.match(hookJson.injectSteps[0].systemMessage.systemMessage, /0\.15\.52-ag\.1/);

    // Subsequent invocation within cooldown skips network check
    const t0 = Date.now();
    const cooldownRes = runHook({
      stdinText: JSON.stringify({ invocationNum: 1, lastUserInput: "/yu-mode 次の依頼" }),
      env: { ...process.env, YSTACK_HOME: fakeHome },
      nowMs: t0 + 10_000,
      pluginRoot: pluginDir,
    });
    assert.equal(cooldownRes.decision.reason, "cooldown");
    assert.deepEqual(cooldownRes.output, {});

    // Unreachable remote fails open with {} and exit code 0
    gitIn(pluginDir, ["remote", "set-url", "origin", join(fakeHome, "missing-remote.git")]);
    writeJsonAtomic(globalConfigPath, {
      auto_update: true,
      channel: "antigravity",
      repo_url: join(fakeHome, "missing-remote.git"),
      check_interval_minutes: 0,
    });
    const failOpenOut = execFileSync(process.execPath, [updateScriptPath, "--hook"], {
      input: JSON.stringify({ invocationNum: 1, lastUserInput: "/ystack:yu-mode テスト" }),
      encoding: "utf8",
      env: { ...process.env, YSTACK_HOME: fakeHome, PLUGIN_ROOT: pluginDir },
    });
    assert.deepEqual(JSON.parse(failOpenOut), {});
  });
});

describe("PowerShell script encoding and irm compatibility", () => {
  const psScripts = [
    resolve(__dirname, "..", "install.ps1"),
    resolve(__dirname, "..", "update.ps1"),
  ];

  it("ships install.ps1 and update.ps1 as pure ASCII without UTF-8 BOM", () => {
    for (const filePath of psScripts) {
      const buf = readFileSync(filePath);
      const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
      assert.equal(hasBom, false, `${filePath} must not start with UTF-8 BOM (breaks irm | scriptblock::Create)`);
      const nonAsciiIdx = buf.findIndex((b) => b > 0x7f);
      assert.equal(nonAsciiIdx, -1, `${filePath} must stay pure ASCII for PS 5.1 compatibility (found byte at ${nonAsciiIdx})`);
    }
  });

  it("parses cleanly with [scriptblock]::Create() on Windows PowerShell", { skip: process.platform !== "win32" }, () => {
    for (const filePath of psScripts) {
      const escaped = filePath.replaceAll("'", "''");
      execFileSync(
        "powershell",
        [
          "-NoProfile",
          "-Command",
          `$s = [System.IO.File]::ReadAllText('${escaped}', [System.Text.Encoding]::UTF8); [scriptblock]::Create($s) | Out-Null`,
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      );
    }
  });
});
