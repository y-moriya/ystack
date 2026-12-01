import type { ParagraphExplanation } from './types';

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
