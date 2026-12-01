export type DocStatus = 'translated' | 'untranslated' | 'ja-only';

export type DocCategory =
  | 'overview'
  | 'skills'
  | 'skill-extras'
  | 'agents'
  | 'docs'
  | 'automations';

export type ViewMode = 'aligned-rendered' | 'aligned-raw' | 'split-full';

export type ThemeMode = 'auto' | 'light' | 'dark';

export interface ParagraphExplanation {
  sectionIndex: number;
  blockIndex: number;
  summary: string;
  whyNeeded: string;
  benefits: string;
  translationNote: string | null;
}

export interface DocExplanationFile {
  docPath: string;
  paragraphs: ParagraphExplanation[];
}

export interface ManifestEntry {
  id: string;
  path: string;
  title: string;
  category: DocCategory;
  status: DocStatus;
  skillName: string | null;
  explanationCount: number;
}

export interface ManifestCounts {
  total: number;
  translated: number;
  untranslated: number;
  jaOnly: number;
  skillsTotal: number;
  skillsTranslated: number;
}

export interface BranchLink {
  id: string;
  label: string;
  href: string;
  active: boolean;
}

export interface ManifestData {
  generatedAt: string;
  upstreamRef: string;
  upstreamCommit: string;
  targetRef: string;
  targetCommit: string | null;
  branchLinks: BranchLink[];
  counts: ManifestCounts;
  entries: ManifestEntry[];
}

export interface DocPairData {
  id: string;
  path: string;
  title: string;
  category: DocCategory;
  status: DocStatus;
  enRaw: string | null;
  jaRaw: string | null;
  explanations: ParagraphExplanation[];
}

export interface FrontmatterRow {
  key: string;
  enValue: string | null;
  jaValue: string | null;
  changed: boolean;
}

export interface MarkdownSection {
  headingLevel: number;
  headingText: string;
  headingRaw: string;
  blocks: string[];
}

export interface AlignedBlockPair {
  enBlock: string | null;
  jaBlock: string | null;
}

export interface AlignedSection {
  index: number;
  enHeadingRaw: string | null;
  jaHeadingRaw: string | null;
  enHeadingLevel: number | null;
  jaHeadingLevel: number | null;
  blocks: AlignedBlockPair[];
  structureMatch: boolean;
  driftNote: string | null;
}

export interface AlignmentResult {
  frontmatter: FrontmatterRow[];
  leadingBanner: string | null;
  sections: AlignedSection[];
  overallStructureMatch: boolean;
}
