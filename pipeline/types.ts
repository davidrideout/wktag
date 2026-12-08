import type { ListInfo } from '../shared/types.ts';

/** One entry of a word list after its adapter has normalised it. */
export interface ListRecord {
  /** The spelling as the list writes it, cleaned: kanji form, or kana for kana-only entries. */
  term: string;
  /** The reading in hiragana. */
  reading: string;
  /** JLPT level (5..1), frequency rank, or earliest lesson. */
  value: number;
}

export interface ListMeta extends ListInfo {
  /** False for lists that must not ship in a public build. */
  redistributable: boolean;
}

export interface WordList {
  meta: ListMeta;
  records: ListRecord[];
}
