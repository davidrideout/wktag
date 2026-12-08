import { DEFAULT_SETTINGS, type Settings, type TagsFile } from '../../../shared/types.ts';
import { loadSettings, loadTags, onSettingsChanged, STATS_MESSAGE, type PageStats } from '../settings.ts';
import { renderAll } from './badges.ts';
import { findTiles, isPickerPage } from './wk-dom.ts';

let data: TagsFile | null = null;
let settings: Settings = DEFAULT_SETTINGS;
let loading: Promise<void> | undefined;
const stats: PageStats = { onPicker: false, tiles: 0, words: 0, tagged: 0, dimmed: 0, untyped: 0 };

/** Load tags.json and settings once, the first time the picker is on screen. */
function ensureLoaded(): Promise<void> {
  loading ??= Promise.all([loadTags(), loadSettings()]).then(([tags, stored]) => {
    data = tags;
    settings = stored;
    if (!tags) console.warn('[wktag] tags.json is missing. Run `npm run build:data` and reload the extension.');
  });
  return loading;
}

function render(): void {
  stats.onPicker = isPickerPage(location);
  if (!stats.onPicker || !data) return;
  Object.assign(stats, renderAll(findTiles(document), data, settings));
}

// WaniKani swaps pages without full reloads, and the picker redraws tiles, so
// re-check on navigation events and on any DOM change. Changes are batched with
// a short timer rather than requestAnimationFrame, which does not fire while
// the tab is hidden or not painting.
const DEBOUNCE_MS = 40;
let scheduled = false;
function schedule(): void {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    if (!isPickerPage(location)) {
      stats.onPicker = false;
      return;
    }
    void ensureLoaded().then(render);
  }, DEBOUNCE_MS);
}

for (const event of ['turbo:load', 'turbo:render', 'turbo:frame-load']) {
  document.addEventListener(event, schedule);
}
window.addEventListener('popstate', schedule);
new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });

onSettingsChanged((changed) => {
  settings = changed;
  render();
});

// The popup asks for a health line.
chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message?.type === STATS_MESSAGE) respond(stats);
});

schedule();
