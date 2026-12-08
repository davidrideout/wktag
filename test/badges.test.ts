import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { DEFAULT_SETTINGS, type Settings, type TagsFile } from '../shared/types.ts';
import { renderAll } from '../extension/src/content/badges.ts';
import { findTiles, isPickerPage } from '../extension/src/content/wk-dom.ts';

const fixture = readFileSync(new URL('../fixtures/picker.html', import.meta.url), 'utf8');

// Words are matched by the characters each tile in fixtures/picker.html shows.
const data: TagsFile = {
  version: 'test',
  rankCap: 20000,
  lists: [
    { id: 'jlpt', kind: 'level', label: 'JLPT', color: '#1976d2', source: 's' },
    { id: 'global', kind: 'rank', label: 'Jiten Global', color: '#2e7d32', source: 's' },
    { id: 'genki', kind: 'membership', label: 'Genki', color: 'javascript:alert(1)', source: 's' },
  ],
  words: {
    美味しい: { jlpt: 5, global: 740, genki: 2 },
    人気: { global: 1461 },
    刷る: { global: 15000 }, // ranked, but past every default cut-off
    味: { jlpt: 4 }, // also the text of the kanji tile, which must stay bare
    てれび: { jlpt: 5 },
  },
};

let dom: JSDOM;
const tile = (id: number) => dom.window.document.querySelector<HTMLElement>(`[data-subject-id="${id}"]`)!;
const badgeTexts = (id: number) => [...tile(id).querySelectorAll('.wktag-badge')].map((b) => b.textContent);
const render = (settings: Settings = DEFAULT_SETTINGS) => renderAll(findTiles(dom.window.document), data, settings);

beforeEach(() => {
  dom = new JSDOM(fixture);
  Object.assign(globalThis, { document: dom.window.document, HTMLElement: dom.window.HTMLElement });
});

test('only the lesson picker path counts as the picker', () => {
  assert.equal(isPickerPage({ pathname: '/subject-lessons/picker' }), true);
  assert.equal(isPickerPage({ pathname: '/dashboard' }), false);
});

test('tiles are found with their characters and type', () => {
  assert.deepEqual(
    findTiles(dom.window.document).map((t) => [t.characters, t.type]),
    [
      ['亅', 'radical'],
      ['味', 'kanji'],
      ['美味しい', 'vocabulary'],
      ['人気', 'vocabulary'],
      ['刷る', 'vocabulary'],
      ['一斉', 'vocabulary'],
      ['テレビ', 'unknown'],
    ],
  );
});

test('words get one badge per list, in list order, inside the box that holds the word', () => {
  const stats = render();
  assert.deepEqual(badgeTexts(301), ['N5', '1k', 'L2']);
  assert.deepEqual(badgeTexts(302), ['2k']);
  assert.deepEqual(stats, { tiles: 7, words: 5, tagged: 3, dimmed: 2, untyped: 1 });

  const characters = tile(301).querySelector('.subject-character__characters')!;
  assert.equal(characters.lastElementChild?.className, 'wktag-badges');
  assert.equal(characters.classList.contains('wktag-host'), true);
  assert.equal(tile(301).querySelector('.subject-character__characters-text')!.textContent, '美味しい');
});

test('only tiles with badges are marked tagged, so only they get the fade fix', () => {
  render();
  assert.equal(tile(301).classList.contains('wktag-tagged'), true);
  assert.equal(tile(303).classList.contains('wktag-tagged'), false); // no badge
  assert.equal(tile(201).classList.contains('wktag-tagged'), false); // kanji

  render({ ...DEFAULT_SETTINGS, enabledLists: [] });
  assert.equal(tile(301).classList.contains('wktag-tagged'), false);
  assert.equal(tile(301).querySelector('.wktag-host'), null);
});

test('the tooltip spells out every tag', () => {
  render();
  assert.equal(
    tile(301).querySelector<HTMLElement>('.wktag-badges')!.title,
    'JLPT: N5\nJiten Global: rank 740\nGenki: lesson 2',
  );
});

test('badge colours come from the list, and an unsafe colour is replaced', () => {
  render();
  const [jlpt, , genki] = [...tile(301).querySelectorAll<HTMLElement>('.wktag-badge')];
  assert.equal(jlpt!.style.backgroundColor, 'rgb(25, 118, 210)');
  assert.equal(genki!.style.backgroundColor, 'rgb(85, 85, 85)');
});

test('untagged vocabulary is dimmed; kanji and radicals are left alone', () => {
  render();
  assert.equal(tile(303).classList.contains('wktag-dim'), true); // rank past every cut-off
  assert.equal(tile(305).classList.contains('wktag-dim'), true); // on no list
  assert.equal(tile(301).classList.contains('wktag-dim'), false);
  for (const id of [101, 201]) {
    assert.equal(tile(id).classList.contains('wktag-dim'), false);
    assert.equal(tile(id).querySelector('.wktag-badges'), null); // 味 is a word too, but this tile is the kanji
    assert.equal(tile(id).hasAttribute('data-wktag'), false);
  }
});

test('a tile of unknown type is badged by its text but never dimmed', () => {
  render();
  assert.deepEqual(badgeTexts(304), ['N5']); // テレビ, matched in hiragana
  assert.equal(tile(304).lastElementChild?.className, 'wktag-badges');

  render({ ...DEFAULT_SETTINGS, enabledLists: [] });
  assert.deepEqual(badgeTexts(304), []);
  assert.equal(tile(304).classList.contains('wktag-dim'), false);
});

test('rendering twice changes nothing the second time', () => {
  render();
  const before = dom.window.document.body.innerHTML;
  let mutations = 0;
  const observer = new dom.window.MutationObserver((records) => (mutations += records.length));
  observer.observe(dom.window.document.body, { childList: true, subtree: true, attributes: true });
  render();
  mutations += observer.takeRecords().length;
  assert.equal(mutations, 0);
  assert.equal(dom.window.document.body.innerHTML, before);
});

test('changing settings redraws: fewer lists, new cut-offs, dimming off', () => {
  render();
  render({ ...DEFAULT_SETTINGS, enabledLists: ['global'], cutoffs: [500, 20000], dim: false });
  assert.deepEqual(badgeTexts(301), ['20k']);
  assert.deepEqual(badgeTexts(303), ['20k']);
  assert.equal(tile(305).classList.contains('wktag-dim'), false);
  assert.equal(tile(301).querySelectorAll('.wktag-badges').length, 1);
});

test('badges removed by a page redraw are put back', () => {
  render();
  tile(302).querySelector('.wktag-badges')!.remove();
  render();
  assert.deepEqual(badgeTexts(302), ['2k']);
});

test('a tile whose word changes in place is redrawn', () => {
  render();
  tile(302).querySelector('.subject-character__characters-text')!.textContent = '美味しい';
  render();
  assert.deepEqual(badgeTexts(302), ['N5', '1k', 'L2']);
});
