import { badgesFor } from '../../../shared/format.ts';
import { lookupWord } from '../../../shared/lookup.ts';
import type { Settings, TagsFile } from '../../../shared/types.ts';
import { charactersElement, type Tile } from './wk-dom.ts';

const MARK = 'data-wktag';
const SAFE_COLOR = /^#[0-9a-f]{3,8}$/i;

export type TileState = 'tagged' | 'untagged' | 'skipped';

/**
 * Draw (or redraw) one tile's badges and dimming. Safe to call repeatedly:
 * a tile that already shows the right badges is left untouched, so the
 * MutationObserver that triggers this does not loop on its own changes.
 */
export function renderTile(tile: Tile, data: TagsFile, settings: Settings): TileState {
  const { element } = tile;

  if (tile.type === 'kanji' || tile.type === 'radical' || !tile.characters) {
    // Kanji and radicals gate levelling: never badged, never dimmed.
    if (element.hasAttribute(MARK)) clearTile(element);
    return 'skipped';
  }

  const badges = badgesFor(lookupWord(data.words, tile.characters) ?? {}, data.lists, settings);
  // Only dim what is known to be vocabulary; an unrecognised tile is left bright.
  const dim = settings.dim && tile.type === 'vocabulary' && badges.length === 0;
  const signature = `${tile.characters}|${badges.map((b) => `${b.listId}=${b.text}`).join(',')}|${dim}`;
  const drawn = element.querySelector('.wktag-badges') !== null;

  if (element.getAttribute(MARK) !== signature || drawn !== badges.length > 0) {
    element.querySelectorAll('.wktag-badges').forEach((node) => node.remove());
    if (badges.length > 0) {
      const container = document.createElement('span');
      container.className = 'wktag-badges';
      container.title = badges.map((b) => b.title).join('\n');
      for (const badge of badges) {
        const node = document.createElement('span');
        node.className = 'wktag-badge';
        node.dataset.list = badge.listId;
        node.textContent = badge.text;
        node.style.backgroundColor = SAFE_COLOR.test(badge.color) ? badge.color : '#555';
        container.append(node);
      }
      const host = charactersElement(element);
      host.classList.add('wktag-host');
      host.append(container);
    } else {
      element.querySelectorAll('.wktag-host').forEach((node) => node.classList.remove('wktag-host'));
    }
    element.classList.toggle('wktag-tagged', badges.length > 0);
    element.classList.toggle('wktag-dim', dim);
    element.setAttribute(MARK, signature);
  }
  return badges.length > 0 ? 'tagged' : 'untagged';
}

/** Remove everything wktag added to a tile. */
export function clearTile(element: HTMLElement): void {
  element.querySelectorAll('.wktag-badges').forEach((node) => node.remove());
  element.querySelectorAll('.wktag-host').forEach((node) => node.classList.remove('wktag-host'));
  element.classList.remove('wktag-dim', 'wktag-tagged');
  element.removeAttribute(MARK);
}

export interface RenderStats {
  /** Tiles found on the page. */
  tiles: number;
  /** Tiles treated as words (everything except kanji and radicals). */
  words: number;
  tagged: number;
  dimmed: number;
  /** Word tiles whose type could not be read from the markup. */
  untyped: number;
}

export function renderAll(tiles: Tile[], data: TagsFile, settings: Settings): RenderStats {
  const stats: RenderStats = { tiles: tiles.length, words: 0, tagged: 0, dimmed: 0, untyped: 0 };
  for (const tile of tiles) {
    const state = renderTile(tile, data, settings);
    if (state === 'skipped') continue;
    stats.words++;
    if (tile.type === 'unknown') stats.untyped++;
    if (state === 'tagged') stats.tagged++;
    else if (tile.element.classList.contains('wktag-dim')) stats.dimmed++;
  }
  return stats;
}
