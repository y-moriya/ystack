import type {
  AlignedBlockPair,
  AlignedSection,
  AlignmentResult,
  FrontmatterRow,
  MarkdownSection,
} from './types';

export function normalizeNewlines(text: string): string {
  return text.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
}

export interface ExtractedFrontmatter {
  fields: Map<string, string>;
  body: string;
  rawFrontmatter: string | null;
}

export function extractFrontmatter(markdown: string): ExtractedFrontmatter {
  const normalized = normalizeNewlines(markdown);
  if (!normalized.startsWith('---\n')) {
    return { fields: new Map(), body: normalized, rawFrontmatter: null };
  }

  const closeIndex = normalized.indexOf('\n---\n', 4);
  const eofCloseIndex = normalized.endsWith('\n---') ? normalized.length - 4 : -1;
  const endMarker = closeIndex !== -1 ? closeIndex : eofCloseIndex;

  if (endMarker === -1) {
    return { fields: new Map(), body: normalized, rawFrontmatter: null };
  }

  const rawFm = normalized.slice(4, endMarker);
  const body = closeIndex !== -1 ? normalized.slice(closeIndex + 5).replace(/^\n+/, '') : '';

  const fields = new Map<string, string>();
  const lines = rawFm.split('\n');
  let currentKey: string | null = null;
  let currentLines: string[] = [];

  for (const line of lines) {
    const keyMatch = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (keyMatch !== null && keyMatch[1] !== undefined) {
      if (currentKey !== null) {
        fields.set(currentKey, currentLines.join('\n').trim());
      }
      currentKey = keyMatch[1];
      currentLines = [keyMatch[2] ?? ''];
    } else if (currentKey !== null) {
      currentLines.push(line.replace(/^\s{2}/, ''));
    }
  }
  if (currentKey !== null) {
    fields.set(currentKey, currentLines.join('\n').trim());
  }

  return { fields, body, rawFrontmatter: rawFm };
}

export function splitLeadingForkBanner(
  enBody: string,
  jaBody: string,
): { banner: string | null; jaRest: string } {
  const enFirstHeading = /^(#\s+.+)$/m.exec(enBody)?.[1]?.trim();
  if (!enFirstHeading || jaBody.trimStart().startsWith(enFirstHeading)) {
    return { banner: null, jaRest: jaBody };
  }

  const marker = `\n---\n\n${enFirstHeading}`;
  const markerIdx = jaBody.indexOf(marker);
  if (markerIdx !== -1) {
    return {
      banner: jaBody.slice(0, markerIdx).trim(),
      jaRest: jaBody.slice(markerIdx + '\n---\n\n'.length),
    };
  }

  const compactMarker = `\n---\n${enFirstHeading}`;
  const compactIdx = jaBody.indexOf(compactMarker);
  if (compactIdx !== -1) {
    return {
      banner: jaBody.slice(0, compactIdx).trim(),
      jaRest: jaBody.slice(compactIdx + '\n---\n'.length),
    };
  }

  return { banner: null, jaRest: jaBody };
}

function isFenceToggle(line: string, activeFence: string | null): string | null {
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

export function splitBlocks(sectionBody: string): string[] {
  const lines = normalizeNewlines(sectionBody).split('\n');
  const blocks: string[] = [];
  let buffer: string[] = [];
  let activeFence: string | null = null;
  let inDetails = false;

  const flush = (): void => {
    const joined = buffer.join('\n').trim();
    if (joined.length > 0) {
      blocks.push(joined);
    }
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    const nextFence = isFenceToggle(line, activeFence);
    if (activeFence !== null || nextFence !== null) {
      if (activeFence === null && buffer.length > 0) {
        flush();
      }
      buffer.push(line);
      activeFence = nextFence;
      if (activeFence === null) {
        flush();
      }
      continue;
    }

    if (!inDetails && trimmed.startsWith('<details')) {
      flush();
      inDetails = true;
      buffer.push(line);
      if (trimmed.includes('</details>')) {
        inDetails = false;
        flush();
      }
      continue;
    }

    if (inDetails) {
      buffer.push(line);
      if (trimmed.includes('</details>')) {
        inDetails = false;
        flush();
      }
      continue;
    }

    if (trimmed.length === 0) {
      flush();
      continue;
    }

    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      flush();
      blocks.push(trimmed);
      continue;
    }

    buffer.push(line);
  }

  flush();
  return blocks;
}

export function splitSections(body: string): MarkdownSection[] {
  const lines = normalizeNewlines(body).split('\n');
  const sections: MarkdownSection[] = [];
  let currentLevel = 0;
  let currentText = '';
  let currentRaw = '';
  let bodyLines: string[] = [];
  let activeFence: string | null = null;

  const pushCurrent = (): void => {
    const joined = bodyLines.join('\n').trim();
    const blocks = joined.length > 0 ? splitBlocks(joined) : [];
    if (currentRaw.length > 0 || blocks.length > 0) {
      sections.push({
        headingLevel: currentLevel,
        headingText: currentText,
        headingRaw: currentRaw,
        blocks,
      });
    }
  };

  for (const line of lines) {
    const nextFence = isFenceToggle(line, activeFence);
    if (activeFence === null && nextFence === null) {
      const headingMatch = /^(#{1,4})\s+(.+?)\s*$/.exec(line);
      if (headingMatch !== null && headingMatch[1] !== undefined && headingMatch[2] !== undefined) {
        pushCurrent();
        currentLevel = headingMatch[1].length;
        currentText = headingMatch[2];
        currentRaw = line;
        bodyLines = [];
        continue;
      }
    }
    activeFence = nextFence;
    bodyLines.push(line);
  }

  pushCurrent();
  return sections;
}

function buildFrontmatterRows(
  enFields: Map<string, string>,
  jaFields: Map<string, string>,
): FrontmatterRow[] {
  const keys: string[] = [];
  for (const k of enFields.keys()) {
    keys.push(k);
  }
  for (const k of jaFields.keys()) {
    if (!enFields.has(k)) {
      keys.push(k);
    }
  }

  return keys.map((key) => {
    const enValue = enFields.get(key) ?? null;
    const jaValue = jaFields.get(key) ?? null;
    return {
      key,
      enValue,
      jaValue,
      changed: enValue !== jaValue,
    };
  });
}

export function alignDocuments(enRaw: string | null, jaRaw: string | null): AlignmentResult {
  const enExtracted = enRaw !== null ? extractFrontmatter(enRaw) : null;
  const jaExtracted = jaRaw !== null ? extractFrontmatter(jaRaw) : null;

  const frontmatter = buildFrontmatterRows(
    enExtracted?.fields ?? new Map(),
    jaExtracted?.fields ?? new Map(),
  );

  const enBody = enExtracted?.body ?? '';
  let jaBody = jaExtracted?.body ?? '';
  let leadingBanner: string | null = null;

  if (enExtracted !== null && jaExtracted !== null) {
    const split = splitLeadingForkBanner(enBody, jaBody);
    leadingBanner = split.banner;
    jaBody = split.jaRest;
  }

  const enSections = enExtracted !== null ? splitSections(enBody) : [];
  const jaSections = jaExtracted !== null ? splitSections(jaBody) : [];
  const sectionCount = Math.max(enSections.length, jaSections.length);

  const sections: AlignedSection[] = [];
  let overallStructureMatch = true;

  for (let i = 0; i < sectionCount; i++) {
    const enSec = enSections[i];
    const jaSec = jaSections[i];

    const enBlocks = enSec?.blocks ?? [];
    const jaBlocks = jaSec?.blocks ?? [];
    const blockCount = Math.max(enBlocks.length, jaBlocks.length);
    const pairs: AlignedBlockPair[] = [];

    for (let b = 0; b < blockCount; b++) {
      pairs.push({
        enBlock: enBlocks[b] ?? null,
        jaBlock: jaBlocks[b] ?? null,
      });
    }

    const notes: string[] = [];
    if (enSec === undefined && jaSec !== undefined) {
      notes.push('JA のみ存在するセクション');
    } else if (enSec !== undefined && jaSec === undefined) {
      notes.push('EN のみ存在するセクション');
    } else if (enSec !== undefined && jaSec !== undefined) {
      if (enSec.headingLevel !== jaSec.headingLevel) {
        notes.push(`見出しレベル不一致 (EN: h${enSec.headingLevel} / JA: h${jaSec.headingLevel})`);
      }
      if (enBlocks.length !== jaBlocks.length) {
        notes.push(`ブロック数差分 (EN: ${enBlocks.length} / JA: ${jaBlocks.length})`);
      }
    }

    const structureMatch = notes.length === 0;
    if (!structureMatch) {
      overallStructureMatch = false;
    }

    sections.push({
      index: i,
      enHeadingRaw: enSec?.headingRaw ?? null,
      jaHeadingRaw: jaSec?.headingRaw ?? null,
      enHeadingLevel: enSec?.headingLevel ?? null,
      jaHeadingLevel: jaSec?.headingLevel ?? null,
      blocks: pairs,
      structureMatch,
      driftNote: notes.length > 0 ? notes.join(' / ') : null,
    });
  }

  return {
    frontmatter,
    leadingBanner,
    sections,
    overallStructureMatch,
  };
}
