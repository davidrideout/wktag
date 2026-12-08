// Compiles the word lists into extension/tags.json: every tagged word,
// hardcoded, keyed by spelling. No WaniKani account or API token is involved.
//
//   npm run build:data               personal build, every list
//   npm run build:data -- --public   only lists that may be redistributed
import { readFile, writeFile } from 'node:fs/promises';
import type { TagsFile, WordTags } from '../shared/types.ts';
import { loadGenki } from './adapters/genki.ts';
import { loadJiten } from './adapters/jiten.ts';
import { loadJlpt } from './adapters/jlpt.ts';
import { compileWords, type Overrides } from './compile.ts';
import { loadUsuallyKana } from './jmdict.ts';
import { PATHS } from './paths.ts';
import type { WordList } from './types.ts';

/** Frequency ranks beyond this are not stored; it bounds the size of tags.json. */
export const RANK_CAP = 20000;

async function loadLists(): Promise<WordList[]> {
  const { sources } = PATHS;
  return [
    await loadJlpt(sources.jlptDir),
    await loadJiten(sources.jitenGlobal, {
      id: 'global',
      label: 'Jiten Global',
      color: '#2e7d32',
      source: 'Jiten frequency list, all media types combined (jiten.moe, CC BY-SA 4.0)',
    }),
    await loadJiten(sources.jitenAnime, {
      id: 'anime',
      label: 'Jiten Anime',
      color: '#c2185b',
      source: 'Jiten frequency list, anime subtitles (jiten.moe, CC BY-SA 4.0)',
    }),
    await loadGenki(sources.genki),
  ];
}

/** One word per line, so the file can be read, searched and diffed. */
export function serializeTags(file: TagsFile): string {
  const head = [
    `"version":${JSON.stringify(file.version)}`,
    `"rankCap":${file.rankCap}`,
    `"lists":[\n${file.lists.map((list) => JSON.stringify(list)).join(',\n')}\n]`,
  ];
  const words = Object.entries(file.words).map(
    ([word, tags]: [string, WordTags]) => `${JSON.stringify(word)}:${JSON.stringify(tags)}`,
  );
  return `{\n${head.join(',\n')},\n"words":{\n${words.join(',\n')}\n}\n}\n`;
}

async function main() {
  const publicBuild = process.argv.includes('--public');

  let lists: WordList[];
  let usuallyKana;
  try {
    lists = await loadLists();
    usuallyKana = await loadUsuallyKana(PATHS.sources.jmdict);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(`A source list is missing (${(error as NodeJS.ErrnoException).path}). Run \`npm run fetch:sources\`.`);
    }
    throw error;
  }
  if (publicBuild) lists = lists.filter((list) => list.meta.redistributable);

  const overrides = JSON.parse(await readFile(PATHS.overrides, 'utf8')) as Overrides;
  const words = compileWords(lists, usuallyKana, overrides, RANK_CAP);

  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const file: TagsFile = {
    version: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, // local date
    rankCap: RANK_CAP,
    lists: lists.map(({ meta: { id, kind, label, color, source } }) => ({ id, kind, label, color, source })),
    words,
  };
  const json = serializeTags(file);
  JSON.parse(json); // the hand-rolled layout must still be valid JSON
  await writeFile(PATHS.tags, json);

  const total = Object.keys(words).length;
  console.log(`${publicBuild ? 'Public' : 'Personal'} build ${file.version}: ${total.toLocaleString('en-US')} words`);
  for (const list of lists) {
    const tagged = Object.values(words).filter((tags) => tags[list.meta.id] !== undefined).length;
    console.log(`  ${list.meta.label.padEnd(14)} ${tagged.toLocaleString('en-US').padStart(7)} words`);
  }
  console.log(`Wrote ${PATHS.tags} (${(Buffer.byteLength(json) / 1e6).toFixed(2)} MB)`);
}

// Run only when executed directly, so tests can import serializeTags.
if (import.meta.main) {
  main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
