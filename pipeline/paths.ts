import { fileURLToPath } from 'node:url';

const root = (relative: string) => fileURLToPath(new URL(`../${relative}`, import.meta.url));

/** Where the pipeline reads and writes. Each source list has its own folder. */
export const PATHS = {
  overrides: root('data/overrides.json'),
  tags: root('extension/tags.json'),
  sources: {
    jlptDir: root('data/sources/jlpt'),
    jitenGlobal: root('data/sources/jiten/frequency_list_global.csv'),
    jitenAnime: root('data/sources/jiten/frequency_list_anime.csv'),
    genki: root('data/sources/genki/jisho.js'),
    jmdictDir: root('data/sources/jmdict'),
    jmdict: root('data/sources/jmdict/jmdict-eng.json'),
  },
};
