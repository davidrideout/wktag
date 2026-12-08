import { readFile } from 'node:fs/promises';
import { parseCsv } from '../csv.ts';
import { cleanTerm, toHiragana } from '../normalize.ts';
import type { ListMeta, ListRecord, WordList } from '../types.ts';

/**
 * Parse a Jiten frequency CSV. Columns are `Word,Form,Rank`, where Form is the
 * kana reading. Kana and kanji spellings of a word are separate rows with
 * separate ranks.
 */
export function parseJitenCsv(text: string): ListRecord[] {
  const rows = parseCsv(text);
  const header = rows[0]?.map((h) => h.trim().toLowerCase()) ?? [];
  const wordCol = header.indexOf('word');
  const formCol = header.indexOf('form');
  const rankCol = header.indexOf('rank');
  if (wordCol < 0 || formCol < 0 || rankCol < 0) {
    throw new Error(`Unexpected Jiten CSV header: ${rows[0]?.join(',')}`);
  }

  const records: ListRecord[] = [];
  for (const row of rows.slice(1)) {
    const term = cleanTerm(row[wordCol] ?? '');
    const rank = Number(row[rankCol]);
    if (!term || !Number.isInteger(rank) || rank < 1) continue;
    records.push({ term, reading: toHiragana(cleanTerm(row[formCol] || term)), value: rank });
  }
  return records;
}

export async function loadJiten(file: string, meta: Pick<ListMeta, 'id' | 'label' | 'color' | 'source'>): Promise<WordList> {
  return {
    meta: { ...meta, kind: 'rank', redistributable: true },
    records: parseJitenCsv(await readFile(file, 'utf8')),
  };
}
