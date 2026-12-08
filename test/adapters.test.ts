import assert from 'node:assert/strict';
import { test } from 'node:test';
import { earliestLesson, parseGenkiDictionary } from '../pipeline/adapters/genki.ts';
import { parseJitenCsv } from '../pipeline/adapters/jiten.ts';
import { parseJlptBank } from '../pipeline/adapters/jlpt.ts';

test('JLPT bank entries become term, hiragana reading and level', () => {
  const bank = JSON.stringify([
    ['会う', 'freq', { reading: 'あう', frequency: { value: -1, displayValue: 'N5' } }],
    ['テレビ', 'freq', { reading: 'テレビ', frequency: { value: -1, displayValue: 'N5' } }],
    ['相変わらず', 'freq', { reading: 'あいかわらず', frequency: { value: -1, displayValue: 'N1' } }],
    ['bogus', 'freq', { reading: 'x', frequency: { displayValue: 'common' } }],
  ]);
  assert.deepEqual(parseJlptBank(bank), [
    { term: '会う', reading: 'あう', value: 5 },
    { term: 'テレビ', reading: 'てれび', value: 5 },
    { term: '相変わらず', reading: 'あいかわらず', value: 1 },
  ]);
});

test('Jiten CSV rows keep one record per spelling and reading', () => {
  const csv = 'Word,Form,Rank\nおいしい,おいしい,740\n人気,にんき,1461\n人気,ひとけ,34558\nテレビ,テレビ,1593\n,,5\n';
  assert.deepEqual(parseJitenCsv(csv), [
    { term: 'おいしい', reading: 'おいしい', value: 740 },
    { term: '人気', reading: 'にんき', value: 1461 },
    { term: '人気', reading: 'ひとけ', value: 34558 },
    { term: 'テレビ', reading: 'てれび', value: 1593 },
  ]);
});

test('Jiten CSV with an unexpected header is rejected', () => {
  assert.throws(() => parseJitenCsv('Term,Reading\nx,y\n'), /Unexpected Jiten CSV header/);
});

test('earliestLesson picks the lowest lesson across sections', () => {
  assert.equal(earliestLesson('読L9-II, 会L13'), 9);
  assert.equal(earliestLesson('会L1(e)'), 1);
  assert.equal(earliestLesson('会G'), 0);
  assert.equal(earliestLesson('ワークブックL13-2'), 13);
  assert.equal(earliestLesson('巻末'), undefined);
});

test('Genki dictionary entries are parsed without executing the file', () => {
  const js = `
// Dictionary for Genki
/*{
   ja : 'JAPANESE_DEFINITION|FURIGANA(OPTIONAL)',
    l : 'LESSON'
}*/
// { ja : '|', en : '', l : '会L読L-II' },
Genki.jisho = {
  'あ' : [
    { ja : '会う|あう', en : 'to meet; to see (a person)', v : 'u', l : '会L4' },
    { ja : '色々|いろいろ（な）', en : 'various; different kinds of', l : '読L9-II, 会L13' },
    { ja : 'おいしい', en : 'delicious', l : '会L2' },
    { ja : '友達／友だち|ともだち', en : 'friend', l : '会L1' },
    { ja : '毎年|まい(ねん/とし)', en : 'every year', l : '会L10' },
    { ja : "お疲れ様（でした）|おつかれさま（でした）", en : "You must be tired", l : '会L8(e)' },
    { ja : 'スマホ', en : 'smartphone; l : fake', l : '会L2' },
    { ja : '巻末だけ|かんまつだけ', en : 'no lesson number', l : '巻末' },
  ],
};`;
  assert.deepEqual(parseGenkiDictionary(js), [
    { term: '会う', reading: 'あう', value: 4 },
    { term: '色々', reading: 'いろいろ', value: 9 },
    { term: '色々', reading: 'いろいろな', value: 9 },
    { term: 'おいしい', reading: 'おいしい', value: 2 },
    { term: '友達', reading: 'ともだち', value: 1 },
    { term: '友だち', reading: 'ともだち', value: 1 },
    { term: '毎年', reading: 'まいねん', value: 10 },
    { term: '毎年', reading: 'まいとし', value: 10 },
    { term: 'お疲れ様', reading: 'おつかれさま', value: 8 },
    { term: 'お疲れ様でした', reading: 'おつかれさまでした', value: 8 },
    { term: 'スマホ', reading: 'すまほ', value: 2 },
  ]);
});
