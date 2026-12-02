import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

export const TRACKING_ISSUE_TITLE = "[upstream] pstack 上流更新の検知";
const SKILL_PATH_RE = /^skills\/([^/]+)\/SKILL\.md$/;
const MAX_COMMIT_PAGES = 5;

export function parseWatchState(rawJson) {
  let parsed;
  try {
    parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
  } catch (error) {
    throw new Error(`Invalid upstream-watch.json: ${error.message}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid upstream-watch.json: root must be a JSON object.");
  }
  for (const field of ["upstreamRepo", "upstreamPath", "lastCheckedSha"]) {
    if (typeof parsed[field] !== "string" || parsed[field].trim() === "") {
      throw new Error(`Invalid upstream-watch.json: missing non-empty "${field}".`);
    }
  }
  return {
    upstreamRepo: parsed.upstreamRepo.trim(),
    upstreamPath: parsed.upstreamPath.trim().replace(/^\/+|\/+$/g, ""),
    lastCheckedSha: parsed.lastCheckedSha.trim(),
    lastVersion: typeof parsed.lastVersion === "string" ? parsed.lastVersion.trim() : "",
    lastCheckedAt: typeof parsed.lastCheckedAt === "string" ? parsed.lastCheckedAt.trim() : "",
  };
}

function applyFileTransition(fileStates, relativePath, action) {
  const current = fileStates.get(relativePath) ?? "none";
  if (action === "added" || action === "copied") {
    fileStates.set(relativePath, current === "removed" ? "modified" : "added");
    return;
  }
  if (action === "modified" || action === "changed") {
    fileStates.set(relativePath, current === "added" ? "added" : "modified");
    return;
  }
  if (action === "removed") {
    if (current === "added") {
      fileStates.delete(relativePath);
    } else {
      fileStates.set(relativePath, "removed");
    }
  }
}

export function aggregatePstackChanges(commitDetailsOldestFirst, upstreamPath = "pstack") {
  const prefix = `${upstreamPath.replace(/^\/+|\/+$/g, "")}/`;
  const fileStates = new Map();

  for (const commit of commitDetailsOldestFirst) {
    const files = Array.isArray(commit?.files) ? commit.files : [];
    for (const file of files) {
      if (!file || typeof file.filename !== "string") continue;
      if (file.status === "renamed") {
        if (typeof file.previous_filename === "string" && file.previous_filename.startsWith(prefix)) {
          applyFileTransition(fileStates, file.previous_filename.slice(prefix.length), "removed");
        }
        if (file.filename.startsWith(prefix)) {
          applyFileTransition(fileStates, file.filename.slice(prefix.length), "added");
        }
        continue;
      }
      if (!file.filename.startsWith(prefix)) continue;
      applyFileTransition(fileStates, file.filename.slice(prefix.length), file.status);
    }
  }

  const addedSkills = [];
  const modifiedSkills = [];
  const deletedSkills = [];
  const otherFiles = { added: 0, modified: 0, deleted: 0 };

  for (const [relativePath, status] of fileStates.entries()) {
    const match = SKILL_PATH_RE.exec(relativePath);
    if (match) {
      const skillName = match[1];
      if (status === "added") addedSkills.push(skillName);
      else if (status === "modified") modifiedSkills.push(skillName);
      else if (status === "removed") deletedSkills.push(skillName);
      continue;
    }
    if (status === "added") otherFiles.added += 1;
    else if (status === "modified") otherFiles.modified += 1;
    else if (status === "removed") otherFiles.deleted += 1;
  }

  addedSkills.sort();
  modifiedSkills.sort();
  deletedSkills.sort();

  return {
    addedSkills,
    modifiedSkills,
    deletedSkills,
    otherFiles,
    otherFileCount: otherFiles.added + otherFiles.modified + otherFiles.deleted,
  };
}

function formatSkillList(skills) {
  return skills.length > 0 ? skills.join("、") : "なし";
}

export function renderExecutionPrompt({
  oldVersion,
  newVersion,
  addedSkills = [],
  modifiedSkills = [],
  deletedSkills = [],
}) {
  const resolvedOld = oldVersion || "unknown";
  const resolvedNew = newVersion || "unknown";

  return [
    "ystack の上流同期を行ってください。",
    "",
    "前提：",
    "- 手順の正本は docs/UPSTREAM_SYNC.md、翻訳基準は docs/GLOSSARY.md、Antigravity 最適化の基準は docs/ANTIGRAVITY.md。",
    `- 本家 version：${resolvedOld} → ${resolvedNew}`,
    `- 変更スキル：新規 ${formatSkillList(addedSkills)}／変更 ${formatSkillList(modifiedSkills)}／削除 ${formatSkillList(deletedSkills)}`,
    "",
    "手順：",
    "1. tools/sync-upstream のスクリプト（環境に合わせて Bash 版か PowerShell 版）を実行し、upstream ブランチへ本家の更新を取り込む。失敗した場合はそこで止めて、理由を報告する。",
    "2. upstream を ja へマージする。コンフリクトはフォーク側で変更している箇所（plugin.json、.cursor-plugin/plugin.json、README.md 等）に注意し、判断に迷う箇所は勝手に決めず報告する。",
    `3. ja の plugin.json と .cursor-plugin/plugin.json の version を ${resolvedNew}-ja.1 に更新し、name・homepage・repository がフォーク向けのままであることを確認する。`,
    "4. 変更スキルを docs/GLOSSARY.md に沿って翻訳する。新規スキルは全文を翻訳する。変更スキルは差分に対応する部分だけ訳を更新し、英語で変更されていない段落の既存訳はそのまま残す。1スキル＝1コミットとする。",
    "5. 削除されたスキルは、ja 側の訳ファイルも削除する。",
    `6. ja を antigravity へマージする。新規・変更されたスキルやエージェント定義に Cursor 固有仕様が含まれる場合は docs/ANTIGRAVITY.md に沿って最適化し、同ファイルの対応表を更新する。antigravity の version は ${resolvedNew}-ag.1 にする。`,
    "7. upstream、ja、antigravity の3ブランチを origin へ push する。upstream-src へは絶対に push しない。",
    "8. 最後に、翻訳したスキル、最適化したスキル、判断に迷った箇所を要約して報告する。",
  ].join("\n");
}

export function renderIssueBody(report, { isComment = false } = {}) {
  const {
    upstreamRepo = "cursor/plugins",
    oldSha,
    newSha,
    oldVersion,
    newVersion,
    commits = [],
    changes,
  } = report;

  const heading = isComment
    ? "## 追加の上流更新を検知しました（前回の検知以降の差分）"
    : "## pstack 上流更新を検知しました";

  const lines = [
    heading,
    "",
    `- **監視対象**: \`${upstreamRepo}\` (\`pstack/\`)`,
    `- **検知範囲**: \`${oldSha.slice(0, 7)}\` → \`${newSha.slice(0, 7)}\`（${commits.length} 件のコミット）`,
  ];

  if (oldVersion && newVersion && oldVersion !== newVersion) {
    lines.push(`- **本家 version**: \`pstack/plugin.json\`: \`${oldVersion}\` → \`${newVersion}\``);
  }

  lines.push("", "### 新しい本家コミット一覧", "");
  for (const commit of commits) {
    const title = String(commit.message ?? "").split(/\r?\n/, 1)[0] || "(no message)";
    const shortSha = commit.sha.slice(0, 7);
    lines.push(`- [\`${shortSha}\`](https://github.com/${upstreamRepo}/commit/${commit.sha}) ${title}`);
  }

  lines.push(
    "",
    "### 変更されたファイル（`pstack/` プレフィックス除去後）",
    "",
    `- **新規追加スキル**: ${formatSkillList(changes.addedSkills)}`,
    `- **内容変更スキル**: ${formatSkillList(changes.modifiedSkills)}`,
    `- **削除されたスキル**: ${formatSkillList(changes.deletedSkills)}`,
    `- **その他のファイル変更**: ${changes.otherFileCount} 件（追加 ${changes.otherFiles.added} / 変更 ${changes.otherFiles.modified} / 削除 ${changes.otherFiles.deleted}）`,
    "",
    "### ローカル同期手順",
    "",
    "- 同期作業は CI では行わず、ローカルで `docs/UPSTREAM_SYNC.md` の手順に従って実施します。",
    "- `upstream` ブランチへの取り込みと差分確認には、同梱の補助スクリプトを利用できます：",
    "  - Bash: `./tools/sync-upstream/sync-upstream.sh`",
    "  - PowerShell: `pwsh -NoProfile -File .\\tools\\sync-upstream\\sync-upstream.ps1`",
    "",
    "### アップデート実行用プロンプト",
    "",
    "以下のプロンプトをコピーして Antigravity へ貼り付けると同期作業を開始できます。",
    "",
    "```text",
    renderExecutionPrompt({
      oldVersion,
      newVersion,
      addedSkills: changes.addedSkills,
      modifiedSkills: changes.modifiedSkills,
      deletedSkills: changes.deletedSkills,
    }),
    "```",
  );

  return `${lines.join("\n")}\n`;
}

export function findOpenTrackingIssue(issues, title = TRACKING_ISSUE_TITLE) {
  if (!Array.isArray(issues)) return null;
  return issues.find((issue) => !issue?.pull_request && issue?.title === title) ?? null;
}

function parseNextLink(linkHeader) {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(",")) {
    const match = /<([^>]+)>;\s*rel="next"/.exec(part);
    if (match) return match[1];
  }
  return null;
}

function createGitHubClient({ fetchImpl = globalThis.fetch, token = "", apiBaseUrl = "https://api.github.com" }) {
  if (typeof fetchImpl !== "function") {
    throw new Error("fetch implementation is required.");
  }

  async function request(urlOrPath, { method = "GET", body, accept = "application/vnd.github+json" } = {}) {
    const url = urlOrPath.startsWith("http") ? urlOrPath : `${apiBaseUrl}${urlOrPath}`;
    const headers = {
      Accept: accept,
      "User-Agent": "ystack-upstream-watcher",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const init = { method, headers };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }

    const res = await fetchImpl(url, init);
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const err = new Error(`GitHub API ${method} ${url} failed (${res.status}): ${errText}`);
      err.status = res.status;
      throw err;
    }
    const raw = await res.text();
    const data = accept.includes("raw") ? raw : raw ? JSON.parse(raw) : null;
    const nextUrl = parseNextLink(res.headers?.get?.("link") ?? "");
    return { data, nextUrl };
  }

  return { request };
}

async function fetchCommitsSince(client, upstreamRepo, upstreamPath, lastCheckedSha) {
  const newCommits = [];
  let reachedLastChecked = false;

  for (let page = 1; page <= MAX_COMMIT_PAGES; page += 1) {
    const { data } = await client.request(
      `/repos/${upstreamRepo}/commits?path=${encodeURIComponent(upstreamPath)}&per_page=100&page=${page}`,
    );
    if (!Array.isArray(data) || data.length === 0) break;

    for (const item of data) {
      if (item.sha === lastCheckedSha) {
        reachedLastChecked = true;
        break;
      }
      newCommits.push({
        sha: item.sha,
        message: item.commit?.message ?? "",
      });
    }

    if (reachedLastChecked || data.length < 100) break;
  }

  return newCommits.reverse();
}

async function fetchCommitWithAllFiles(client, upstreamRepo, sha) {
  const first = await client.request(`/repos/${upstreamRepo}/commits/${sha}`);
  const detail = first.data;
  const files = Array.isArray(detail?.files) ? [...detail.files] : [];
  let nextUrl = first.nextUrl;

  while (nextUrl) {
    const nextPage = await client.request(nextUrl);
    if (Array.isArray(nextPage.data?.files)) {
      files.push(...nextPage.data.files);
    }
    nextUrl = nextPage.nextUrl;
  }

  return { ...detail, files };
}

async function fetchPluginVersionAtRef(client, upstreamRepo, upstreamPath, ref) {
  try {
    const { data } = await client.request(
      `/repos/${upstreamRepo}/contents/${upstreamPath}/plugin.json?ref=${encodeURIComponent(ref)}`,
      { accept: "application/vnd.github.raw+json" },
    );
    const parsed = JSON.parse(data);
    return typeof parsed?.version === "string" ? parsed.version.trim() : "";
  } catch {
    return "";
  }
}

function writeJsonAtomic(filePath, value) {
  const tmpPath = join(dirname(filePath), `.upstream-watch.${process.pid}.${Date.now()}.tmp`);
  writeFileSync(tmpPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  renameSync(tmpPath, filePath);
}

export async function runCheckUpstream({
  watchStatePath = process.env.WATCH_STATE_PATH || ".github/upstream-watch.json",
  targetRepo = process.env.GITHUB_REPOSITORY || "y-moriya/ystack",
  token = process.env.GITHUB_TOKEN || "",
  apiBaseUrl = process.env.GITHUB_API_URL || "https://api.github.com",
  fetchImpl = globalThis.fetch,
  now = () => new Date().toISOString(),
  log = console.log,
} = {}) {
  const state = parseWatchState(readFileSync(watchStatePath, "utf8"));
  const client = createGitHubClient({ fetchImpl, token, apiBaseUrl });

  const headRes = await client.request(
    `/repos/${state.upstreamRepo}/commits?path=${encodeURIComponent(state.upstreamPath)}&per_page=1`,
  );
  const latestCommit = Array.isArray(headRes.data) ? headRes.data[0] : null;
  if (!latestCommit?.sha) {
    throw new Error(`No commits found for ${state.upstreamRepo}/${state.upstreamPath}.`);
  }

  if (latestCommit.sha === state.lastCheckedSha) {
    log(`No upstream updates detected (latest SHA: ${latestCommit.sha}).`);
    return { changed: false, latestSha: latestCommit.sha };
  }

  const newCommits = await fetchCommitsSince(
    client,
    state.upstreamRepo,
    state.upstreamPath,
    state.lastCheckedSha,
  );
  if (newCommits.length === 0) {
    log(`No upstream updates detected (latest SHA: ${latestCommit.sha}).`);
    return { changed: false, latestSha: latestCommit.sha };
  }

  const commitDetails = [];
  for (const commit of newCommits) {
    commitDetails.push(await fetchCommitWithAllFiles(client, state.upstreamRepo, commit.sha));
  }

  const changes = aggregatePstackChanges(commitDetails, state.upstreamPath);
  const [oldVersionFromRef, newVersionFromRef] = await Promise.all([
    fetchPluginVersionAtRef(client, state.upstreamRepo, state.upstreamPath, state.lastCheckedSha),
    fetchPluginVersionAtRef(client, state.upstreamRepo, state.upstreamPath, latestCommit.sha),
  ]);

  const oldVersion = oldVersionFromRef || state.lastVersion || "unknown";
  const newVersion = newVersionFromRef || oldVersion;

  const issuesRes = await client.request(`/repos/${targetRepo}/issues?state=open&per_page=100`);
  const existingIssue = findOpenTrackingIssue(issuesRes.data, TRACKING_ISSUE_TITLE);

  const report = {
    upstreamRepo: state.upstreamRepo,
    oldSha: state.lastCheckedSha,
    newSha: latestCommit.sha,
    oldVersion,
    newVersion,
    commits: newCommits,
    changes,
  };

  let issueResult;
  if (existingIssue) {
    const body = renderIssueBody(report, { isComment: true });
    const commentRes = await client.request(`/repos/${targetRepo}/issues/${existingIssue.number}/comments`, {
      method: "POST",
      body: { body },
    });
    issueResult = { action: "commented", issueNumber: existingIssue.number, url: commentRes.data?.html_url };
    log(`Commented on existing tracking issue #${existingIssue.number}.`);
  } else {
    const body = renderIssueBody(report, { isComment: false });
    const createdRes = await client.request(`/repos/${targetRepo}/issues`, {
      method: "POST",
      body: {
        title: TRACKING_ISSUE_TITLE,
        body,
      },
    });
    issueResult = { action: "created", issueNumber: createdRes.data?.number, url: createdRes.data?.html_url };
    log(`Created tracking issue #${createdRes.data?.number}.`);
  }

  const nextState = {
    upstreamRepo: state.upstreamRepo,
    upstreamPath: state.upstreamPath,
    lastCheckedSha: latestCommit.sha,
    lastVersion: newVersion === "unknown" ? state.lastVersion : newVersion,
    lastCheckedAt: now(),
  };
  writeJsonAtomic(watchStatePath, nextState);
  log(`Updated ${watchStatePath} to ${latestCommit.sha} (${nextState.lastVersion}).`);

  return {
    changed: true,
    latestSha: latestCommit.sha,
    commitsCount: newCommits.length,
    oldVersion,
    newVersion,
    changes,
    issueResult,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCheckUpstream().catch((error) => {
    console.error(error?.stack || String(error));
    process.exitCode = 1;
  });
}
