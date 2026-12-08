import assert from 'node:assert/strict';
import { test } from 'node:test';
import { badgesFor, badgeText, cutoffLabel, describeTag } from '../shared/format.ts';
import { DEFAULT_SETTINGS, type ListInfo } from '../shared/types.ts';
import { parseCutoffs, sanitizeSettings } from '../extension/src/settings.ts';

const jlpt: ListInfo = { id: 'jlpt', kind: 'level', label: 'JLPT', color: '#1976d2', source: 's' };
const global: ListInfo = { id: 'global', kind: 'rank', label: 'Jiten Global', color: '#2e7d32', source: 's' };
const genki: ListInfo = { id: 'genki', kind: 'membership', label: 'Genki', color: '#e65100', source: 's' };
const lists = [jlpt, global, genki];
const cutoffs = [1000, 2000, 5000, 10000];

test('cutoffLabel shortens thousands', () => {
  assert.equal(cutoffLabel(1000), '1k');
  assert.equal(cutoffLabel(2500), '2.5k');
  assert.equal(cutoffLabel(500), '500');
});

test('badge text per kind of list', () => {
  assert.equal(badgeText(jlpt, 4, cutoffs), 'N4');
  assert.equal(badgeText(genki, 7, cutoffs), 'L7');
  assert.equal(badgeText(global, 1, cutoffs), '1k');
  assert.equal(badgeText(global, 1000, cutoffs), '1k');
  assert.equal(badgeText(global, 1001, cutoffs), '2k');
  assert.equal(badgeText(global, 10000, cutoffs), '10k');
  assert.equal(badgeText(global, 10001, cutoffs), null);
  assert.equal(badgeText(global, 1500, [5000, 2000]), '2k'); // order of cut-offs does not matter
});

test('describeTag spells the tag out for the tooltip', () => {
  assert.equal(describeTag(jlpt, 4), 'JLPT: N4');
  assert.equal(describeTag(global, 1843), 'Jiten Global: rank 1,843');
  assert.equal(describeTag(genki, 7), 'Genki: lesson 7');
});

test('badgesFor keeps list order and honours the enabled lists', () => {
  const tags = { genki: 3, jlpt: 5, global: 412 };
  assert.deepEqual(
    badgesFor(tags, lists, DEFAULT_SETTINGS).map((b) => b.text),
    ['N5', '1k', 'L3'],
  );
  assert.deepEqual(
    badgesFor(tags, lists, { ...DEFAULT_SETTINGS, enabledLists: ['genki', 'jlpt'] }).map((b) => b.text),
    ['N5', 'L3'],
  );
  assert.deepEqual(badgesFor(tags, lists, { ...DEFAULT_SETTINGS, enabledLists: [] }), []);
});

test('the level cut-off hides harder JLPT levels and nothing else', () => {
  assert.equal(badgeText(jlpt, 3, cutoffs, 3), 'N3');
  assert.equal(badgeText(jlpt, 2, cutoffs, 3), null);
  const settings = { ...DEFAULT_SETTINGS, levelCutoff: 3 };
  assert.deepEqual(badgesFor({ jlpt: 1, global: 412, genki: 3 }, lists, settings).map((b) => b.text), ['1k', 'L3']);
  assert.deepEqual(badgesFor({ jlpt: 4 }, lists, settings).map((b) => b.text), ['N4']);
  assert.deepEqual(badgesFor({ jlpt: 2 }, lists, settings), []); // nothing left, so the word counts as untagged
});

test('sanitizeSettings keeps only a real JLPT level as the level cut-off', () => {
  assert.equal(sanitizeSettings({ levelCutoff: 3 }).levelCutoff, 3);
  for (const bad of [0, 6, 2.5, '3', null]) assert.equal(sanitizeSettings({ levelCutoff: bad }).levelCutoff, 1);
});

test('a rank past the largest cut-off earns no badge', () => {
  assert.deepEqual(badgesFor({ global: 34558 }, lists, DEFAULT_SETTINGS), []);
});

test('sanitizeSettings falls back to defaults for missing or bad values', () => {
  assert.deepEqual(sanitizeSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings({ enabledLists: ['jlpt', 7], cutoffs: [5000, 'x', 1000, 1000, -2], dim: 'yes' }), {
    enabledLists: ['jlpt'],
    cutoffs: [1000, 5000],
    levelCutoff: 1,
    dim: true,
  });
  assert.deepEqual(sanitizeSettings({ cutoffs: [], dim: false }), { ...DEFAULT_SETTINGS, dim: false });
});

test('parseCutoffs accepts plain numbers and k suffixes', () => {
  assert.deepEqual(parseCutoffs('1000, 2k 5K;10000'), [1000, 2000, 5000, 10000]);
  assert.deepEqual(parseCutoffs('2.5k, 1k, 1000'), [1000, 2500]);
  assert.equal(parseCutoffs('lots'), null);
  assert.equal(parseCutoffs('  '), null);
});
