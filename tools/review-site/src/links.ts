import { Marked } from 'marked';
import { normalizeNewlines } from './aligner';
import type { ManifestEntry } from './types';

export interface DocLinkIndex {
  readonly byPath: ReadonlyMap<string, ManifestEntry>;
  readonly bySkillName: ReadonlyMap<string, ManifestEntry>;
}

export const EMPTY_DOC_LINK_INDEX: DocLinkIndex = {
  byPath: new Map(),
  bySkillName: new Map(),
};

export function buildDocLinkIndex(entries: readonly ManifestEntry[]): DocLinkIndex {
  const byPath = new Map<string, ManifestEntry>();
  const bySkillName = new Map<string, ManifestEntry>();

  for (const entry of entries) {
    byPath.set(entry.path, entry);
    if (entry.category === 'skills' && entry.skillName !== null) {
      bySkillName.set(entry.skillName, entry);
    }
  }

  return { byPath, bySkillName };
}

export function toPrincipleSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function buildDocHref(docPath: string, hash = ''): string {
  const normalizedHash = hash.length > 1 ? (hash.startsWith('#') ? hash : `#${hash}`) : '';
  return `?doc=${encodeURIComponent(docPath)}${normalizedHash}`;
}

export function parseDocPathFromHref(rawHref: string): string | null {
  if (!rawHref.startsWith('?doc=')) {
    return null;
  }
  const hashIndex = rawHref.indexOf('#');
  const query = hashIndex === -1 ? rawHref.slice(1) : rawHref.slice(1, hashIndex);
  const doc = new URLSearchParams(query).get('doc');
  return doc !== null && doc.length > 0 ? doc : null;
}

export function resolveRelativeRepoPath(
  currentDocPath: string,
  rawHref: string,
): { path: string; hash: string } | null {
  if (
    rawHref.length === 0 ||
    rawHref.startsWith('http://') ||
    rawHref.startsWith('https://') ||
    rawHref.startsWith('mailto:') ||
    rawHref.startsWith('tel:') ||
    rawHref.startsWith('#') ||
    rawHref.startsWith('?') ||
    rawHref.startsWith('/')
  ) {
    return null;
  }

  const hashIndex = rawHref.indexOf('#');
  const rawPathAndQuery = hashIndex === -1 ? rawHref : rawHref.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : rawHref.slice(hashIndex);

  const queryIndex = rawPathAndQuery.indexOf('?');
  const rawPath = queryIndex === -1 ? rawPathAndQuery : rawPathAndQuery.slice(0, queryIndex);
  if (!rawPath.endsWith('.md')) {
    return null;
  }

  const dirSegments = currentDocPath.split('/').slice(0, -1);
  for (const segment of rawPath.split('/')) {
    if (segment === '' || segment === '.') {
      continue;
    }
    if (segment === '..') {
      if (dirSegments.length === 0) {
        return null;
      }
      dirSegments.pop();
    } else {
      dirSegments.push(segment);
    }
  }

  if (dirSegments.length === 0) {
    return null;
  }

  return {
    path: dirSegments.join('/'),
    hash,
  };
}

function nextFenceState(line: string, activeFence: string | null): string | null {
  const trimmed = line.trimStart();
  const match = /^(```+|~~~+)/.exec(trimmed);
  if (match === null || match[1] === undefined) {
    return activeFence;
  }
  const marker = match[1];
  if (activeFence === null) {
    return marker[0] ?? null;
  }
  if (marker[0] === activeFence && trimmed.length === marker.length) {
    return null;
  }
  return activeFence;
}

const EXPLICIT_PRINCIPLE_LINE_RE =
  /^(\s*[-*+]\s+)\*\*([^*[\]]+)\*\*(\s*[（(]\s*(?:\*\*|`)?(principle-[a-z0-9-]+)(?:\*\*|`)?\s*[）)])(.*)$/;
const TITLE_PRINCIPLE_LINE_RE = /^(\s*[-*+]\s+)\*\*([^*[\]]+?)(?:([.。:：]))?\*\*(.*)$/;

function findPrincipleEntry(title: string, index: DocLinkIndex): ManifestEntry | undefined {
  const slug = toPrincipleSlug(title);
  if (slug.length === 0) {
    return undefined;
  }
  return (
    index.bySkillName.get(`principle-${slug}`) ??
    (slug.startsWith('principle-') ? index.bySkillName.get(slug) : undefined)
  );
}

export function linkifyLeafSkillHeadings(markdown: string, index: DocLinkIndex): string {
  if (index.bySkillName.size === 0) {
    return markdown;
  }

  const lines = normalizeNewlines(markdown).split('\n');
  let activeFence: string | null = null;

  const transformed = lines.map((line) => {
    const updatedFence = nextFenceState(line, activeFence);
    if (activeFence !== null || updatedFence !== null) {
      activeFence = updatedFence;
      return line;
    }

    const explicitMatch = EXPLICIT_PRINCIPLE_LINE_RE.exec(line);
    if (explicitMatch !== null) {
      const indent = explicitMatch[1];
      const title = explicitMatch[2];
      const aliasSuffix = explicitMatch[3];
      const alias = explicitMatch[4];
      const rest = explicitMatch[5];
      if (
        indent !== undefined &&
        title !== undefined &&
        aliasSuffix !== undefined &&
        alias !== undefined &&
        rest !== undefined
      ) {
        const entry = index.bySkillName.get(alias);
        if (entry !== undefined) {
          return `${indent}**[${title}](${buildDocHref(entry.path)})**${aliasSuffix}${rest}`;
        }
      }
    }

    const titleMatch = TITLE_PRINCIPLE_LINE_RE.exec(line);
    if (titleMatch !== null) {
      const indent = titleMatch[1];
      const title = titleMatch[2];
      const punct = titleMatch[3] ?? '';
      const rest = titleMatch[4];
      if (indent !== undefined && title !== undefined && rest !== undefined) {
        const entry = findPrincipleEntry(title, index);
        if (entry !== undefined) {
          return `${indent}**[${title}](${buildDocHref(entry.path)})${punct}**${rest}`;
        }
      }
    }

    return line;
  });

  return transformed.join('\n');
}

export async function renderDocMarkdown(
  source: string,
  currentDocPath: string,
  index: DocLinkIndex,
): Promise<string> {
  const linkedSource = linkifyLeafSkillHeadings(source, index);
  const md = new Marked({ gfm: true, breaks: false });

  md.use({
    walkTokens(token) {
      if (token.type === 'link' && typeof token.href === 'string') {
        const resolved = resolveRelativeRepoPath(currentDocPath, token.href);
        if (resolved !== null && index.byPath.has(resolved.path)) {
          token.href = buildDocHref(resolved.path, resolved.hash);
        }
      }
    },
  });

  return md.parse(linkedSource);
}
