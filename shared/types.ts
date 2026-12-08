/** How a list's value is stored, compared and shown. */
export type ListKind = 'level' | 'rank' | 'membership';

/** One word list, as the extension sees it. */
export interface ListInfo {
  id: string;
  kind: ListKind;
  /** Full name, shown in settings and tooltips. */
  label: string;
  /** Badge background, a CSS hex colour. */
  color: string;
  /** Where the data came from, shown in tooltips. */
  source: string;
}

/** list id -> value (JLPT level, frequency rank, or earliest lesson). */
export type WordTags = Record<string, number>;

/**
 * extension/tags.json: every tagged word, hardcoded, keyed by spelling.
 * The extension looks a tile up by the characters it shows; nothing is fetched.
 */
export interface TagsFile {
  version: string;
  /** Frequency ranks beyond this are not stored. */
  rankCap: number;
  lists: ListInfo[];
  words: Record<string, WordTags>;
}

export interface Settings {
  /** List ids to badge; null means every list in tags.json. */
  enabledLists: string[] | null;
  /** Rank cut-offs, ascending. A rank badge shows the smallest one it falls under. */
  cutoffs: number[];
  /** Hardest level that still gets a badge: 3 shows N3, N4 and N5. 1 shows every level. */
  levelCutoff: number;
  /** Dim vocabulary that has no badge from any enabled list. */
  dim: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  enabledLists: null,
  cutoffs: [1000, 2000, 5000, 10000],
  levelCutoff: 1,
  dim: true,
};
