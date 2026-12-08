// The only script that knows WaniKani's markup (content.css knows how WaniKani
// fades unselected tiles). If the picker changes, fix it here.
//
// Checked against the live picker on 2026-12-07 (fixtures/picker.html copies it):
//
//   div.lesson-picker__subject[data-subject-id][aria-selected]   the tile; faded when unselected
//     span.subject-character.subject-character--vocabulary      (or --kanji, --radical)
//       div.subject-character__content
//         span.subject-character__characters                    badges go inside this
//           span.subject-character__characters-text             the coloured box with the word

export const PICKER_PATH = '/subject-lessons/picker';

export function isPickerPage(location: { pathname: string }): boolean {
  return location.pathname.startsWith(PICKER_PATH);
}

export type TileType = 'vocabulary' | 'kanji' | 'radical' | 'unknown';

export interface Tile {
  element: HTMLElement;
  /** The Japanese text the tile shows; this is what gets looked up. */
  characters: string;
  type: TileType;
}

/** Every item tile under `root`. */
export function findTiles(root: ParentNode): Tile[] {
  const tiles: Tile[] = [];
  for (const element of root.querySelectorAll<HTMLElement>('[data-subject-id]')) {
    tiles.push({ element, characters: charactersText(element), type: tileType(element) });
  }
  return tiles;
}

/** The element that holds a tile's Japanese characters; badges are placed inside it, over its top-right corner. */
export function charactersElement(tile: HTMLElement): HTMLElement {
  const named = tile.querySelector<HTMLElement>('.subject-character__characters');
  if (named) return named;
  // Fallback: walk down the first-child chain, at most three levels.
  let element = tile;
  for (let depth = 0; depth < 3; depth++) {
    const child = element.firstElementChild;
    if (!(child instanceof HTMLElement) || child.classList.contains('wktag-badges')) break;
    element = child;
  }
  return element;
}

/** The tile's characters, without the text of any badges wktag added. */
function charactersText(tile: HTMLElement): string {
  let text = '';
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) text += child.nodeValue ?? '';
      else if (child.nodeType === 1 && !(child as Element).classList.contains('wktag-badges')) walk(child);
    }
  };
  walk(charactersElement(tile));
  return text.trim();
}

/**
 * Vocabulary, kanji or radical, read off class names and data attributes on
 * the tile and its contents. "unknown" when the markup gives no hint; such
 * tiles are still badged but never dimmed.
 */
function tileType(tile: HTMLElement): TileType {
  const hints: string[] = [];
  for (const node of [tile, ...tile.querySelectorAll<HTMLElement>('*')]) {
    hints.push(...node.classList);
    for (const attribute of ['data-subject-type', 'data-type']) {
      const value = node.getAttribute(attribute);
      if (value) hints.push(value);
    }
  }
  const has = (word: string) => hints.some((hint) => hint.toLowerCase().includes(word));
  // "vocabulary" first: it also covers kana_vocabulary.
  return has('vocabulary') ? 'vocabulary' : has('kanji') ? 'kanji' : has('radical') ? 'radical' : 'unknown';
}
