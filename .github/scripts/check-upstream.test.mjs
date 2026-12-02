import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import {
  TRACKING_ISSUE_TITLE,
  aggregatePstackChanges,
  findOpenTrackingIssue,
  parseWatchState,
  renderExecutionPrompt,
  renderIssueBody,
  runCheckUpstream,
} from "./check-upstream.mjs";

const tempDirs = [];

function makeTempWatchFile(state) {
  const dir = mkdtempSync(join(tmpdir(), "ystack-watch-test-"));
  tempDirs.push(dir);
  const filePath = join(dir, "upstream-watch.json");
  writeFileSync(filePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  return filePath;
}

after(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("parseWatchState", () => {
  it("parses valid watch state and trims trailing slashes", () => {
    const parsed = parseWatchState(
      JSON.stringify({
        upstreamRepo: "cursor/plugins",
        upstreamPath: "/pstack/",
        lastCheckedSha: "abc123",
        lastVersion: "0.15.50",
      }),
    );
    assert.deepEqual(parsed, {
      upstreamRepo: "cursor/plugins",
      upstreamPath: "pstack",
      lastCheckedSha: "abc123",
      lastVersion: "0.15.50",
      lastCheckedAt: "",
    });
  });

  it("rejects missing required fields", () => {
    assert.throws(() => parseWatchState("{}"), /lastCheckedSha|upstreamRepo/);
  });
});

describe("aggregatePstackChanges", () => {
  it("computes net skill statuses and counts non-skill files cleanly", () => {
    const commits = [
      {
        sha: "c1",
        files: [
          { filename: "pstack/skills/reframe/SKILL.md", status: "added" },
          { filename: "pstack/skills/temp-skill/SKILL.md", status: "added" },
          { filename: "pstack/skills/old-skill/SKILL.md", status: "removed" },
          { filename: "pstack/skills/poteto-help/SKILL.md", status: "modified" },
          { filename: "pstack/skills/poteto-mode/playbooks/authoring-a-skill.md", status: "modified" },
          { filename: "harness/pstack/claude-code/skills/reframe/SKILL.md", status: "added" },
        ],
      },
      {
        sha: "c2",
        files: [
          { filename: "pstack/skills/reframe/SKILL.md", status: "modified" },
          { filename: "pstack/skills/temp-skill/SKILL.md", status: "removed" },
          { filename: "pstack/skills/revived-skill/SKILL.md", status: "removed" },
          { filename: "pstack/plugin.json", status: "modified" },
          {
            filename: "pstack/skills/renamed-new/SKILL.md",
            previous_filename: "pstack/skills/renamed-old/SKILL.md",
            status: "renamed",
          },
        ],
      },
      {
        sha: "c3",
        files: [
          { filename: "pstack/skills/revived-skill/SKILL.md", status: "added" },
        ],
      },
    ];

    const result = aggregatePstackChanges(commits, "pstack");
    assert.deepEqual(result.addedSkills, ["reframe", "renamed-new"]);
    assert.deepEqual(result.modifiedSkills, ["poteto-help", "revived-skill"]);
    assert.deepEqual(result.deletedSkills, ["old-skill", "renamed-old"]);
    assert.deepEqual(result.otherFiles, { added: 0, modified: 2, deleted: 0 });
    assert.equal(result.otherFileCount, 2);
  });
});

describe("renderExecutionPrompt and renderIssueBody", () => {
  it("renders prompt with Japanese lists and fallback for empty categories", () => {
    const prompt = renderExecutionPrompt({
      oldVersion: "0.15.46",
      newVersion: "0.15.50",
      addedSkills: ["reframe"],
      modifiedSkills: ["poteto-help", "statechart"],
      deletedSkills: [],
    });

    assert.match(prompt, /本家 version：0\.15\.46 → 0\.15\.50/);
    assert.match(prompt, /変更スキル：新規 reframe／変更 poteto-help、statechart／削除 なし/);
    assert.match(prompt, /0\.15\.50-ja\.1/);
    assert.match(prompt, /0\.15\.50-ag\.1/);
    assert.match(prompt, /upstream-src へは絶対に push しない/);
  });

  it("embeds prompt code block and only shows version line when changed", () => {
    const withVersionChange = renderIssueBody({
      upstreamRepo: "cursor/plugins",
      oldSha: "0b46ec399d55",
      newSha: "eb55343ae3a4",
      oldVersion: "0.15.46",
      newVersion: "0.15.50",
      commits: [{ sha: "eb55343ae3a4756eb49fee9367d1e870992414b4", message: "docs(pstack): test\n\nbody" }],
      changes: {
        addedSkills: ["reframe"],
        modifiedSkills: ["statechart"],
        deletedSkills: [],
        otherFiles: { added: 1, modified: 2, deleted: 0 },
        otherFileCount: 3,
      },
    });
    assert.match(withVersionChange, /\*\*本家 version\*\*.*`0\.15\.46` → `0\.15\.50`/);
    assert.match(withVersionChange, /```text\nystack の上流同期を行ってください。/);

    const withoutVersionChange = renderIssueBody(
      {
        upstreamRepo: "cursor/plugins",
        oldSha: "0b46ec399d55",
        newSha: "eb55343ae3a4",
        oldVersion: "0.15.50",
        newVersion: "0.15.50",
        commits: [{ sha: "eb55343ae3a4756eb49fee9367d1e870992414b4", message: "docs(pstack): test" }],
        changes: {
          addedSkills: [],
          modifiedSkills: ["statechart"],
          deletedSkills: [],
          otherFiles: { added: 0, modified: 0, deleted: 0 },
          otherFileCount: 0,
        },
      },
      { isComment: true },
    );
    assert.match(withoutVersionChange, /追加の上流更新を検知しました/);
    assert.doesNotMatch(withoutVersionChange, /\*\*本家 version\*\*/);
  });
});

describe("findOpenTrackingIssue", () => {
  it("ignores pull requests and matches exact title", () => {
    const matched = findOpenTrackingIssue([
      { number: 1, title: TRACKING_ISSUE_TITLE, pull_request: {} },
      { number: 2, title: "Other" },
      { number: 3, title: TRACKING_ISSUE_TITLE },
    ]);
    assert.equal(matched?.number, 3);
  });
});

describe("runCheckUpstream", () => {
  it("exits after 1 API call without modifying state when no updates exist", async () => {
    const watchFile = makeTempWatchFile({
      upstreamRepo: "cursor/plugins",
      upstreamPath: "pstack",
      lastCheckedSha: "sha-latest",
      lastVersion: "0.15.50",
    });

    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      return new Response(JSON.stringify([{ sha: "sha-latest", commit: { message: "latest" } }]), { status: 200 });
    };

    const result = await runCheckUpstream({
      watchStatePath: watchFile,
      targetRepo: "y-moriya/ystack",
      fetchImpl,
      log: () => {},
    });

    assert.equal(result.changed, false);
    assert.equal(calls.length, 1);
    assert.equal(JSON.parse(readFileSync(watchFile, "utf8")).lastCheckedSha, "sha-latest");
  });

  it("creates a new tracking issue and updates state when no open issue exists", async () => {
    const watchFile = makeTempWatchFile({
      upstreamRepo: "cursor/plugins",
      upstreamPath: "pstack",
      lastCheckedSha: "sha-old",
      lastVersion: "0.15.49",
    });

    const postedIssues = [];
    const fetchImpl = async (url, init = {}) => {
      const method = init.method || "GET";
      if (url.includes("per_page=1") && !url.includes("per_page=100")) {
        return new Response(JSON.stringify([{ sha: "sha-new", commit: { message: "feat: add reframe" } }]), {
          status: 200,
        });
      }
      if (url.includes("per_page=100&page=1")) {
        return new Response(
          JSON.stringify([
            { sha: "sha-new", commit: { message: "feat: add reframe" } },
            { sha: "sha-old", commit: { message: "old" } },
          ]),
          { status: 200 },
        );
      }
      if (url.endsWith("/commits/sha-new")) {
        return new Response(
          JSON.stringify({
            sha: "sha-new",
            files: [{ filename: "pstack/skills/reframe/SKILL.md", status: "added" }],
          }),
          { status: 200 },
        );
      }
      if (url.includes("plugin.json?ref=sha-old")) {
        return new Response(JSON.stringify({ version: "0.15.49" }), { status: 200 });
      }
      if (url.includes("plugin.json?ref=sha-new")) {
        return new Response(JSON.stringify({ version: "0.15.50" }), { status: 200 });
      }
      if (url.includes("/issues?state=open")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.endsWith("/issues") && method === "POST") {
        postedIssues.push(JSON.parse(init.body));
        return new Response(JSON.stringify({ number: 42, html_url: "https://example/issues/42" }), { status: 201 });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    };

    const result = await runCheckUpstream({
      watchStatePath: watchFile,
      targetRepo: "y-moriya/ystack",
      fetchImpl,
      now: () => "2026-12-02T00:00:00Z",
      log: () => {},
    });

    assert.equal(result.changed, true);
    assert.equal(result.issueResult.action, "created");
    assert.equal(postedIssues.length, 1);
    assert.equal(postedIssues[0].title, TRACKING_ISSUE_TITLE);
    assert.match(postedIssues[0].body, /新規 reframe／変更 なし／削除 なし/);

    const updatedState = JSON.parse(readFileSync(watchFile, "utf8"));
    assert.equal(updatedState.lastCheckedSha, "sha-new");
    assert.equal(updatedState.lastVersion, "0.15.50");
    assert.equal(updatedState.lastCheckedAt, "2026-12-02T00:00:00Z");
  });

  it("comments on existing open tracking issue and leaves state unchanged if posting fails", async () => {
    const watchFile = makeTempWatchFile({
      upstreamRepo: "cursor/plugins",
      upstreamPath: "pstack",
      lastCheckedSha: "sha-old",
      lastVersion: "0.15.49",
    });

    const comments = [];
    let shouldFailPost = true;
    const fetchImpl = async (url, init = {}) => {
      const method = init.method || "GET";
      if (url.includes("per_page=1") && !url.includes("per_page=100")) {
        return new Response(JSON.stringify([{ sha: "sha-new", commit: { message: "docs: tweak" } }]), { status: 200 });
      }
      if (url.includes("per_page=100&page=1")) {
        return new Response(
          JSON.stringify([
            { sha: "sha-new", commit: { message: "docs: tweak" } },
            { sha: "sha-old", commit: { message: "old" } },
          ]),
          { status: 200 },
        );
      }
      if (url.endsWith("/commits/sha-new")) {
        return new Response(
          JSON.stringify({
            sha: "sha-new",
            files: [{ filename: "pstack/skills/statechart/SKILL.md", status: "modified" }],
          }),
          { status: 200 },
        );
      }
      if (url.includes("plugin.json?ref=sha-old")) {
        return new Response(JSON.stringify({ version: "0.15.49" }), { status: 200 });
      }
      if (url.includes("plugin.json?ref=sha-new")) {
        return new Response(JSON.stringify({ version: "0.15.50" }), { status: 200 });
      }
      if (url.includes("/issues?state=open")) {
        return new Response(
          JSON.stringify([
            { number: 9, title: TRACKING_ISSUE_TITLE, pull_request: {} },
            { number: 12, title: TRACKING_ISSUE_TITLE },
          ]),
          { status: 200 },
        );
      }
      if (url.endsWith("/issues/12/comments") && method === "POST") {
        if (shouldFailPost) {
          return new Response("Forbidden", { status: 403 });
        }
        comments.push(JSON.parse(init.body));
        return new Response(JSON.stringify({ html_url: "https://example/issues/12#comment-1" }), { status: 201 });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    };

    await assert.rejects(
      () =>
        runCheckUpstream({
          watchStatePath: watchFile,
          targetRepo: "y-moriya/ystack",
          fetchImpl,
          log: () => {},
        }),
      /403/,
    );
    assert.equal(JSON.parse(readFileSync(watchFile, "utf8")).lastCheckedSha, "sha-old");

    shouldFailPost = false;
    const okResult = await runCheckUpstream({
      watchStatePath: watchFile,
      targetRepo: "y-moriya/ystack",
      fetchImpl,
      now: () => "2026-12-02T01:00:00Z",
      log: () => {},
    });
    assert.equal(okResult.issueResult.action, "commented");
    assert.equal(okResult.issueResult.issueNumber, 12);
    assert.equal(comments.length, 1);
    assert.equal(JSON.parse(readFileSync(watchFile, "utf8")).lastCheckedSha, "sha-new");
  });
});
