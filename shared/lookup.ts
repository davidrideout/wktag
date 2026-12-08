import { cleanTerm, toHiragana } from './text.ts';
import type { WordTags } from './types.ts';

function find(words: Record<string, WordTags>, term: string): WordTags | undefined {
  if (Object.hasOwn(words, term)) return words[term];
  const hiragana = toHiragana(term);
  return hiragana !== term && Object.hasOwn(words, hiragana) ? words[hiragana] : undefined;
}

/**
 * Find a word by the characters a picker tile shows.
 *
 *  - The affix marker 〜 and spacing are ignored.
 *  - Kana is matched in either script, so テレビ and てれび are one word.
 *  - A する verb and its noun count as one word: a list that has only 勉強する
 *    still tags 勉強, and the other way round. Where a list has both, the
 *    spelling on the tile wins.
 */
export function lookupWord(words: Record<string, WordTags>, text: string): WordTags | undefined {
  const term = cleanTerm(text);
  if (!term) return undefined;
  const direct = find(words, term);
  const partner = find(words, term.endsWith('する') && term.length > 2 ? term.slice(0, -2) : `${term}する`);
  return direct && partner ? { ...partner, ...direct } : (direct ?? partner);
}
