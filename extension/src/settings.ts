import { DEFAULT_SETTINGS, type Settings, type TagsFile } from '../../shared/types.ts';

/** Coerce whatever is in storage into valid settings. */
export function sanitizeSettings(raw: Partial<Record<keyof Settings, unknown>> | undefined): Settings {
  const lists = raw?.enabledLists;
  const enabledLists = Array.isArray(lists) ? lists.filter((id): id is string => typeof id === 'string') : null;

  const cutoffs = Array.isArray(raw?.cutoffs)
    ? [...new Set(raw.cutoffs.filter((c): c is number => Number.isInteger(c) && c > 0))].sort((a, b) => a - b)
    : [];

  return {
    enabledLists,
    cutoffs: cutoffs.length > 0 ? cutoffs : DEFAULT_SETTINGS.cutoffs,
    levelCutoff: isLevel(raw?.levelCutoff) ? raw.levelCutoff : DEFAULT_SETTINGS.levelCutoff,
    dim: typeof raw?.dim === 'boolean' ? raw.dim : DEFAULT_SETTINGS.dim,
  };
}

/** JLPT levels run from N1 (hardest) to N5. */
function isLevel(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 5;
}

/** "1000, 2k 5k,10000" -> [1000, 2000, 5000, 10000]; null when nothing usable was typed. */
export function parseCutoffs(text: string): number[] | null {
  const values: number[] = [];
  for (const token of text.split(/[\s,;]+/).filter(Boolean)) {
    const match = /^(\d+(?:\.\d+)?)(k?)$/i.exec(token);
    if (!match) return null;
    const value = Math.round(Number(match[1]) * (match[2] ? 1000 : 1));
    if (value > 0) values.push(value);
  }
  return values.length > 0 ? [...new Set(values)].sort((a, b) => a - b) : null;
}

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.sync.get(['enabledLists', 'cutoffs', 'levelCutoff', 'dim']);
  return sanitizeSettings(stored);
}

export function saveSettings(patch: Partial<Settings>): Promise<void> {
  return chrome.storage.sync.set(patch);
}

export function onSettingsChanged(callback: (settings: Settings) => void): void {
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === 'sync') void loadSettings().then(callback);
  });
}

/** tags.json ships inside the extension; null when it has not been built yet. */
export async function loadTags(): Promise<TagsFile | null> {
  try {
    const response = await fetch(chrome.runtime.getURL('tags.json'));
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export interface PageStats {
  onPicker: boolean;
  tiles: number;
  words: number;
  tagged: number;
  dimmed: number;
  untyped: number;
}

export const STATS_MESSAGE = 'wktag:stats';
