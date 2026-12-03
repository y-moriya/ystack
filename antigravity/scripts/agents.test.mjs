import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..", "..");

function parseScalar(raw) {
  const value = raw.trim();
  if (value === "true") return true;
  if (value === "false") return false;
  if (value.startsWith("[") && value.endsWith("]")) {
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((item) => parseScalar(item));
  }
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  assert.ok(match, "Missing YAML frontmatter block");
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const sep = line.indexOf(":");
    assert.notEqual(sep, -1, `Invalid frontmatter line: ${line}`);
    const key = line.slice(0, sep).trim();
    const rawValue = line.slice(sep + 1);
    fields[key] = parseScalar(rawValue);
  }
  return fields;
}

function loadAgentFrontmatter(fileName) {
  const content = readFileSync(resolve(repoRoot, "agents", fileName), "utf8");
  return parseFrontmatter(content);
}

describe("agent frontmatter contracts", () => {
  it("grants yu-agent explicit subagent flags and full implementation tools without model slug", () => {
    const fm = loadAgentFrontmatter("yu-agent.md");
    assert.equal(fm.name, "yu-agent");
    assert.equal(fm.subagent, true);
    assert.equal(fm.mainAgent, false);
    assert.equal(fm.model, undefined);
    assert.ok(Array.isArray(fm.tools), "tools must be an array");
    for (const tool of [
      "read_file",
      "edit_file",
      "write_file",
      "run_command",
      "manage_task",
      "search_web",
    ]) {
      assert.ok(fm.tools.includes(tool), `yu-agent missing tool: ${tool}`);
    }
  });

  it("grants yu-comment-sicko comment-cleanup tools without write_file or model slug", () => {
    const fm = loadAgentFrontmatter("yu-comment-sicko.md");
    assert.equal(fm.name, "yu-comment-sicko");
    assert.equal(fm.subagent, true);
    assert.equal(fm.mainAgent, false);
    assert.equal(fm.model, undefined);
    assert.ok(Array.isArray(fm.tools), "tools must be an array");
    for (const tool of ["read_file", "edit_file", "run_command", "manage_task"]) {
      assert.ok(fm.tools.includes(tool), `yu-comment-sicko missing tool: ${tool}`);
    }
    assert.equal(fm.tools.includes("write_file"), false);
  });
});
