import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { alignDocuments } from '../src/aligner.ts';
import {
  EXPAND_ALL_EXPLANATIONS_KEY,
  indexExplanations,
  makeBlockKey,
  readExpandAllPreference,
  writeExpandAllPreference,
  type KeyValueStorage,
} from '../src/explanations.ts';
import { parseDocExplanationFile } from '../src/schema.ts';
import { buildCatalog, encodeDocId, loadExplanationsByDocPath } from '../src/vite-plugin-docs.ts';

const repoRoot = resolve(import.meta.dirname, '..', '..', '..');
const explanationsDir = resolve(repoRoot, 'tools', 'review-site', 'content', 'explanations');

function isHorizontalRule(block: string | null): boolean {
  if (block === null) return false;
  const trimmed = block.trim();
  return /^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed);
}

describe('explanations helpers', () => {
  it('indexes explanations by section:block and rejects duplicate keys', () => {
    const map = indexExplanations([
      {
        sectionIndex: 0,
        blockIndex: 1,
        summary: '要約サンプル',
        whyNeeded: '理由の説明文です。',
        benefits: 'メリットの説明文です。',
        translationNote: null,
      },
    ]);
    expect(map.get(makeBlockKey(0, 1))?.summary).toBe('要約サンプル');

    expect(() =>
      indexExplanations([
        {
          sectionIndex: 0,
          blockIndex: 1,
          summary: '1つ目',
          whyNeeded: '理由1です。',
          benefits: '利点1です。',
          translationNote: null,
        },
        {
          sectionIndex: 0,
          blockIndex: 1,
          summary: '2つ目',
          whyNeeded: '理由2です。',
          benefits: '利点2です。',
          translationNote: null,
        },
      ]),
    ).toThrow(/Duplicate paragraph explanation/);
  });

  it('persists and restores the expand-all explanations preference safely', () => {
    const store = new Map<string, string>();
    const storage: KeyValueStorage = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        store.set(key, value);
      },
    };

    expect(readExpandAllPreference(storage)).toBe(false);

    writeExpandAllPreference(storage, true);
    expect(store.get(EXPAND_ALL_EXPLANATIONS_KEY)).toBe('true');
    expect(readExpandAllPreference(storage)).toBe(true);

    writeExpandAllPreference(storage, false);
    expect(store.get(EXPAND_ALL_EXPLANATIONS_KEY)).toBe('false');
    expect(readExpandAllPreference(storage)).toBe(false);

    store.set(EXPAND_ALL_EXPLANATIONS_KEY, 'invalid');
    expect(readExpandAllPreference(storage)).toBe(false);

    expect(readExpandAllPreference(null)).toBe(false);
    expect(() => writeExpandAllPreference(null, true)).not.toThrow();

    const throwingStorage: KeyValueStorage = {
      getItem: () => {
        throw new Error('storage blocked');
      },
      setItem: () => {
        throw new Error('storage quota exceeded');
      },
    };
    expect(readExpandAllPreference(throwingStorage)).toBe(false);
    expect(() => writeExpandAllPreference(throwingStorage, true)).not.toThrow();
  });
});

describe('static paragraph explanations catalog integration', () => {
  const catalog = buildCatalog(repoRoot);
  const principleDocs = catalog.manifest.entries.filter(
    (entry) => entry.category === 'skills' && entry.skillName?.startsWith('principle-'),
  );
  const targetPaths = [
    ...principleDocs.map((entry) => entry.path),
    'skills/poteto-mode/SKILL.md',
    'skills/yu-mode/SKILL.md',
    'docs/guide/08-principles.md',
  ];
  const hasYuMode = catalog.docsById.has(encodeDocId('skills/yu-mode/SKILL.md'));
  const activeTargetPaths = hasYuMode
    ? targetPaths
    : targetPaths.filter((p) => p !== 'skills/yu-mode/SKILL.md');

  it('has valid explanation JSON files for all 24 principles and 3 core guides', () => {
    expect(targetPaths).toHaveLength(27);
    expect(existsSync(explanationsDir)).toBe(true);

    const files = readdirSync(explanationsDir).filter((name) => name.endsWith('.json'));
    expect(files.length).toBeGreaterThanOrEqual(27);

    const loaded = loadExplanationsByDocPath(repoRoot);
    for (const docPath of targetPaths) {
      const filePath = resolve(explanationsDir, `${encodeDocId(docPath)}.json`);
      expect(existsSync(filePath), `missing explanation file for ${docPath}`).toBe(true);
      const parsed = parseDocExplanationFile(JSON.parse(readFileSync(filePath, 'utf8')));
      expect(parsed.docPath).toBe(docPath);
      expect(loaded.get(docPath)).toHaveLength(parsed.paragraphs.length);
    }
  });

  it('covers every non-hr aligned block without out-of-range coordinates or unslop violations', () => {
    for (const docPath of activeTargetPaths) {
      const doc = catalog.docsById.get(encodeDocId(docPath));
      expect(doc, `missing doc ${docPath}`).toBeDefined();
      if (doc === undefined) continue;

      const aligned = alignDocuments(doc.enRaw, doc.jaRaw);
      const expectedKeys: string[] = [];
      for (const section of aligned.sections) {
        for (let blockIndex = 0; blockIndex < section.blocks.length; blockIndex++) {
          const pair = section.blocks[blockIndex];
          if (pair === undefined) continue;
          const bothHr =
            (pair.enBlock === null || isHorizontalRule(pair.enBlock)) &&
            (pair.jaBlock === null || isHorizontalRule(pair.jaBlock));
          if (!bothHr) {
            expectedKeys.push(makeBlockKey(section.index, blockIndex));
          }
        }
      }

      const actualKeys = doc.explanations.map((item) =>
        makeBlockKey(item.sectionIndex, item.blockIndex),
      );
      expect(actualKeys, `block coverage mismatch for ${docPath}`).toEqual(expectedKeys);

      for (const item of doc.explanations) {
        expect(item.summary.length).toBeGreaterThanOrEqual(8);
        expect(item.whyNeeded.length).toBeGreaterThanOrEqual(15);
        expect(item.benefits.length).toBeGreaterThanOrEqual(15);
        expect(item.summary).not.toContain('—');
        expect(item.whyNeeded).not.toContain('—');
        expect(item.benefits).not.toContain('—');
        if (item.translationNote !== null) {
          expect(item.translationNote.trim().length).toBeGreaterThan(0);
          expect(item.translationNote).not.toContain('—');
        }
      }
    }
  });

  it('remains compatible with git-ref catalogs including when optional docs are absent', () => {
    const headCatalog = buildCatalog(repoRoot, {
      upstreamRef: 'upstream',
      target: { kind: 'git-ref', ref: 'HEAD', label: 'HEAD' },
      siteVariant: 'ja',
    });

    for (const docPath of activeTargetPaths) {
      const doc = headCatalog.docsById.get(encodeDocId(docPath));
      expect(doc, `missing git-ref doc ${docPath}`).toBeDefined();
      if (doc === undefined) continue;

      const aligned = alignDocuments(doc.enRaw, doc.jaRaw);
      const expectedCount = aligned.sections.reduce((acc, section) => {
        const nonHr = section.blocks.filter(
          (pair) =>
            !(
              (pair.enBlock === null || isHorizontalRule(pair.enBlock)) &&
              (pair.jaBlock === null || isHorizontalRule(pair.jaBlock))
            ),
        );
        return acc + nonHr.length;
      }, 0);

      expect(doc.explanations.length, `git-ref mismatch for ${docPath}`).toBe(expectedCount);
    }
  });
});
