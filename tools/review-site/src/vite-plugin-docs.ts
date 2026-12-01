import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite-plus';
import { extractFrontmatter, normalizeNewlines } from './aligner.ts';
import { indexExplanations } from './explanations.ts';
import { parseDocExplanationFile } from './schema.ts';
import type {
  BranchLink,
  DocCategory,
  DocPairData,
  DocStatus,
  ManifestData,
  ManifestEntry,
  ParagraphExplanation,
} from './types.ts';

const SKIP_DIRS = new Set(['.git', 'node_modules', 'tools', 'dist', '.vite-plus']);
const OVERVIEW_ORDER = new Map<string, number>([
  ['README.md', 0],
  ['docs/GLOSSARY.md', 1],
  ['docs/UPSTREAM_SYNC.md', 2],
]);

export function encodeDocId(relPath: string): string {
  return relPath.replaceAll('/', '__');
}

export function loadExplanationsByDocPath(repoRoot: string): Map<string, ParagraphExplanation[]> {
  const explanationsDir = resolve(repoRoot, 'tools', 'review-site', 'content', 'explanations');
  const result = new Map<string, ParagraphExplanation[]>();
  if (!existsSync(explanationsDir)) {
    return result;
  }

  const entries = readdirSync(explanationsDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) {
      continue;
    }
    const filePath = join(explanationsDir, entry.name);
    const raw: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
    const parsed = parseDocExplanationFile(raw);
    const expectedFilename = `${encodeDocId(parsed.docPath)}.json`;
    if (entry.name !== expectedFilename) {
      throw new Error(
        `Explanation filename mismatch in ${entry.name}: expected "${expectedFilename}" for docPath "${parsed.docPath}"`,
      );
    }
    if (result.has(parsed.docPath)) {
      throw new Error(`Duplicate explanation file for docPath "${parsed.docPath}"`);
    }
    indexExplanations(parsed.paragraphs);
    result.set(parsed.docPath, parsed.paragraphs);
  }

  return result;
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

function isIncludedMarkdownPath(relPath: string): boolean {
  if (!relPath.endsWith('.md') || relPath.includes('/scripts/test/')) {
    return false;
  }
  const segments = relPath.split('/');
  return !segments.slice(0, -1).some((segment) => SKIP_DIRS.has(segment));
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
        if (isIncludedMarkdownPath(rel)) {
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

function listGitTreeMarkdown(repoRoot: string, ref: string): string[] {
  const filesRaw = runGit(repoRoot, ['ls-tree', '-r', '--name-only', ref]);
  return filesRaw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && isIncludedMarkdownPath(line));
}

function readGitFilesBatch(repoRoot: string, ref: string, paths: string[]): Map<string, string> {
  const result = new Map<string, string>();
  if (paths.length === 0) return result;

  const stdinPayload = paths.map((p) => `${ref}:${p}`).join('\n') + '\n';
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

export type TargetSource =
  | { kind: 'working-tree'; label: string }
  | { kind: 'git-ref'; ref: string; label: string };

export type SiteVariant = 'ja' | 'antigravity';

export interface CatalogOptions {
  upstreamRef?: string;
  target?: TargetSource;
  siteVariant?: SiteVariant;
}

export interface DocsCatalog {
  manifest: ManifestData;
  docsById: Map<string, DocPairData>;
}

function buildBranchLinks(variant: SiteVariant | undefined): BranchLink[] {
  if (variant === 'ja') {
    return [
      { id: 'ja', label: 'ja (翻訳)', href: './', active: true },
      { id: 'antigravity', label: 'antigravity', href: './antigravity/', active: false },
    ];
  }
  if (variant === 'antigravity') {
    return [
      { id: 'ja', label: 'ja (翻訳)', href: '../', active: false },
      { id: 'antigravity', label: 'antigravity', href: './', active: true },
    ];
  }
  return [];
}

export function resolveCatalogOptionsFromEnv(
  env: Record<string, string | undefined> = process.env,
): CatalogOptions {
  const upstreamEnv = env['REVIEW_UPSTREAM_REF']?.trim();
  const targetRefEnv = env['REVIEW_TARGET_REF']?.trim();
  const targetLabelEnv = env['REVIEW_TARGET_LABEL']?.trim();
  const siteVariantEnv = env['REVIEW_SITE_VARIANT']?.trim();

  let siteVariant: SiteVariant | undefined;
  if (siteVariantEnv !== undefined && siteVariantEnv.length > 0) {
    if (siteVariantEnv !== 'ja' && siteVariantEnv !== 'antigravity') {
      throw new Error(
        `Invalid REVIEW_SITE_VARIANT "${siteVariantEnv}": expected "ja" or "antigravity"`,
      );
    }
    siteVariant = siteVariantEnv;
  }

  const target: TargetSource =
    targetRefEnv !== undefined && targetRefEnv.length > 0
      ? {
          kind: 'git-ref',
          ref: targetRefEnv,
          label:
            targetLabelEnv !== undefined && targetLabelEnv.length > 0
              ? targetLabelEnv
              : targetRefEnv,
        }
      : {
          kind: 'working-tree',
          label:
            targetLabelEnv !== undefined && targetLabelEnv.length > 0
              ? targetLabelEnv
              : 'working tree',
        };

  return {
    upstreamRef: upstreamEnv !== undefined && upstreamEnv.length > 0 ? upstreamEnv : 'upstream',
    target,
    siteVariant,
  };
}

export function buildCatalog(repoRoot: string, options: CatalogOptions = {}): DocsCatalog {
  const upstreamRef = options.upstreamRef ?? 'upstream';
  const target = options.target ?? { kind: 'working-tree', label: 'working tree' };

  const upstreamCommit = runGit(repoRoot, ['rev-parse', upstreamRef]).trim();
  const upstreamPaths = listGitTreeMarkdown(repoRoot, upstreamRef);
  const upstreamSet = new Set(upstreamPaths);
  const upstreamContents = readGitFilesBatch(repoRoot, upstreamRef, upstreamPaths);

  let targetCommit: string | null = null;
  let targetSet: Set<string>;
  let targetContents: Map<string, string> | null = null;

  if (target.kind === 'git-ref') {
    targetCommit = runGit(repoRoot, ['rev-parse', target.ref]).trim();
    const targetPaths = listGitTreeMarkdown(repoRoot, target.ref);
    targetSet = new Set(targetPaths);
    targetContents = readGitFilesBatch(repoRoot, target.ref, targetPaths);
  } else {
    targetSet = new Set(listWorkingTreeMarkdown(repoRoot));
  }

  const allPaths = new Set<string>([...upstreamSet, ...targetSet]);
  const explanationsByPath = loadExplanationsByDocPath(repoRoot);

  const docsById = new Map<string, DocPairData>();
  const entries: ManifestEntry[] = [];

  let translated = 0;
  let untranslated = 0;
  let jaOnly = 0;
  let skillsTotal = 0;
  let skillsTranslated = 0;

  for (const relPath of allPaths) {
    const enRaw = upstreamContents.get(relPath) ?? null;

    let jaRaw: string | null = null;
    if (targetContents !== null) {
      jaRaw = targetContents.get(relPath) ?? null;
    } else if (targetSet.has(relPath)) {
      const absPath = resolve(repoRoot, relPath);
      if (existsSync(absPath)) {
        jaRaw = normalizeNewlines(readFileSync(absPath, 'utf8'));
      }
    }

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
    const explanations = explanationsByPath.get(relPath) ?? [];

    entries.push({
      id,
      path: relPath,
      title,
      category,
      status,
      skillName,
      explanationCount: explanations.length,
    });

    docsById.set(id, {
      id,
      path: relPath,
      title,
      category,
      status,
      enRaw,
      jaRaw,
      explanations,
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
      upstreamRef,
      upstreamCommit,
      targetRef: target.label,
      targetCommit,
      branchLinks: buildBranchLinks(options.siteVariant),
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

export function ystackDocsPlugin(
  repoRoot: string,
  options: CatalogOptions = resolveCatalogOptionsFromEnv(),
): Plugin {
  let cachedCatalog: DocsCatalog | null = null;

  const getCatalog = (): DocsCatalog => {
    cachedCatalog ??= buildCatalog(repoRoot, options);
    return cachedCatalog;
  };

  return {
    name: 'ystack-docs-plugin',

    configureServer(server) {
      const explanationsDir = resolve(repoRoot, 'tools', 'review-site', 'content', 'explanations');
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
        .concat(existsSync(explanationsDir) ? [explanationsDir] : [])
        .filter((p) => existsSync(p));

      server.watcher.add(watchTargets);

      const handleFsChange = (filePath: string): void => {
        const rel = relative(repoRoot, filePath).replaceAll('\\', '/');
        const isExplanationJson =
          rel.startsWith('tools/review-site/content/explanations/') && rel.endsWith('.json');
        if (!isExplanationJson) {
          if (!filePath.endsWith('.md')) return;
          if (
            rel.startsWith('tools/') ||
            rel.startsWith('node_modules/') ||
            rel.startsWith('.git/')
          ) {
            return;
          }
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
      const { manifest, docsById } = buildCatalog(repoRoot, options);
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
