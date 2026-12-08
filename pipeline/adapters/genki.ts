import { readFile } from 'node:fs/promises';
import { expandVariants, isKana, toHiragana } from '../normalize.ts';
import type { ListRecord, WordList } from '../types.ts';

/**
 * Parse the Genki dictionary data file (`jisho.js`) from genki-study-resources.
 * The file is JavaScript; it is read as text and never executed. Entries look like
 *
 *   { ja : '色々|いろいろ（な）', en : 'various', l : '読L9-II, 会L13' }
 *
 * `ja` is `spelling|furigana`, or just kana. `l` lists every place the word
 * appears; the record's value is the earliest lesson among them.
 */
export function parseGenkiDictionary(js: string): ListRecord[] {
  const code = js
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');

  const records: ListRecord[] = [];
  for (const [object] of code.matchAll(/\{[^{}]*\}/g)) {
    const ja = /\bja\s*:\s*(['"])((?:\\.|(?!\1).)*)\1/.exec(object)?.[2];
    // `l` is the last property; take the last match so English text cannot shadow it.
    const lessonTags = [...object.matchAll(/\bl\s*:\s*(['"])((?:\\.|(?!\1).)*)\1/g)].at(-1)?.[2];
    if (!ja || !lessonTags) continue;

    const lesson = earliestLesson(lessonTags);
    if (lesson === undefined) continue;

    const [spelling, furigana] = ja.split('|') as [string, string | undefined];
    const terms = expandVariants(spelling);
    const readings = furigana ? expandVariants(furigana).map(toHiragana) : [];

    if (readings.length === 0) {
      // Kana-only entry: the spelling is its own reading.
      for (const term of terms) {
        if (isKana(term)) records.push({ term, reading: toHiragana(term), value: lesson });
      }
    } else if (terms.length === readings.length) {
      // "友達/友だち|ともだち/ともだち" style: alternatives line up one to one.
      terms.forEach((term, i) => records.push({ term, reading: readings[i]!, value: lesson }));
    } else {
      for (const term of terms) {
        for (const reading of readings) records.push({ term, reading, value: lesson });
      }
    }
  }
  return records;
}

/** "読L9-II, 会L13" -> 9. The greetings section (会G) counts as lesson 0. */
export function earliestLesson(tags: string): number | undefined {
  let earliest: number | undefined;
  for (const tag of tags.split(/[,;]/)) {
    const numbered = /L(\d+)/.exec(tag);
    const lesson = numbered ? Number(numbered[1]) : tag.trim() === '会G' ? 0 : undefined;
    if (lesson !== undefined && (earliest === undefined || lesson < earliest)) earliest = lesson;
  }
  return earliest;
}

export async function loadGenki(file: string): Promise<WordList> {
  return {
    meta: {
      id: 'genki',
      kind: 'membership',
      label: 'Genki',
      color: '#e65100',
      source: 'Genki I & II, 3rd edition, via genki-study-resources (earliest lesson the word appears in)',
      redistributable: false,
    },
    records: parseGenkiDictionary(await readFile(file, 'utf8')),
  };
}
