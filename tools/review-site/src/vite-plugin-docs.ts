import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite-plus';
import { extractFrontmatter, normalizeNewlines } from './aligner.ts';
import type { DocCategory, DocPairData, DocStatus, ManifestData, ManifestEntry } from './types.ts';

const SKIP_DIRS = new Set(['.git', 'node_modules', 'tools', 'dist', '.vite-plus']);
const OVERVIEW_ORDER = new Map<string, number>([
  ['README.md', 0],
  ['docs/GLOSSARY.md', 1],
  ['docs/UPSTREAM_SYNC.md', 2],
]);

export function encodeDocId(relPath: string): string {
  return relPath.replaceAll('/', '__');
}

function categorizePath(relPath: string): {
  category: DocCategory;
  skillName: string | null;
} {
  if (OVERVIEW_ORDER.has(relPath)) {
    return { category: 'overview', skillName: null };
  }
  if (relPath.startsWith('skills/')) {
    const parts = relPath.split('/');
    const skillName = parts[1] ?? null;
    if (parts.length === 3 && parts[2] === 'SKILL.md') {
      return { category: 'skills', skillName };
    }
    return { category: 'skill-extras', skillName };
  }
  if (relPath.startsWith('agents/')) {
    return { category: 'agents', skillName: null };
  }
  if (relPath.startsWith('automations/')) {
    return { category: 'automations', skillName: null };
  }
  return { category: 'docs', skillName: null };
}

function extractTitle(relPath: string, content: string): string {
  const { fields, body } = extractFrontmatter(content);
  const headingMatch = /^#\s+(.+)$/m.exec(body);
  if (headingMatch !== null && headingMatch[1] !== undefined) {
    return headingMatch[1].trim();
  }
  const fmName = fields.get('name');
  if (fmName !== undefined && fmName.length > 0) {
    return fmName;
  }
  return relPath;
}

function listWorkingTreeMarkdown(repoRoot: string): string[] {
  const results: string[] = [];

  const walk = (dir: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          walk(join(dir, entry.name));
        }
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        const rel = relative(repoRoot, join(dir, entry.name)).replaceAll('\\', '/');
        if (!rel.includes('/scripts/test/')) {
          results.push(rel);
        }
      }
    }
  };

  walk(repoRoot);
  return results;
}

function runGit(repoRoot: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
}

function readUpstreamFilesBatch(repoRoot: string, paths: string[]): Map<string, string> {
  const result = new Map<string, string>();
  if (paths.length === 0) return result;

  const stdinPayload = paths.map((p) => `upstream:${p}`).join('\n') + '\n';
  const stdout = execFileSync('git', ['cat-file', '--batch'], {
    cwd: repoRoot,
    input: stdinPayload,
    maxBuffer: 50 * 1024 * 1024,
  });

  let offset = 0;
  for (const relPath of paths) {
    const newlineIdx = stdout.indexOf(0x0a, offset);
    if (newlineIdx === -1) {
      throw new Error(`Unexpected EOF reading git cat-file header for ${relPath}`);
    }
    const header = stdout.subarray(offset, newlineIdx).toString('utf8').trim();
    offset = newlineIdx + 1;

    if (header.endsWith(' missing')) {
      continue;
    }

    const parts = header.split(' ');
    const size = Number(parts[2]);
    if (!Number.isInteger(size) || size < 0) {
      throw new Error(`Invalid git cat-file header for ${relPath}: ${header}`);
    }

    const content = stdout.subarray(offset, offset + size).toString('utf8');
    result.set(relPath, normalizeNewlines(content));
    offset += size + 1;
  }

  return result;
}

function categorySortWeight(cat: DocCategory): number {
  switch (cat) {
    case 'overview':
      return 0;
    case 'skills':
      return 1;
    case 'agents':
      return 2;
    case 'docs':
      return 3;
    case 'skill-extras':
      return 4;
    case 'automations':
      return 5;
  }
}

export interface DocsCatalog {
  manifest: ManifestData;
  docsById: Map<string, DocPairData>;
}

export function buildCatalog(repoRoot: string): DocsCatalog {
  const upstreamCommit = runGit(repoRoot, ['rev-parse', 'upstream']).trim();
  const upstreamFilesRaw = runGit(repoRoot, ['ls-tree', '-r', '--name-only', 'upstream']);
  const upstreamSet = new Set(
    upstreamFilesRaw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.endsWith('.md') && !line.includes('/scripts/test/')),
  );

  const upstreamPaths = Array.from(upstreamSet);
  const upstreamContents = readUpstreamFilesBatch(repoRoot, upstreamPaths);

  const workingSet = new Set(listWorkingTreeMarkdown(repoRoot));
  const allPaths = new Set<string>([...upstreamSet, ...workingSet]);

  const docsById = new Map<string, DocPairData>();
  const entries: ManifestEntry[] = [];

  let translated = 0;
  let untranslated = 0;
  let jaOnly = 0;
  let skillsTotal = 0;
  let skillsTranslated = 0;

  for (const relPath of allPaths) {
    const absPath = resolve(repoRoot, relPath);
    const inWorking = workingSet.has(relPath) && existsSync(absPath);

    const enRaw = upstreamContents.get(relPath) ?? null;
    const jaRaw = inWorking ? normalizeNewlines(readFileSync(absPath, 'utf8')) : null;
    if (jaRaw === null) {
      continue;
    }

    let status: DocStatus;
    if (enRaw === null) {
      status = 'ja-only';
      jaOnly++;
    } else if (jaRaw !== enRaw) {
      status = 'translated';
      translated++;
    } else {
      status = 'untranslated';
      untranslated++;
    }

    const { category, skillName } = categorizePath(relPath);
    if (category === 'skills' && enRaw !== null) {
      skillsTotal++;
      if (status === 'translated') {
        skillsTranslated++;
      }
    }

    const id = encodeDocId(relPath);
    const titleSource = jaRaw ?? enRaw ?? relPath;
    const title = extractTitle(relPath, titleSource);

    entries.push({
      id,
      path: relPath,
      title,
      category,
      status,
      skillName,
    });

    docsById.set(id, {
      id,
      path: relPath,
      title,
      category,
      status,
      enRaw,
      jaRaw,
    });
  }

  entries.sort((a, b) => {
    const catDiff = categorySortWeight(a.category) - categorySortWeight(b.category);
    if (catDiff !== 0) return catDiff;
    if (a.category === 'overview' && b.category === 'overview') {
      return (OVERVIEW_ORDER.get(a.path) ?? 99) - (OVERVIEW_ORDER.get(b.path) ?? 99);
    }
    return a.path.localeCompare(b.path);
  });

  return {
    manifest: {
      generatedAt: new Date().toISOString(),
      upstreamRef: 'upstream',
      upstreamCommit,
      counts: {
        total: entries.length,
        translated,
        untranslated,
        jaOnly,
        skillsTotal,
        skillsTranslated,
      },
      entries,
    },
    docsById,
  };
}

export function ystackDocsPlugin(repoRoot: string): Plugin {
  let cachedCatalog: DocsCatalog | null = null;

  const getCatalog = (): DocsCatalog => {
    cachedCatalog ??= buildCatalog(repoRoot);
    return cachedCatalog;
  };

  return {
    name: 'ystack-docs-plugin',

    configureServer(server) {
      const watchTargets = [
        'README.md',
        'skills',
        'agents',
        'rules',
        'antigravity',
        'docs',
        'automations',
      ]
        .map((sub) => resolve(repoRoot, sub))
        .filter((p) => existsSync(p));

      server.watcher.add(watchTargets);

      const handleFsChange = (filePath: string): void => {
        if (!filePath.endsWith('.md')) return;
        const rel = relative(repoRoot, filePath).replaceAll('\\', '/');
        if (
          rel.startsWith('tools/') ||
          rel.startsWith('node_modules/') ||
          rel.startsWith('.git/')
        ) {
          return;
        }
        cachedCatalog = null;
        server.ws.send({
          type: 'custom',
          event: 'ystack:docs-updated',
          data: { path: rel },
        });
      };

      server.watcher.on('add', handleFsChange);
      server.watcher.on('change', handleFsChange);
      server.watcher.on('unlink', handleFsChange);

      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url ?? '').split('?')[0] ?? '';

        if (urlPath === '/data/manifest.json') {
          const { manifest } = getCatalog();
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(manifest));
          return;
        }

        if (urlPath.startsWith('/data/docs/') && urlPath.endsWith('.json')) {
          const encodedId = urlPath.slice('/data/docs/'.length, -'.json'.length);
          const id = decodeURIComponent(encodedId);
          const { docsById } = getCatalog();
          const doc = docsById.get(id);
          if (doc === undefined) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: `Document not found: ${id}` }));
            return;
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(doc));
          return;
        }

        next();
      });
    },

    generateBundle() {
      const { manifest, docsById } = buildCatalog(repoRoot);
      this.emitFile({
        type: 'asset',
        fileName: 'data/manifest.json',
        source: JSON.stringify(manifest),
      });
      for (const [id, doc] of docsById) {
        this.emitFile({
          type: 'asset',
          fileName: `data/docs/${id}.json`,
          source: JSON.stringify(doc),
        });
      }
    },
  };
}
