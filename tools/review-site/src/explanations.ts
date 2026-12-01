import type { ParagraphExplanation } from './types';

export const EXPAND_ALL_EXPLANATIONS_KEY = 'ystack-review:expand-all-explanations';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readExpandAllPreference(storage: KeyValueStorage | null): boolean {
  if (storage === null) return false;
  try {
    return storage.getItem(EXPAND_ALL_EXPLANATIONS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeExpandAllPreference(storage: KeyValueStorage | null, expanded: boolean): void {
  if (storage === null) return;
  try {
    storage.setItem(EXPAND_ALL_EXPLANATIONS_KEY, String(expanded));
  } catch {
    return;
  }
}

export function makeBlockKey(sectionIndex: number, blockIndex: number): string {
  return `${sectionIndex}:${blockIndex}`;
}

export function indexExplanations(
  explanations: readonly ParagraphExplanation[],
): ReadonlyMap<string, ParagraphExplanation> {
  const map = new Map<string, ParagraphExplanation>();
  for (const item of explanations) {
    const key = makeBlockKey(item.sectionIndex, item.blockIndex);
    if (map.has(key)) {
      throw new Error(`Duplicate paragraph explanation for block ${key}`);
    }
    map.set(key, item);
  }
  return map;
}
