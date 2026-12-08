import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanTerm, expandVariants, isKana, toHiragana } from '../pipeline/normalize.ts';
import { parseCsv } from '../pipeline/csv.ts';

test('toHiragana converts katakana and keeps everything else', () => {
  assert.equal(toHiragana('テレビ'), 'てれび');
  assert.equal(toHiragana('ビー玉'), 'びー玉');
  assert.equal(toHiragana('おいしい'), 'おいしい');
});

test('isKana is true only for all-kana strings', () => {
  assert.equal(isKana('おいしい'), true);
  assert.equal(isKana('コーヒー'), true);
  assert.equal(isKana('美味しい'), false);
  assert.equal(isKana(''), false);
});

test('cleanTerm strips affix markers, whitespace and width differences', () => {
  assert.equal(cleanTerm('〜人'), '人');
  assert.equal(cleanTerm('～間に'), '間に');
  assert.equal(cleanTerm('ビデオチャット '), 'ビデオチャット');
  assert.equal(cleanTerm('ＬＬ'), 'LL');
});

test('expandVariants handles alternatives, optional parts and inline choices', () => {
  assert.deepEqual(expandVariants('友達／友だち'), ['友達', '友だち']);
  assert.deepEqual(expandVariants('まい(ねん/とし)'), ['まいねん', 'まいとし']);
  assert.deepEqual(expandVariants('じ(ゅ)っぷん'), ['じっぷん', 'じゅっぷん']);
  assert.deepEqual(expandVariants('きれい（な）'), ['きれい', 'きれいな']);
  assert.deepEqual(expandVariants('(しち/なな)'), ['しち', 'なな']);
  assert.deepEqual(expandVariants('～間に'), ['間に']);
});

test('parseCsv handles quotes, embedded commas and a BOM', () => {
  assert.deepEqual(parseCsv('﻿Word,Form,Rank\r\n"a,b","say ""hi""",3\n'), [
    ['Word', 'Form', 'Rank'],
    ['a,b', 'say "hi"', '3'],
  ]);
});
