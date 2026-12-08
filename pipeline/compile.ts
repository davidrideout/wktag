import type { ListKind, WordTags } from '../shared/types.ts';
import type { UsuallyKana } from './jmdict.ts';
import { isKana, toHiragana } from './normalize.ts';
import type { WordList } from './types.ts';

/** Of two values on the same list, the one that makes the word matter more. */
export function better(kind: ListKind, a: number, b: number): number {
  // JLPT: N5 (5) is the easiest level. Ranks and lessons: lower comes first.
  return kind === 'level' ? Math.max(a, b) : Math.min(a, b);
}

/**
 * Reduce one list to `spelling -> best value`.
 *
 * The picker shows a spelling and nothing else, so readings are folded away:
 * a spelling with several readings keeps its best value (人気 gets the rank of
 * にんき, not ひとけ). Two credits then move values between spellings of the
 * same word, both gated by JMdict's "usually written in kana" tag:
 *
 *  - a kanji spelling takes the value of its kana spelling
 *    (美味しい takes おいしい's rank; 刷る does not take する's)
 *  - a kana spelling takes the value of its kanji spelling
 *    (あなた takes 貴方's JLPT level)
 *
 * Ranks beyond `rankCap` are dropped.
 */
export function compileList(list: WordList, uk: UsuallyKana, rankCap: number): Map<string, number> {
  const { kind } = list.meta;
  const values = new Map<string, number>();
  const put = (map: Map<string, number>, key: string, value: number) => {
    const current = map.get(key);
    map.set(key, current === undefined ? value : better(kind, current, value));
  };

  /** hiragana reading -> best value among entries the list spells in kana. */
  const kana = new Map<string, number>();
  for (const { term, reading, value } of list.records) {
    put(values, term, value);
    if (isKana(term)) {
      // Kana words are also filed under hiragana, so テレビ and てれび are one key.
      put(values, toHiragana(term), value);
      put(kana, reading, value);
    } else if (uk.has(term, reading)) {
      put(values, reading, value);
    }
  }
  for (const [reading, value] of kana) {
    for (const kanji of uk.kanjiFor(reading)) put(values, kanji, value);
  }

  if (kind === 'rank') {
    for (const [word, rank] of values) if (rank > rankCap) values.delete(word);
  }
  return values;
}

/** Manual corrections, keyed by spelling: a number pins a tag, null removes it. */
export interface Overrides {
  words?: Record<string, Record<string, number | null>>;
}

/** Merge every list into one `spelling -> { list id: value }` table. */
export function compileWords(
  lists: WordList[],
  uk: UsuallyKana,
  overrides: Overrides,
  rankCap: number,
): Record<string, WordTags> {
  const words: Record<string, WordTags> = {};
  for (const list of lists) {
    for (const [word, value] of compileList(list, uk, rankCap)) {
      (words[word] ??= {})[list.meta.id] = value;
    }
  }

  const known = new Set(lists.map((list) => list.meta.id));
  for (const [word, pinned] of Object.entries(overrides.words ?? {})) {
    const tags = (words[word] ??= {});
    for (const [listId, value] of Object.entries(pinned)) {
      if (!known.has(listId)) continue;
      if (value === null) delete tags[listId];
      else tags[listId] = value;
    }
    if (Object.keys(tags).length === 0) delete words[word];
  }

  // Keep each word's tags in list order, and the words themselves sorted, so
  // the generated file is stable from one build to the next.
  const sorted: Record<string, WordTags> = {};
  for (const word of Object.keys(words).sort()) {
    const tags: WordTags = {};
    for (const list of lists) {
      const value = words[word]![list.meta.id];
      if (value !== undefined) tags[list.meta.id] = value;
    }
    sorted[word] = tags;
  }
  return sorted;
}
