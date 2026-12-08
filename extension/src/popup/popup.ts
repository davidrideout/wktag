import { badgeText, cutoffLabel } from '../../../shared/format.ts';
import type { ListInfo, Settings, TagsFile } from '../../../shared/types.ts';
import { loadSettings, loadTags, parseCutoffs, saveSettings, STATS_MESSAGE, type PageStats } from '../settings.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** A plausible value to show inside each list's sample badge. */
function sampleText(list: ListInfo, settings: Settings): string {
  const value = list.kind === 'level' ? 4 : list.kind === 'membership' ? 7 : (settings.cutoffs[1] ?? settings.cutoffs[0]!);
  return badgeText(list, value, settings.cutoffs) ?? ''; // the sample ignores the level cut-off
}

function renderLists(tags: TagsFile, settings: Settings): void {
  const enabled = (id: string) => settings.enabledLists === null || settings.enabledLists.includes(id);
  const shown = tags.lists.filter((list) => enabled(list.id));
  $('list-summary').textContent =
    shown.length === tags.lists.length ? 'All' : shown.length === 0 ? 'None' : shown.map((l) => l.label).join(', ');

  const options = $('list-options');
  options.replaceChildren();
  for (const list of tags.lists) {
    const option = document.createElement('label');
    option.className = 'option';
    option.title = list.source;

    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = enabled(list.id);
    box.addEventListener('change', () => {
      const next = tags.lists.map((l) => l.id).filter((id) => (id === list.id ? box.checked : enabled(id)));
      settings.enabledLists = next.length === tags.lists.length ? null : next;
      void saveSettings({ enabledLists: settings.enabledLists });
      renderLists(tags, settings);
    });

    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = list.label;

    const sample = document.createElement('span');
    sample.className = 'sample';
    sample.textContent = sampleText(list, settings);
    sample.style.backgroundColor = /^#[0-9a-f]{3,8}$/i.test(list.color) ? list.color : '#555';

    option.append(box, name, sample);
    options.append(option);
  }
}

async function pageStats(): Promise<PageStats | null> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return null;
    return (await chrome.tabs.sendMessage(tab.id, { type: STATS_MESSAGE })) as PageStats;
  } catch {
    return null; // Not a WaniKani tab, or the page loaded before the extension did.
  }
}

async function renderStatus(tags: TagsFile): Promise<void> {
  const lines = [`Data ${tags.version} · ${Object.keys(tags.words).length.toLocaleString('en-US')} words`];
  const stats = await pageStats();
  if (!stats?.onPicker) {
    lines.push('Open the lesson picker to see badges.');
  } else if (stats.tiles === 0) {
    lines.push('This page: 0 tiles found. WaniKani may have changed the picker.');
  } else {
    lines.push(`This page: ${stats.tiles} tiles, ${stats.tagged} of ${stats.words} words tagged`);
    if (stats.untyped > 0) {
      lines.push(`Could not tell vocabulary from kanji on ${stats.untyped} tiles, so those are never dimmed.`);
    }
  }
  $('status').textContent = lines.join('\n');
}

async function main(): Promise<void> {
  const [tags, settings] = await Promise.all([loadTags(), loadSettings()]);

  const cutoffs = $<HTMLInputElement>('cutoffs');
  cutoffs.value = settings.cutoffs.map(cutoffLabel).join(', ');
  cutoffs.addEventListener('change', () => {
    const parsed = parseCutoffs(cutoffs.value);
    cutoffs.setAttribute('aria-invalid', String(parsed === null));
    if (!parsed) return;
    settings.cutoffs = parsed;
    cutoffs.value = parsed.map(cutoffLabel).join(', ');
    void saveSettings({ cutoffs: parsed });
    if (tags) renderLists(tags, settings);
  });

  const levelCutoff = $<HTMLSelectElement>('level-cutoff');
  levelCutoff.value = String(settings.levelCutoff);
  levelCutoff.addEventListener('change', () => {
    settings.levelCutoff = Number(levelCutoff.value);
    void saveSettings({ levelCutoff: settings.levelCutoff });
  });

  const dim = $<HTMLInputElement>('dim');
  dim.checked = settings.dim;
  dim.addEventListener('change', () => void saveSettings({ dim: dim.checked }));

  if (!tags) {
    $('list-summary').textContent = 'No data';
    $('status').textContent = 'tags.json is missing.\nRun `npm run build:data`, then reload the extension.';
    return;
  }
  $('cutoffs-hint').textContent =
    `A rank badge shows the smallest cut-off the word falls under, e.g. 2k. Ranks are stored up to ${cutoffLabel(tags.rankCap)}.`;
  renderLists(tags, settings);
  await renderStatus(tags);
}

void main();
