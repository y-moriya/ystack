import { resolve } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import {
  alignDocuments,
  extractFrontmatter,
  normalizeNewlines,
  splitLeadingForkBanner,
  splitSections,
} from '../src/aligner.ts';
import { parseDocPairData, parseManifestData } from '../src/schema.ts';
import { buildCatalog } from '../src/vite-plugin-docs.ts';

describe('aligner', () => {
  it('normalizes CRLF and CR line endings to LF', () => {
    expect(normalizeNewlines('a\r\nb\rc\n')).toBe('a\nb\nc\n');
  });

  it('extracts YAML frontmatter and preserves body', () => {
    const sample = [
      '---',
      'name: poteto-mode',
      'description: sample description',
      'disable-model-invocation: true',
      '---',
      '',
      '# Poteto mode',
      '',
      'Hello world.',
    ].join('\n');

    const extracted = extractFrontmatter(sample);
    expect(extracted.fields.get('name')).toBe('poteto-mode');
    expect(extracted.fields.get('description')).toBe('sample description');
    expect(extracted.body.startsWith('# Poteto mode')).toBe(true);
  });

  it('separates JA-only fork banner from README so # pstack aligns', () => {
    const enBody = '# pstack\n\nIntro paragraph.';
    const jaBody = '# ystack (`pstack-ja`)\n\nフォークの説明。\n\n---\n\n# pstack\n\n導入段落。';

    const result = splitLeadingForkBanner(enBody, jaBody);
    expect(result.banner).toContain('# ystack (`pstack-ja`)');
    expect(result.jaRest.startsWith('# pstack')).toBe(true);

    const aligned = alignDocuments(enBody, jaBody);
    expect(aligned.leadingBanner).not.toBeNull();
    expect(aligned.overallStructureMatch).toBe(true);
    expect(aligned.sections[0]?.enHeadingRaw).toBe('# pstack');
    expect(aligned.sections[0]?.jaHeadingRaw).toBe('# pstack');
  });

  it('ignores # comments inside fenced code blocks when splitting sections', () => {
    const md = [
      '# Title',
      '',
      '```bash',
      '# comment inside bash block',
      'echo hi',
      '```',
      '',
      '## Next',
      'Done.',
    ].join('\n');

    const sections = splitSections(md);
    expect(sections).toHaveLength(2);
    expect(sections[0]?.headingText).toBe('Title');
    expect(sections[1]?.headingText).toBe('Next');
  });

  it('flags structural drift when JA drops a block or changes heading level', () => {
    const en = '# Title\n\nPara 1.\n\nPara 2.';
    const ja = '## タイトル\n\n段落1のみ。';

    const aligned = alignDocuments(en, ja);
    expect(aligned.overallStructureMatch).toBe(false);
    expect(aligned.sections[0]?.structureMatch).toBe(false);
    expect(aligned.sections[0]?.driftNote).toContain('見出しレベル不一致');
    expect(aligned.sections[0]?.driftNote).toContain('ブロック数差分');
  });
});

describe('schema boundary parsers', () => {
  it('validates valid manifest and doc pair payloads', () => {
    const manifest = parseManifestData({
      generatedAt: '2026-11-28T00:00:00Z',
      upstreamRef: 'upstream',
      upstreamCommit: '3431628d879a42e1234c54b7d6b111fec9b729b9',
      counts: {
        total: 1,
        translated: 1,
        untranslated: 0,
        jaOnly: 0,
        skillsTotal: 1,
        skillsTranslated: 1,
      },
      entries: [
        {
          id: 'skills__poteto-mode__SKILL.md',
          path: 'skills/poteto-mode/SKILL.md',
          title: 'Poteto mode',
          category: 'skills',
          status: 'translated',
          skillName: 'poteto-mode',
        },
      ],
    });
    expect(manifest.entries).toHaveLength(1);

    const doc = parseDocPairData({
      id: 'skills__poteto-mode__SKILL.md',
      path: 'skills/poteto-mode/SKILL.md',
      title: 'Poteto mode',
      category: 'skills',
      status: 'translated',
      enRaw: '# En',
      jaRaw: '# Ja',
    });
    expect(doc.status).toBe('translated');
  });

  it('rejects malformed payloads', () => {
    expect(() => parseManifestData({ invalid: true })).toThrow();
    expect(() => parseDocPairData(null)).toThrow();
  });
});

describe('git catalog integration', () => {
  it('classifies upstream vs ja working tree accurately including CRLF normalization', () => {
    const repoRoot = resolve(import.meta.dirname, '..', '..', '..');
    const catalog = buildCatalog(repoRoot);

    expect(catalog.manifest.counts.translated).toBeGreaterThanOrEqual(3);
    expect(catalog.manifest.counts.jaOnly).toBeGreaterThanOrEqual(2);
    expect(catalog.manifest.counts.skillsTotal).toBe(59);
    expect(catalog.manifest.counts.skillsTranslated).toBe(59);
    expect(catalog.manifest.counts.untranslated).toBe(0);

    const poteto = catalog.docsById.get('skills__poteto-mode__SKILL.md');
    expect(poteto?.status).toBe('translated');

    const how = catalog.docsById.get('skills__how__SKILL.md');
    expect(how?.status).toBe('translated');

    expect(
      catalog.docsById.has('skills__statechart__scripts__test__corpus__Counter__report.md'),
    ).toBe(false);
  });
});
