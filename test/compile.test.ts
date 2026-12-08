import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookupWord } from '../shared/lookup.ts';
import type { ListKind, TagsFile } from '../shared/types.ts';
import { serializeTags } from '../pipeline/build.ts';
import { compileList, compileWords } from '../pipeline/compile.ts';
import { usuallyKanaFromPairs, usuallyKanaPairs } from '../pipeline/jmdict.ts';
import type { ListRecord, WordList } from '../pipeline/types.ts';

const list = (id: string, kind: ListKind, records: Array<[string, string, number]>): WordList => ({
  meta: { id, kind, label: id, color: '#000000', source: 'test', redistributable: true },
  records: records.map(([term, reading, value]): ListRecord => ({ term, reading, value })),
});

// 美味しい is usually written in kana; 刷る (to print) is not, although it reads する.
const uk = usuallyKanaFromPairs([
  ['美味しい', 'おいしい'],
  ['貴方', 'あなた'],
]);
const noUk = usuallyKanaFromPairs([]);
const CAP = 20000;

const rank = list('global', 'rank', [
  ['おいしい', 'おいしい', 740],
  ['美味しい', 'おいしい', 2637],
  ['する', 'する', 11],
  ['刷る', 'する', 15000],
  ['人気', 'にんき', 1461],
  ['人気', 'ひとけ', 34558],
  ['勉強', 'べんきょう', 781],
  ['テレビ', 'てれび', 1593],
  ['氷山', 'ひょうざん', 44626],
]);

test('a spelling with several readings keeps its best value', () => {
  assert.equal(compileList(rank, noUk, CAP).get('人気'), 1461);
});

test('a usually-kana word is credited with the kana spelling’s rank', () => {
  assert.equal(compileList(rank, uk, CAP).get('美味しい'), 740);
  assert.equal(compileList(rank, noUk, CAP).get('美味しい'), 2637);
});

test('a homophone that is not usually-kana keeps its own rank', () => {
  const values = compileList(rank, uk, CAP);
  assert.equal(values.get('刷る'), 15000);
  assert.equal(values.get('する'), 11);
});

test('kana words are filed under both scripts', () => {
  const values = compileList(rank, noUk, CAP);
  assert.equal(values.get('テレビ'), 1593);
  assert.equal(values.get('てれび'), 1593);
});

test('a kana spelling takes the value of its usually-kana kanji spelling', () => {
  const jlpt = list('jlpt', 'level', [['貴方', 'あなた', 5]]);
  assert.equal(compileList(jlpt, uk, CAP).get('あなた'), 5);
  assert.equal(compileList(jlpt, noUk, CAP).get('あなた'), undefined);
});

test('ranks past the cap are dropped; levels and lessons are not capped', () => {
  assert.equal(compileList(rank, noUk, CAP).has('氷山'), false);
  assert.equal(compileList(rank, noUk, 50000).get('氷山'), 44626);
  const genki = list('genki', 'membership', [['氷山', 'ひょうざん', 23]]);
  assert.equal(compileList(genki, noUk, 10).get('氷山'), 23);
});

test('level lists keep the easiest level, rank lists the lowest rank', () => {
  const jlpt = list('jlpt', 'level', [
    ['金', 'かね', 3],
    ['金', 'きん', 5],
  ]);
  assert.equal(compileList(jlpt, noUk, CAP).get('金'), 5);
  const dup = list('r', 'rank', [
    ['金', 'かね', 900],
    ['金', 'きん', 843],
  ]);
  assert.equal(compileList(dup, noUk, CAP).get('金'), 843);
});

test('compileWords merges lists, sorts words and applies overrides', () => {
  const jlpt = list('jlpt', 'level', [
    ['美味しい', 'おいしい', 5],
    ['刷る', 'する', 2],
  ]);
  const overrides = {
    words: {
      刷る: { global: null, jlpt: 1 }, // remove the rank, pin the level
      謎: { jlpt: 3, nosuchlist: 9 }, // add a word no list has; unknown list ids are ignored
      する: { global: null }, // its only tag removed: the word disappears
    },
  };
  const words = compileWords([jlpt, rank], uk, overrides, CAP);

  assert.deepEqual(words['美味しい'], { jlpt: 5, global: 740 });
  assert.deepEqual(Object.keys(words['美味しい']!), ['jlpt', 'global']); // list order
  assert.deepEqual(words['刷る'], { jlpt: 1 });
  assert.deepEqual(words['謎'], { jlpt: 3 });
  assert.equal('する' in words, false);
  assert.deepEqual(Object.keys(words), [...Object.keys(words)].sort());
});

test('usually-kana pairs respect which kanji and kana a sense applies to', () => {
  const pairs = usuallyKanaPairs([
    {
      kanji: [{ text: '美味しい' }, { text: '旨味しい' }],
      kana: [
        { text: 'おいしい', appliesToKanji: ['*'] },
        { text: 'オイシイ', appliesToKanji: ['美味しい'] },
      ],
      sense: [{ misc: ['uk'], appliesToKanji: ['*'], appliesToKana: ['*'] }],
    },
    {
      kanji: [{ text: '刷る' }],
      kana: [{ text: 'する', appliesToKanji: ['*'] }],
      sense: [{ misc: [], appliesToKanji: ['*'], appliesToKana: ['*'] }],
    },
    {
      kanji: [],
      kana: [{ text: 'する', appliesToKanji: ['*'] }],
      sense: [{ misc: ['uk'], appliesToKanji: ['*'], appliesToKana: ['*'] }],
    },
  ]);
  assert.deepEqual(new Set(pairs.map((p) => p.join('|'))), new Set(['美味しい|おいしい', '旨味しい|おいしい']));
});

test('the words file is valid JSON with one word per line', () => {
  const file: TagsFile = {
    version: '2026-12-06',
    rankCap: CAP,
    lists: [{ id: 'jlpt', kind: 'level', label: 'JLPT', color: '#1976d2', source: 'a "quoted" source' }],
    words: { 人気: { jlpt: 3 }, '美味しい': { jlpt: 5 } },
  };
  const json = serializeTags(file);
  assert.deepEqual(JSON.parse(json), file);
  assert.ok(json.includes('\n"人気":{"jlpt":3},\n"美味しい":{"jlpt":5}\n'));
});

const words = {
  人: { jlpt: 5 },
  てれび: { global: 1593 },
  勉強: { jlpt: 5, global: 781 },
  勉強する: { genki: 3, global: 9000 },
  練習する: { genki: 10 },
};

test('lookup ignores the affix marker and spacing', () => {
  assert.deepEqual(lookupWord(words, '〜人'), { jlpt: 5 });
  assert.deepEqual(lookupWord(words, ' 人 '), { jlpt: 5 });
});

test('lookup matches kana in either script', () => {
  assert.deepEqual(lookupWord(words, 'テレビ'), { global: 1593 });
});

test('a する verb and its noun share tags, and the spelling on the tile wins', () => {
  assert.deepEqual(lookupWord(words, '勉強'), { jlpt: 5, global: 781, genki: 3 });
  assert.deepEqual(lookupWord(words, '勉強する'), { jlpt: 5, global: 9000, genki: 3 });
  assert.deepEqual(lookupWord(words, '練習'), { genki: 10 });
});

test('lookup returns undefined for unknown or empty text, and ignores inherited keys', () => {
  assert.equal(lookupWord(words, '謎'), undefined);
  assert.equal(lookupWord(words, '  '), undefined);
  assert.equal(lookupWord(words, 'constructor'), undefined);
});
