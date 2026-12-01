import { alignDocuments } from './aligner';
import {
  indexExplanations,
  makeBlockKey,
  readExpandAllPreference,
  writeExpandAllPreference,
  type KeyValueStorage,
} from './explanations';
import {
  buildDocLinkIndex,
  EMPTY_DOC_LINK_INDEX,
  parseDocPathFromHref,
  renderDocMarkdown,
  type DocLinkIndex,
} from './links';
import { safeSetHTML } from './sanitize';
import { parseDocPairData, parseManifestData } from './schema';
import type {
  DocCategory,
  DocPairData,
  DocStatus,
  ManifestData,
  ManifestEntry,
  ParagraphExplanation,
  ThemeMode,
  ViewMode,
} from './types';

type HistoryUpdateMode = 'none' | 'replace' | 'push';

const CATEGORY_LABELS: Record<DocCategory, string> = {
  overview: '概要・運用ドキュメント',
  skills: 'スキル本体 (SKILL.md)',
  'skill-extras': 'スキル補助ファイル (playbooks / references)',
  agents: 'エージェント定義 (agents/)',
  docs: 'ガイド・ハーネス (docs/)',
  automations: 'オートメーション (automations/)',
};

const STATUS_LABELS: Record<DocStatus, string> = {
  translated: '翻訳済み',
  untranslated: '未翻訳',
  'ja-only': 'JA 独自',
};

interface AppState {
  manifest: ManifestData | null;
  docLinkIndex: DocLinkIndex;
  activeDoc: DocPairData | null;
  filter: 'all' | DocStatus;
  query: string;
  viewMode: ViewMode;
  syncScroll: boolean;
  showExplanations: boolean;
  expandAllExplanations: boolean;
  theme: ThemeMode;
}

function getBrowserStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const state: AppState = {
  manifest: null,
  docLinkIndex: EMPTY_DOC_LINK_INDEX,
  activeDoc: null,
  filter: 'all',
  query: '',
  viewMode: 'aligned-rendered',
  syncScroll: true,
  showExplanations: true,
  expandAllExplanations: readExpandAllPreference(getBrowserStorage()),
  theme: 'auto',
};

function requireElement<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (el === null) {
    throw new Error(`Missing required DOM element: ${selector}`);
  }
  return el;
}

const upstreamMetaEl = requireElement<HTMLElement>('#upstream-meta');
const branchSwitcherEl = requireElement<HTMLElement>('#branch-switcher');
const progressTotalEl = requireElement<HTMLElement>('#progress-total');
const progressSkillsEl = requireElement<HTMLElement>('#progress-skills');
const progressBarTotalEl = requireElement<HTMLElement>('#progress-bar-total');
const searchInputEl = requireElement<HTMLInputElement>('#doc-search');
const docNavEl = requireElement<HTMLElement>('#doc-nav');
const activeDocPathEl = requireElement<HTMLElement>('#active-doc-path');
const activeDocStatusEl = requireElement<HTMLElement>('#active-doc-status');
const activeDocParityEl = requireElement<HTMLElement>('#active-doc-parity');
const activeDocTitleEl = requireElement<HTMLElement>('#active-doc-title');
const syncToggleWrapEl = requireElement<HTMLElement>('#sync-toggle-wrap');
const syncScrollCheckboxEl = requireElement<HTMLInputElement>('#sync-scroll-checkbox');
const mainPaneEl = requireElement<HTMLElement>('#main-pane');
const liveToastEl = requireElement<HTMLElement>('#live-toast');
const reviewCanvasEl = requireElement<HTMLElement>('#review-canvas');
const glossaryDialogEl = requireElement<HTMLDialogElement>('#glossary-dialog');
const glossaryBodyEl = requireElement<HTMLElement>('#glossary-body');
const openGlossaryBtn = requireElement<HTMLButtonElement>('#open-glossary-btn');
const closeGlossaryBtn = requireElement<HTMLButtonElement>('#close-glossary-btn');

async function renderMarkdownInto(
  container: Element,
  source: string,
  currentDocPath: string,
): Promise<void> {
  const rendered = await renderDocMarkdown(source, currentDocPath, state.docLinkIndex);
  await safeSetHTML(container, rendered);
}

function getFilteredEntries(manifest: ManifestData): ManifestEntry[] {
  const q = state.query.trim().toLowerCase();
  return manifest.entries.filter((entry) => {
    if (state.filter !== 'all' && entry.status !== state.filter) {
      return false;
    }
    if (q.length > 0) {
      return entry.path.toLowerCase().includes(q) || entry.title.toLowerCase().includes(q);
    }
    return true;
  });
}

function getTargetLabel(): string {
  return state.manifest?.targetRef ?? 'working tree';
}

function renderProgress(manifest: ManifestData): void {
  const { counts } = manifest;
  const translatableTotal = counts.translated + counts.untranslated;
  const pct = translatableTotal > 0 ? Math.round((counts.translated / translatableTotal) * 100) : 0;

  upstreamMetaEl.textContent =
    manifest.targetCommit !== null
      ? `upstream (${manifest.upstreamCommit.slice(0, 7)}) vs ${manifest.targetRef} (${manifest.targetCommit.slice(0, 7)})`
      : `upstream (${manifest.upstreamCommit.slice(0, 7)}) vs ${manifest.targetRef} (${counts.total}件)`;
  progressTotalEl.textContent = `${counts.translated} / ${translatableTotal} (${pct}%)`;
  progressSkillsEl.textContent = `${counts.skillsTranslated} / ${counts.skillsTotal}`;
  progressBarTotalEl.style.inlineSize = `${pct}%`;
}

function renderBranchSwitcher(manifest: ManifestData): void {
  if (manifest.branchLinks.length === 0) {
    branchSwitcherEl.hidden = true;
    branchSwitcherEl.replaceChildren();
    return;
  }

  branchSwitcherEl.hidden = false;
  branchSwitcherEl.replaceChildren();

  for (const link of manifest.branchLinks) {
    const anchor = document.createElement('a');
    anchor.className = 'branch-link';
    if (link.active) {
      anchor.classList.add('is-active');
      anchor.setAttribute('aria-current', 'page');
      anchor.href = link.href;
    } else if (state.activeDoc !== null) {
      const sep = link.href.includes('?') ? '&' : '?';
      anchor.href = `${link.href}${sep}doc=${encodeURIComponent(state.activeDoc.path)}`;
    } else {
      anchor.href = link.href;
    }
    anchor.textContent = link.label;
    branchSwitcherEl.append(anchor);
  }
}

function renderSidebar(manifest: ManifestData): void {
  const filtered = getFilteredEntries(manifest);
  docNavEl.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = '該当するファイルがありません。';
    docNavEl.append(empty);
    return;
  }

  const grouped = new Map<DocCategory, ManifestEntry[]>();
  for (const entry of filtered) {
    const list = grouped.get(entry.category) ?? [];
    list.push(entry);
    grouped.set(entry.category, list);
  }

  for (const [category, items] of grouped) {
    const details = document.createElement('details');
    details.open = true;

    const summary = document.createElement('summary');
    summary.className = 'nav-group-summary';
    const labelSpan = document.createElement('span');
    labelSpan.textContent = CATEGORY_LABELS[category];
    const countSpan = document.createElement('span');
    countSpan.textContent = String(items.length);
    summary.append(labelSpan, countSpan);

    const list = document.createElement('div');
    list.className = 'nav-group-list';

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'doc-item';
      if (state.activeDoc?.id === item.id) {
        btn.classList.add('is-selected');
      }

      const dot = document.createElement('span');
      dot.className = 'status-dot';
      dot.dataset['status'] = item.status;
      dot.title = STATUS_LABELS[item.status];

      const textWrap = document.createElement('span');
      textWrap.className = 'doc-item-text';

      const pathSpan = document.createElement('span');
      pathSpan.className = 'doc-item-path';
      pathSpan.textContent = item.path;

      const titleSpan = document.createElement('span');
      titleSpan.className = 'doc-item-title';
      titleSpan.textContent = item.title;

      textWrap.append(pathSpan, titleSpan);
      btn.append(dot, textWrap);
      if (item.explanationCount > 0) {
        const aiBadge = document.createElement('span');
        aiBadge.className = 'ai-badge';
        aiBadge.textContent = 'AI';
        aiBadge.title = `AI解説あり (${item.explanationCount}段落)`;
        btn.append(aiBadge);
      }
      btn.addEventListener('click', () => {
        void selectDocument(item.id, 'push');
      });

      list.append(btn);
    }

    details.append(summary, list);
    docNavEl.append(details);
  }
}

function buildRawBlock(text: string): HTMLPreElement {
  const pre = document.createElement('pre');
  pre.className = 'raw-block';
  pre.textContent = text;
  return pre;
}

async function renderCellContent(
  cell: HTMLElement,
  content: string | null,
  mode: 'rendered' | 'raw',
  emptyLabel: string,
  currentDocPath: string,
): Promise<void> {
  if (content === null || content.trim().length === 0) {
    cell.classList.add('is-empty');
    cell.textContent = emptyLabel;
    return;
  }
  if (mode === 'raw') {
    cell.append(buildRawBlock(content));
    return;
  }
  cell.classList.add('markdown-body');
  await renderMarkdownInto(cell, content, currentDocPath);
}

function buildFrontmatterCard(
  rows: ReturnType<typeof alignDocuments>['frontmatter'],
): HTMLElement | null {
  if (rows.length === 0) return null;

  const card = document.createElement('section');
  card.className = 'panel-card';

  const header = document.createElement('div');
  header.className = 'panel-card-header';
  header.textContent = 'YAML Frontmatter 対比';

  const table = document.createElement('table');
  table.className = 'fm-table';

  const thead = document.createElement('thead');
  const htr = document.createElement('tr');
  for (const label of ['Key', '原文 (EN / upstream)', `訳文 (JA / ${getTargetLabel()})`]) {
    const th = document.createElement('th');
    th.textContent = label;
    htr.append(th);
  }
  thead.append(htr);

  const tbody = document.createElement('tbody');
  for (const row of rows) {
    const tr = document.createElement('tr');
    if (row.changed) {
      tr.className = 'fm-row-changed';
    }
    const tdKey = document.createElement('td');
    const codeKey = document.createElement('code');
    codeKey.textContent = row.key;
    tdKey.append(codeKey);

    const tdEn = document.createElement('td');
    tdEn.textContent = row.enValue ?? '—';

    const tdJa = document.createElement('td');
    tdJa.textContent = row.jaValue ?? '—';

    tr.append(tdKey, tdEn, tdJa);
    tbody.append(tr);
  }

  table.append(thead, tbody);
  card.append(header, table);
  return card;
}

function buildColumnHeaders(doc: DocPairData): HTMLElement {
  const row = document.createElement('div');
  row.className = 'column-headers';

  const left = document.createElement('div');
  left.className = 'col-label';
  left.textContent =
    doc.enRaw !== null ? '原文 (EN / upstream ブランチ)' : '原文 (upstream に存在しません)';

  const right = document.createElement('div');
  right.className = 'col-label';
  right.textContent = `訳文 (JA / ${getTargetLabel()})`;

  row.append(left, right);
  return row;
}

function buildExplanationToolbar(count: number): HTMLElement {
  const toolbar = document.createElement('div');
  toolbar.className = 'explanation-toolbar';

  const info = document.createElement('div');
  info.className = 'explanation-toolbar-info';
  const tag = document.createElement('span');
  tag.className = 'ai-explanation-tag';
  tag.textContent = 'AI解説・要約';
  const countSpan = document.createElement('span');
  countSpan.className = 'explanation-toolbar-count';
  countSpan.textContent = `${count} 段落に対応`;
  info.append(tag, countSpan);

  const actions = document.createElement('div');
  actions.className = 'explanation-toolbar-actions';

  const toggleAllBtn = document.createElement('button');
  toggleAllBtn.type = 'button';
  toggleAllBtn.className = 'action-btn explanation-toggle-all';
  toggleAllBtn.setAttribute('commandfor', 'review-canvas');
  toggleAllBtn.setAttribute('command', '--toggle-all-explanations');
  toggleAllBtn.setAttribute('aria-expanded', String(state.expandAllExplanations));
  toggleAllBtn.disabled = !state.showExplanations;

  const expandLabel = document.createElement('span');
  expandLabel.className = 'expand';
  expandLabel.textContent = 'AI解説をすべて開く';
  const collapseLabel = document.createElement('span');
  collapseLabel.className = 'collapse';
  collapseLabel.textContent = 'AI解説をすべて閉じる';
  toggleAllBtn.append(expandLabel, collapseLabel);

  const toggleShowLabel = document.createElement('label');
  toggleShowLabel.className = 'sync-toggle';
  const toggleShowInput = document.createElement('input');
  toggleShowInput.type = 'checkbox';
  toggleShowInput.dataset['toggleExplanations'] = 'true';
  toggleShowInput.checked = state.showExplanations;
  const toggleShowText = document.createElement('span');
  toggleShowText.textContent = '解説バーを表示';
  toggleShowLabel.append(toggleShowInput, toggleShowText);

  actions.append(toggleAllBtn, toggleShowLabel);
  toolbar.append(info, actions);
  return toolbar;
}

function buildExplanationCard(label: string, text: string): HTMLElement {
  const item = document.createElement('div');
  item.className = 'ai-explanation-item';
  const labelEl = document.createElement('div');
  labelEl.className = 'ai-explanation-label';
  labelEl.textContent = label;
  const textEl = document.createElement('p');
  textEl.className = 'ai-explanation-text';
  textEl.textContent = text;
  item.append(labelEl, textEl);
  return item;
}

function buildParagraphExplanation(
  explanation: ParagraphExplanation,
  open: boolean,
): HTMLDetailsElement {
  const details = document.createElement('details');
  details.className = 'ai-explanation';
  details.open = open;

  const summary = document.createElement('summary');
  summary.className = 'ai-explanation-summary';
  const tag = document.createElement('span');
  tag.className = 'ai-explanation-tag';
  tag.textContent = 'AI解説';
  const summaryText = document.createElement('span');
  summaryText.className = 'ai-explanation-summary-text';
  summaryText.textContent = explanation.summary;
  summary.append(tag, summaryText);

  const body = document.createElement('div');
  body.className = 'ai-explanation-body';
  const grid = document.createElement('div');
  grid.className = 'ai-explanation-grid';
  grid.append(
    buildExplanationCard('なぜ必要か', explanation.whyNeeded),
    buildExplanationCard('得られるメリット', explanation.benefits),
  );
  body.append(grid);

  if (explanation.translationNote !== null && explanation.translationNote.trim().length > 0) {
    const note = document.createElement('p');
    note.className = 'ai-explanation-note';
    const noteLabel = document.createElement('strong');
    noteLabel.textContent = '原文・訳文のポイント: ';
    note.append(noteLabel, document.createTextNode(explanation.translationNote));
    body.append(note);
  }

  details.append(summary, body);
  return details;
}

function wireScrollSync(leftPane: HTMLElement, rightPane: HTMLElement): void {
  let activeLeader: HTMLElement | null = null;

  const sync = (source: HTMLElement, target: HTMLElement): void => {
    if (!state.syncScroll) return;
    if (activeLeader !== null && activeLeader !== source) return;
    activeLeader = source;
    const sourceMax = source.scrollHeight - source.clientHeight;
    const targetMax = target.scrollHeight - target.clientHeight;
    if (sourceMax > 0 && targetMax > 0) {
      target.scrollTop = (source.scrollTop / sourceMax) * targetMax;
    }
    requestAnimationFrame(() => {
      activeLeader = null;
    });
  };

  leftPane.addEventListener('scroll', () => sync(leftPane, rightPane));
  rightPane.addEventListener('scroll', () => sync(rightPane, leftPane));
}

async function renderActiveDoc(): Promise<void> {
  const doc = state.activeDoc;
  if (doc === null) {
    reviewCanvasEl.replaceChildren();
    return;
  }

  syncToggleWrapEl.hidden = state.viewMode !== 'split-full';
  activeDocPathEl.textContent = doc.path;
  activeDocTitleEl.textContent = doc.title;
  document.title = `${doc.title} | ystack 翻訳レビュー`;
  activeDocStatusEl.dataset['status'] = doc.status;
  activeDocStatusEl.textContent = STATUS_LABELS[doc.status];

  const alignment = alignDocuments(doc.enRaw, doc.jaRaw);
  if (doc.status === 'ja-only') {
    activeDocParityEl.dataset['parity'] = 'match';
    activeDocParityEl.textContent = 'JA独自ドキュメント';
  } else if (alignment.overallStructureMatch) {
    activeDocParityEl.dataset['parity'] = 'match';
    activeDocParityEl.textContent = '構造一致';
  } else {
    activeDocParityEl.dataset['parity'] = 'drift';
    activeDocParityEl.textContent = '構造差分あり';
  }

  const fragment = document.createDocumentFragment();
  const fmCard = buildFrontmatterCard(alignment.frontmatter);
  if (fmCard !== null) {
    fragment.append(fmCard);
  }

  if (state.viewMode === 'split-full') {
    const grid = document.createElement('div');
    grid.className = 'split-full-grid';

    const leftPane = document.createElement('section');
    leftPane.className = 'split-pane';
    const leftHeader = document.createElement('div');
    leftHeader.className = 'panel-card-header';
    leftHeader.textContent = '原文 (EN / upstream)';
    const leftBody = document.createElement('div');
    leftBody.className = 'split-pane-body scrollable markdown-body';
    if (doc.enRaw !== null) {
      await renderMarkdownInto(leftBody, doc.enRaw, doc.path);
    } else {
      leftBody.textContent = 'upstream に存在しません。';
    }
    leftPane.append(leftHeader, leftBody);

    const rightPane = document.createElement('section');
    rightPane.className = 'split-pane';
    const rightHeader = document.createElement('div');
    rightHeader.className = 'panel-card-header';
    rightHeader.textContent = `訳文 (JA / ${getTargetLabel()})`;
    const rightBody = document.createElement('div');
    rightBody.className = 'split-pane-body scrollable markdown-body';
    if (doc.jaRaw !== null) {
      await renderMarkdownInto(rightBody, doc.jaRaw, doc.path);
    } else {
      rightBody.textContent = '作業ツリーに存在しません。';
    }
    rightPane.append(rightHeader, rightBody);

    wireScrollSync(leftBody, rightBody);
    grid.append(leftPane, rightPane);
    fragment.append(grid);
    reviewCanvasEl.replaceChildren(fragment);
    return;
  }

  const renderMode = state.viewMode === 'aligned-raw' ? 'raw' : 'rendered';
  reviewCanvasEl.toggleAttribute('data-hide-explanations', !state.showExplanations);
  const explanationMap = indexExplanations(doc.explanations);
  if (doc.explanations.length > 0) {
    fragment.append(buildExplanationToolbar(doc.explanations.length));
  }
  fragment.append(buildColumnHeaders(doc));

  if (alignment.leadingBanner !== null) {
    const bannerCard = document.createElement('section');
    bannerCard.className = 'section-card';
    const meta = document.createElement('div');
    meta.className = 'section-meta-bar';
    meta.textContent = 'フォーク固有ヘッダー（JA のみ先頭に付与）';
    const row = document.createElement('div');
    row.className = 'aligned-row';
    const leftCell = document.createElement('div');
    leftCell.className = 'aligned-cell is-empty';
    leftCell.textContent = '（upstream 原文には含まれません）';
    const rightCell = document.createElement('div');
    rightCell.className = 'aligned-cell';
    await renderCellContent(rightCell, alignment.leadingBanner, renderMode, '', doc.path);
    row.append(leftCell, rightCell);
    bannerCard.append(meta, row);
    fragment.append(bannerCard);
  }

  for (const section of alignment.sections) {
    const card = document.createElement('section');
    card.className = 'section-card';

    const meta = document.createElement('div');
    meta.className = 'section-meta-bar';
    if (!section.structureMatch && doc.status !== 'ja-only') {
      meta.classList.add('is-drift');
    }
    const leftMeta = document.createElement('span');
    leftMeta.textContent = `セクション #${section.index + 1}`;
    const rightMeta = document.createElement('span');
    rightMeta.textContent =
      doc.status === 'ja-only'
        ? 'JA 独自'
        : (section.driftNote ?? `構造一致 (${section.blocks.length} ブロック)`);
    meta.append(leftMeta, rightMeta);
    card.append(meta);

    if (section.enHeadingRaw !== null || section.jaHeadingRaw !== null) {
      const headingRow = document.createElement('div');
      headingRow.className = 'aligned-row aligned-row-heading';
      const enH = document.createElement('div');
      enH.className = 'aligned-cell';
      await renderCellContent(enH, section.enHeadingRaw, renderMode, '（見出しなし）', doc.path);

      const jaH = document.createElement('div');
      jaH.className = 'aligned-cell';
      await renderCellContent(jaH, section.jaHeadingRaw, renderMode, '（見出しなし）', doc.path);

      headingRow.append(enH, jaH);
      card.append(headingRow);
    }

    for (let blockIndex = 0; blockIndex < section.blocks.length; blockIndex++) {
      const pair = section.blocks[blockIndex];
      if (pair === undefined) continue;

      const row = document.createElement('div');
      row.className = 'aligned-row';
      const enCell = document.createElement('div');
      enCell.className = 'aligned-cell';
      await renderCellContent(enCell, pair.enBlock, renderMode, '（対応ブロックなし）', doc.path);

      const jaCell = document.createElement('div');
      jaCell.className = 'aligned-cell';
      await renderCellContent(jaCell, pair.jaBlock, renderMode, '（対応ブロックなし）', doc.path);

      row.append(enCell, jaCell);

      const explanation = explanationMap.get(makeBlockKey(section.index, blockIndex));
      if (explanation !== undefined) {
        const group = document.createElement('div');
        group.className = 'aligned-block-group';
        group.append(row, buildParagraphExplanation(explanation, state.expandAllExplanations));
        card.append(group);
      } else {
        card.append(row);
      }
    }

    fragment.append(card);
  }

  reviewCanvasEl.replaceChildren(fragment);
}

async function fetchManifest(): Promise<ManifestData> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/manifest.json`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to fetch manifest: HTTP ${res.status}`);
  }
  const raw: unknown = await res.json();
  return parseManifestData(raw);
}

async function fetchDocPair(id: string): Promise<DocPairData> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/docs/${encodeURIComponent(id)}.json`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch document ${id}: HTTP ${res.status}`);
  }
  const raw: unknown = await res.json();
  return parseDocPairData(raw);
}

async function selectDocument(id: string, historyMode: HistoryUpdateMode): Promise<void> {
  const doc = await fetchDocPair(id);
  state.activeDoc = doc;
  if (historyMode !== 'none') {
    const nextUrl = new URL(window.location.href);
    if (nextUrl.searchParams.get('doc') !== doc.path) {
      nextUrl.searchParams.set('doc', doc.path);
      if (historyMode === 'push') {
        window.history.pushState({ docId: doc.id }, '', nextUrl);
      } else {
        window.history.replaceState({ docId: doc.id }, '', nextUrl);
      }
    }
  }
  if (state.manifest !== null) {
    renderBranchSwitcher(state.manifest);
    renderSidebar(state.manifest);
    docNavEl.querySelector<HTMLElement>('.doc-item.is-selected')?.scrollIntoView({
      block: 'nearest',
    });
  }
  await renderActiveDoc();
  mainPaneEl.scrollTop = 0;
}

function chooseInitialEntry(manifest: ManifestData): ManifestEntry | undefined {
  const requestedPath = new URLSearchParams(window.location.search).get('doc');
  if (requestedPath !== null) {
    const matched = manifest.entries.find((e) => e.path === requestedPath);
    if (matched !== undefined) return matched;
  }
  return (
    manifest.entries.find((e) => e.path === 'skills/poteto-mode/SKILL.md') ??
    manifest.entries.find((e) => e.status === 'translated') ??
    manifest.entries[0]
  );
}

function applyTheme(theme: ThemeMode): void {
  state.theme = theme;
  if (theme === 'auto') {
    delete document.documentElement.dataset['theme'];
  } else {
    document.documentElement.dataset['theme'] = theme;
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]')) {
    btn.classList.toggle('is-active', btn.dataset['themeChoice'] === theme);
  }
}

function showToast(message: string): void {
  liveToastEl.textContent = message;
  liveToastEl.hidden = false;
  window.setTimeout(() => {
    liveToastEl.hidden = true;
  }, 3200);
}

function wireEvents(): void {
  searchInputEl.addEventListener('input', () => {
    state.query = searchInputEl.value;
    if (state.manifest !== null) {
      renderSidebar(state.manifest);
    }
  });

  for (const pill of document.querySelectorAll<HTMLButtonElement>('[data-filter]')) {
    pill.addEventListener('click', () => {
      const f = pill.dataset['filter'];
      if (f === 'all' || f === 'translated' || f === 'untranslated' || f === 'ja-only') {
        state.filter = f;
        for (const p of document.querySelectorAll<HTMLButtonElement>('[data-filter]')) {
          p.classList.toggle('is-active', p === pill);
        }
        if (state.manifest !== null) {
          renderSidebar(state.manifest);
        }
      }
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
    btn.addEventListener('click', () => {
      const v = btn.dataset['view'];
      if (v === 'aligned-rendered' || v === 'aligned-raw' || v === 'split-full') {
        state.viewMode = v;
        for (const b of document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
          b.classList.toggle('is-active', b === btn);
        }
        void renderActiveDoc();
      }
    });
  }

  syncScrollCheckboxEl.addEventListener('change', () => {
    state.syncScroll = syncScrollCheckboxEl.checked;
  });

  const syncToggleAllExplanationButton = (): void => {
    const btn = reviewCanvasEl.querySelector<HTMLButtonElement>('.explanation-toggle-all');
    if (btn === null) return;
    const items = reviewCanvasEl.querySelectorAll<HTMLDetailsElement>('details.ai-explanation');
    const allOpen = items.length > 0 && Array.from(items).every((el) => el.open);
    btn.setAttribute('aria-expanded', String(allOpen));
    btn.disabled = !state.showExplanations;
  };

  const toggleAllExplanations = (): void => {
    const btn = reviewCanvasEl.querySelector<HTMLButtonElement>('.explanation-toggle-all');
    if (btn === null) return;
    const expand = btn.getAttribute('aria-expanded') !== 'true';
    state.expandAllExplanations = expand;
    writeExpandAllPreference(getBrowserStorage(), expand);
    for (const details of reviewCanvasEl.querySelectorAll<HTMLDetailsElement>(
      'details.ai-explanation',
    )) {
      details.open = expand;
    }
    btn.setAttribute('aria-expanded', String(expand));
  };

  document.addEventListener(
    'command',
    (ev) => {
      if ('command' in ev && ev.command === '--toggle-all-explanations') {
        toggleAllExplanations();
      }
    },
    { capture: true },
  );

  if (!Object.hasOwn(HTMLButtonElement.prototype, 'commandForElement')) {
    reviewCanvasEl.addEventListener('click', (ev) => {
      if (ev.target instanceof Element && ev.target.closest('.explanation-toggle-all') !== null) {
        toggleAllExplanations();
      }
    });
  }

  document.addEventListener(
    'toggle',
    (ev) => {
      if (ev.target instanceof HTMLDetailsElement && ev.target.matches('details.ai-explanation')) {
        syncToggleAllExplanationButton();
      }
    },
    { capture: true },
  );

  reviewCanvasEl.addEventListener('change', (ev) => {
    if (
      ev.target instanceof HTMLInputElement &&
      ev.target.matches('input[data-toggle-explanations]')
    ) {
      state.showExplanations = ev.target.checked;
      reviewCanvasEl.toggleAttribute('data-hide-explanations', !state.showExplanations);
      syncToggleAllExplanationButton();
    }
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]')) {
    btn.addEventListener('click', () => {
      const t = btn.dataset['themeChoice'];
      if (t === 'auto' || t === 'light' || t === 'dark') {
        applyTheme(t);
      }
    });
  }

  openGlossaryBtn.addEventListener('click', async () => {
    const doc = await fetchDocPair('docs__GLOSSARY.md');
    if (doc.jaRaw !== null) {
      await renderMarkdownInto(glossaryBodyEl, doc.jaRaw, 'docs/GLOSSARY.md');
    }
    glossaryDialogEl.showModal();
  });

  closeGlossaryBtn.addEventListener('click', () => {
    glossaryDialogEl.close();
  });

  glossaryDialogEl.addEventListener('click', (ev) => {
    if (ev.target === glossaryDialogEl) {
      glossaryDialogEl.close();
    }
  });

  const handleInternalDocLinkClick = (ev: MouseEvent): void => {
    if (
      ev.defaultPrevented ||
      ev.button !== 0 ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.shiftKey ||
      ev.altKey
    ) {
      return;
    }
    if (!(ev.target instanceof Element)) {
      return;
    }
    const anchor = ev.target.closest<HTMLAnchorElement>('a[href]');
    if (anchor === null) {
      return;
    }
    const rawHref = anchor.getAttribute('href');
    if (rawHref === null) {
      return;
    }
    const targetPath = parseDocPathFromHref(rawHref);
    if (targetPath === null) {
      return;
    }
    const entry = state.docLinkIndex.byPath.get(targetPath);
    if (entry === undefined) {
      return;
    }
    ev.preventDefault();
    if (glossaryDialogEl.open) {
      glossaryDialogEl.close();
    }
    void selectDocument(entry.id, 'push');
  };

  reviewCanvasEl.addEventListener('click', handleInternalDocLinkClick);
  glossaryBodyEl.addEventListener('click', handleInternalDocLinkClick);

  window.addEventListener('popstate', () => {
    if (state.manifest === null) return;
    const target = chooseInitialEntry(state.manifest);
    if (target !== undefined && target.id !== state.activeDoc?.id) {
      void selectDocument(target.id, 'none');
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === '/' && document.activeElement !== searchInputEl && !glossaryDialogEl.open) {
      ev.preventDefault();
      searchInputEl.focus();
      return;
    }
    if (ev.altKey && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && state.manifest !== null) {
      ev.preventDefault();
      const visible = getFilteredEntries(state.manifest);
      const currentIdx = visible.findIndex((e) => e.id === state.activeDoc?.id);
      if (visible.length === 0) return;
      const nextIdx =
        ev.key === 'ArrowDown'
          ? (currentIdx + 1) % visible.length
          : (currentIdx - 1 + visible.length) % visible.length;
      const target = visible[nextIdx];
      if (target !== undefined) {
        void selectDocument(target.id, 'push');
      }
    }
  });
}

async function init(): Promise<void> {
  wireEvents();
  const manifest = await fetchManifest();
  state.manifest = manifest;
  state.docLinkIndex = buildDocLinkIndex(manifest.entries);
  renderProgress(manifest);
  renderBranchSwitcher(manifest);
  renderSidebar(manifest);

  const initial = chooseInitialEntry(manifest);
  if (initial !== undefined) {
    await selectDocument(initial.id, 'none');
  }

  if (import.meta.hot !== undefined) {
    import.meta.hot.on('ystack:docs-updated', (payload: unknown) => {
      const pathNote =
        typeof payload === 'object' &&
        payload !== null &&
        'path' in payload &&
        typeof payload.path === 'string'
          ? payload.path
          : 'Markdown';
      void (async () => {
        const refreshed = await fetchManifest();
        state.manifest = refreshed;
        state.docLinkIndex = buildDocLinkIndex(refreshed.entries);
        renderProgress(refreshed);
        renderBranchSwitcher(refreshed);
        renderSidebar(refreshed);
        if (state.activeDoc !== null) {
          await selectDocument(state.activeDoc.id, 'none');
        }
        showToast(`更新を検出して再読込しました: ${pathNote}`);
      })();
    });
  }
}

void init().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  reviewCanvasEl.textContent = `エラー: ${message}`;
});
