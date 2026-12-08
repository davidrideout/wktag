import type { ListInfo, Settings, WordTags } from './types.ts';

/** 1000 -> "1k", 2500 -> "2.5k", 500 -> "500". */
export function cutoffLabel(cutoff: number): string {
  if (cutoff < 1000) return String(cutoff);
  const k = cutoff / 1000;
  return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
}

/**
 * The text inside a badge, or null when the value earns no badge
 * (a rank beyond the largest cut-off, or a level harder than the level cut-off).
 */
export function badgeText(list: ListInfo, value: number, cutoffs: number[], levelCutoff = 1): string | null {
  switch (list.kind) {
    case 'level':
      return value >= levelCutoff ? `N${value}` : null;
    case 'membership':
      return `L${value}`;
    case 'rank': {
      const cutoff = [...cutoffs].sort((a, b) => a - b).find((c) => value <= c);
      return cutoff === undefined ? null : cutoffLabel(cutoff);
    }
  }
}

/** One tooltip line: the tag in full. */
export function describeTag(list: ListInfo, value: number): string {
  switch (list.kind) {
    case 'level':
      return `${list.label}: N${value}`;
    case 'membership':
      return `${list.label}: lesson ${value}`;
    case 'rank':
      return `${list.label}: rank ${value.toLocaleString('en-US')}`;
  }
}

export interface Badge {
  listId: string;
  text: string;
  color: string;
  title: string;
}

/** The badges a word gets under the given settings, in list order. */
export function badgesFor(tags: WordTags, lists: ListInfo[], settings: Settings): Badge[] {
  const badges: Badge[] = [];
  for (const list of lists) {
    if (settings.enabledLists && !settings.enabledLists.includes(list.id)) continue;
    const value = tags[list.id];
    if (value === undefined) continue;
    const text = badgeText(list, value, settings.cutoffs, settings.levelCutoff);
    if (text === null) continue;
    badges.push({ listId: list.id, text, color: list.color, title: describeTag(list, value) });
  }
  return badges;
}
