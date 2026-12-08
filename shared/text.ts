/** Katakana to hiragana; everything else (including the long-vowel mark) is kept. */
export function toHiragana(s: string): string {
  let out = '';
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    out += code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : ch;
  }
  return out;
}

/** True when the string is written entirely in hiragana and/or katakana. */
export function isKana(s: string): boolean {
  return /^[ぁ-ゖァ-ヺー]+$/.test(s);
}

/**
 * Normalise a spelling for comparison: unify full-width forms, and drop the
 * affix marker (〜 / ～) and whitespace that lists and WaniKani add around words.
 */
export function cleanTerm(s: string): string {
  return s.normalize('NFKC').replace(/[〜~\s]/g, '');
}
