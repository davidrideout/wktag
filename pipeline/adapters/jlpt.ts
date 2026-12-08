import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cleanTerm, toHiragana } from '../normalize.ts';
import type { ListRecord, WordList } from '../types.ts';

/**
 * Parse one Yomitan term-meta bank from stephenmk/yomitan-jlpt-vocab.
 * Each entry is `[term, "freq", { reading, frequency: { displayValue: "N5" } }]`.
 */
export function parseJlptBank(json: string): ListRecord[] {
  const records: ListRecord[] = [];
  for (const entry of JSON.parse(json) as unknown[]) {
    if (!Array.isArray(entry)) continue;
    const [term, , meta] = entry as [string, string, { reading?: string; frequency?: { displayValue?: string } }];
    const level = /^N([1-5])$/.exec(meta?.frequency?.displayValue ?? '');
    if (typeof term !== 'string' || !level) continue;
    const cleaned = cleanTerm(term);
    records.push({
      term: cleaned,
      reading: toHiragana(cleanTerm(meta.reading ?? cleaned)),
      value: Number(level[1]),
    });
  }
  return records;
}

export async function loadJlpt(dir: string): Promise<WordList> {
  const records: ListRecord[] = [];
  for (const level of [1, 2, 3, 4, 5]) {
    records.push(...parseJlptBank(await readFile(join(dir, `term_meta_bank_${level}.json`), 'utf8')));
  }
  return {
    meta: {
      id: 'jlpt',
      kind: 'level',
      label: 'JLPT',
      color: '#1976d2',
      source: "Jonathan Waller's JLPT lists via stephenmk/yomitan-jlpt-vocab (unofficial estimate)",
      redistributable: true,
    },
    records,
  };
}
