import { readFile } from 'node:fs/promises';
import { cleanTerm, pairKey, toHiragana } from './normalize.ts';

/**
 * Which kanji spellings are "usually written in kana", according to JMdict.
 *
 * Frequency lists rank おいしい and 美味しい separately. WaniKani teaches the
 * kanji spelling, so its true rank is the kana row's. This index says when that
 * credit is safe: 美味しい/おいしい is marked usually-kana, 刷る/する is not, so
 * 刷る never inherits the rank of する "to do".
 */
export interface UsuallyKana {
  has(kanji: string, reading: string): boolean;
  /** Kanji spellings usually written as this (hiragana) reading. */
  kanjiFor(reading: string): string[];
}

interface JmdictWord {
  kanji: Array<{ text: string }>;
  kana: Array<{ text: string; appliesToKanji: string[] }>;
  sense: Array<{ misc: string[]; appliesToKanji: string[]; appliesToKana: string[] }>;
}

const applies = (scope: string[], text: string) => scope.includes('*') || scope.includes(text);

export function usuallyKanaFromPairs(pairs: Iterable<[kanji: string, reading: string]>): UsuallyKana {
  const keys = new Set<string>();
  const byReading = new Map<string, Set<string>>();
  for (const [kanji, reading] of pairs) {
    keys.add(pairKey(kanji, reading));
    let spellings = byReading.get(reading);
    if (!spellings) byReading.set(reading, (spellings = new Set()));
    spellings.add(kanji);
  }
  return {
    has: (kanji, reading) => keys.has(pairKey(kanji, reading)),
    kanjiFor: (reading) => [...(byReading.get(reading) ?? [])],
  };
}

/** Collect every (kanji spelling, reading) pair that has a sense tagged `uk`. */
export function usuallyKanaPairs(words: JmdictWord[]): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (const word of words) {
    if (word.kanji.length === 0) continue;
    for (const sense of word.sense) {
      if (!sense.misc.includes('uk')) continue;
      for (const kana of word.kana) {
        if (!applies(sense.appliesToKana, kana.text)) continue;
        for (const kanji of word.kanji) {
          if (applies(sense.appliesToKanji, kanji.text) && applies(kana.appliesToKanji, kanji.text)) {
            pairs.push([cleanTerm(kanji.text), toHiragana(cleanTerm(kana.text))]);
          }
        }
      }
    }
  }
  return pairs;
}

/** Load jmdict-simplified's `jmdict-eng` JSON and index its usually-kana pairs. */
export async function loadUsuallyKana(file: string): Promise<UsuallyKana> {
  const { words } = JSON.parse(await readFile(file, 'utf8')) as { words: JmdictWord[] };
  return usuallyKanaFromPairs(usuallyKanaPairs(words));
}
