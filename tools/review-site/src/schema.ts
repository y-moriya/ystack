import type {
  BranchLink,
  DocCategory,
  DocExplanationFile,
  DocPairData,
  DocStatus,
  ManifestCounts,
  ManifestData,
  ManifestEntry,
  ParagraphExplanation,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, key: string): string {
  const val = obj[key];
  if (typeof val !== 'string') {
    throw new Error(`Expected string for field "${key}"`);
  }
  return val;
}

function readNullableString(obj: Record<string, unknown>, key: string): string | null {
  const val = obj[key];
  if (val === null) return null;
  if (typeof val !== 'string') {
    throw new Error(`Expected string | null for field "${key}"`);
  }
  return val;
}

function readNumber(obj: Record<string, unknown>, key: string): number {
  const val = obj[key];
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new Error(`Expected finite number for field "${key}"`);
  }
  return val;
}

function readNonNegativeInt(obj: Record<string, unknown>, key: string): number {
  const val = readNumber(obj, key);
  if (!Number.isInteger(val) || val < 0) {
    throw new Error(`Expected non-negative integer for field "${key}"`);
  }
  return val;
}

function readNonEmptyString(obj: Record<string, unknown>, key: string): string {
  const val = readString(obj, key);
  if (val.trim().length === 0) {
    throw new Error(`Expected non-empty string for field "${key}"`);
  }
  return val;
}

export function parseParagraphExplanation(raw: unknown): ParagraphExplanation {
  if (!isRecord(raw)) {
    throw new Error('Expected paragraph explanation object');
  }
  return {
    sectionIndex: readNonNegativeInt(raw, 'sectionIndex'),
    blockIndex: readNonNegativeInt(raw, 'blockIndex'),
    summary: readNonEmptyString(raw, 'summary'),
    whyNeeded: readNonEmptyString(raw, 'whyNeeded'),
    benefits: readNonEmptyString(raw, 'benefits'),
    translationNote: readNullableString(raw, 'translationNote'),
  };
}

export function parseDocExplanationFile(raw: unknown): DocExplanationFile {
  if (!isRecord(raw)) {
    throw new Error('Expected doc explanation file object');
  }
  const paragraphsRaw = raw['paragraphs'];
  if (!Array.isArray(paragraphsRaw)) {
    throw new Error('Expected paragraphs array in doc explanation file');
  }
  return {
    docPath: readNonEmptyString(raw, 'docPath'),
    paragraphs: paragraphsRaw.map(parseParagraphExplanation),
  };
}

function readBoolean(obj: Record<string, unknown>, key: string): boolean {
  const val = obj[key];
  if (typeof val !== 'boolean') {
    throw new Error(`Expected boolean for field "${key}"`);
  }
  return val;
}

function parseBranchLink(raw: unknown): BranchLink {
  if (!isRecord(raw)) {
    throw new Error('Expected branch link object');
  }
  return {
    id: readString(raw, 'id'),
    label: readString(raw, 'label'),
    href: readString(raw, 'href'),
    active: readBoolean(raw, 'active'),
  };
}

function isDocStatus(value: unknown): value is DocStatus {
  return value === 'translated' || value === 'untranslated' || value === 'ja-only';
}

function isDocCategory(value: unknown): value is DocCategory {
  return (
    value === 'overview' ||
    value === 'skills' ||
    value === 'skill-extras' ||
    value === 'agents' ||
    value === 'docs' ||
    value === 'automations'
  );
}

function parseEntry(raw: unknown): ManifestEntry {
  if (!isRecord(raw)) {
    throw new Error('Expected manifest entry object');
  }
  const category = raw['category'];
  if (!isDocCategory(category)) {
    throw new Error('Invalid manifest entry category');
  }
  const status = raw['status'];
  if (!isDocStatus(status)) {
    throw new Error('Invalid manifest entry status');
  }
  return {
    id: readString(raw, 'id'),
    path: readString(raw, 'path'),
    title: readString(raw, 'title'),
    category,
    status,
    skillName: readNullableString(raw, 'skillName'),
    explanationCount: readNonNegativeInt(raw, 'explanationCount'),
  };
}

function parseCounts(raw: unknown): ManifestCounts {
  if (!isRecord(raw)) {
    throw new Error('Expected manifest counts object');
  }
  return {
    total: readNumber(raw, 'total'),
    translated: readNumber(raw, 'translated'),
    untranslated: readNumber(raw, 'untranslated'),
    jaOnly: readNumber(raw, 'jaOnly'),
    skillsTotal: readNumber(raw, 'skillsTotal'),
    skillsTranslated: readNumber(raw, 'skillsTranslated'),
  };
}

export function parseManifestData(raw: unknown): ManifestData {
  if (!isRecord(raw)) {
    throw new Error('Expected manifest object');
  }
  const entriesRaw = raw['entries'];
  if (!Array.isArray(entriesRaw)) {
    throw new Error('Expected manifest entries array');
  }
  const branchLinksRaw = raw['branchLinks'];
  if (!Array.isArray(branchLinksRaw)) {
    throw new Error('Expected manifest branchLinks array');
  }
  return {
    generatedAt: readString(raw, 'generatedAt'),
    upstreamRef: readString(raw, 'upstreamRef'),
    upstreamCommit: readString(raw, 'upstreamCommit'),
    targetRef: readString(raw, 'targetRef'),
    targetCommit: readNullableString(raw, 'targetCommit'),
    branchLinks: branchLinksRaw.map(parseBranchLink),
    counts: parseCounts(raw['counts']),
    entries: entriesRaw.map(parseEntry),
  };
}

export function parseDocPairData(raw: unknown): DocPairData {
  if (!isRecord(raw)) {
    throw new Error('Expected doc pair object');
  }
  const category = raw['category'];
  if (!isDocCategory(category)) {
    throw new Error('Invalid doc pair category');
  }
  const status = raw['status'];
  if (!isDocStatus(status)) {
    throw new Error('Invalid doc pair status');
  }
  const explanationsRaw = raw['explanations'];
  if (!Array.isArray(explanationsRaw)) {
    throw new Error('Expected doc pair explanations array');
  }
  return {
    id: readString(raw, 'id'),
    path: readString(raw, 'path'),
    title: readString(raw, 'title'),
    category,
    status,
    enRaw: readNullableString(raw, 'enRaw'),
    jaRaw: readNullableString(raw, 'jaRaw'),
    explanations: explanationsRaw.map(parseParagraphExplanation),
  };
}
