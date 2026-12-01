import { resolve } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import {
  buildDocHref,
  buildDocLinkIndex,
  linkifyLeafSkillHeadings,
  parseDocPathFromHref,
  renderDocMarkdown,
  resolveRelativeRepoPath,
  toPrincipleSlug,
} from '../src/links.ts';
import { buildCatalog } from '../src/vite-plugin-docs.ts';

const repoRoot = resolve(import.meta.dirname, '..', '..', '..');

describe('links helpers', () => {
  it('converts principle titles to kebab-case slugs preserving hyphens and dropping punctuation', () => {
    expect(toPrincipleSlug('Laziness Protocol')).toBe('laziness-protocol');
    expect(toPrincipleSlug('Outcome-Oriented Execution')).toBe('outcome-oriented-execution');
    expect(toPrincipleSlug('Test Behavior, Not Implementation')).toBe(
      'test-behavior-not-implementation',
    );
  });

  it('parses ?doc= hrefs with and without fragments and rejects unrelated hrefs', () => {
    expect(parseDocPathFromHref('?doc=skills%2Fprinciple-laziness-protocol%2FSKILL.md')).toBe(
      'skills/principle-laziness-protocol/SKILL.md',
    );
    expect(
      parseDocPathFromHref(
        '?doc=docs%2Fguide%2F09-make-it-yours.md#fix-the-environment-with-correct',
      ),
    ).toBe('docs/guide/09-make-it-yours.md');
    expect(parseDocPathFromHref('https://example.com/?doc=foo.md')).toBeNull();
    expect(parseDocPathFromHref('#section')).toBeNull();
    expect(parseDocPathFromHref('?doc=')).toBeNull();
  });

  it('resolves relative .md repo paths and ignores external or non-md targets', () => {
    expect(
      resolveRelativeRepoPath(
        'docs/guide/08-principles.md',
        '../../skills/principle-laziness-protocol/SKILL.md',
      ),
    ).toEqual({
      path: 'skills/principle-laziness-protocol/SKILL.md',
      hash: '',
    });
    expect(
      resolveRelativeRepoPath(
        'docs/guide/08-principles.md',
        './09-make-it-yours.md#fix-the-environment-with-correct',
      ),
    ).toEqual({
      path: 'docs/guide/09-make-it-yours.md',
      hash: '#fix-the-environment-with-correct',
    });
    expect(resolveRelativeRepoPath('README.md', '../../../etc/passwd.md')).toBeNull();
    expect(resolveRelativeRepoPath('README.md', 'https://example.com/a.md')).toBeNull();
    expect(resolveRelativeRepoPath('README.md', './LICENSE')).toBeNull();
  });
});

describe('leaf skill heading linkification and markdown rendering', () => {
  const catalog = buildCatalog(repoRoot);
  const index = buildDocLinkIndex(catalog.manifest.entries);
  const principleEntries = catalog.manifest.entries.filter(
    (entry) => entry.category === 'skills' && entry.skillName?.startsWith('principle-'),
  );

  it('links all 24 leaf principle headings in poteto-mode EN/JA and yu-mode JA', async () => {
    expect(principleEntries).toHaveLength(24);

    const potetoDoc = catalog.docsById.get('skills__poteto-mode__SKILL.md');
    const yuDoc = catalog.docsById.get('skills__yu-mode__SKILL.md');

    expect(potetoDoc?.enRaw).toBeTruthy();
    expect(potetoDoc?.jaRaw).toBeTruthy();

    const targets = [
      { path: 'skills/poteto-mode/SKILL.md', markdown: potetoDoc?.enRaw ?? '' },
      { path: 'skills/poteto-mode/SKILL.md', markdown: potetoDoc?.jaRaw ?? '' },
    ];

    if (yuDoc !== undefined) {
      expect(yuDoc.jaRaw).toBeTruthy();
      targets.push({ path: 'skills/yu-mode/SKILL.md', markdown: yuDoc.jaRaw ?? '' });
    }

    for (const target of targets) {
      const html = await renderDocMarkdown(target.markdown, target.path, index);
      for (const principle of principleEntries) {
        const expectedHref = buildDocHref(principle.path);
        expect(html, `${target.path} missing link to ${principle.path}`).toContain(
          `href="${expectedHref}"`,
        );
      }

      expect(html).toContain(
        `href="${buildDocHref('skills/principle-laziness-protocol/SKILL.md')}">Laziness Protocol</a>.`,
      );
      expect(html).toContain(
        `href="${buildDocHref('skills/principle-sequence-verifiable-units/SKILL.md')}">Sequence Work into Verifiable Units</a>`,
      );
      expect(html).toContain(
        `href="${buildDocHref('skills/principle-test-behavior-not-implementation/SKILL.md')}">Test Behavior, Not Implementation</a>.`,
      );
      expect(html).toContain(
        `href="${buildDocHref('skills/principle-outcome-oriented-execution/SKILL.md')}">Outcome-Oriented Execution</a>.`,
      );
    }
  });

  it('does not linkify ordinary bold bullets, headings inside code fences, or already linked headings', () => {
    const sample = [
      '**Core**',
      '',
      '- **単独・少数の実装・検証委譲**: `invoke_subagent` を使う。',
      '- **[Laziness Protocol](?doc=skills%2Fprinciple-laziness-protocol%2FSKILL.md).** 既存リンク。',
      '',
      '```markdown',
      '- **Laziness Protocol.** コードブロック内は変換しない。',
      '```',
    ].join('\n');

    const linked = linkifyLeafSkillHeadings(sample, index);
    expect(linked).toBe(sample);
  });

  it('rewrites relative .md links inside documents while preserving external links and non-catalog paths', async () => {
    const sample = [
      '- [Laziness](../../skills/principle-laziness-protocol/SKILL.md)',
      '- [Next](./09-make-it-yours.md#fix-the-environment-with-correct)',
      '- [External](https://example.com/guide.md)',
      '- [License](../../LICENSE)',
    ].join('\n');

    const html = await renderDocMarkdown(sample, 'docs/guide/08-principles.md', index);

    expect(html).toContain(`href="${buildDocHref('skills/principle-laziness-protocol/SKILL.md')}"`);
    expect(html).toContain(
      `href="${buildDocHref('docs/guide/09-make-it-yours.md', '#fix-the-environment-with-correct')}"`,
    );
    expect(html).toContain('href="https://example.com/guide.md"');
    expect(html).toContain('href="../../LICENSE"');
  });
});
