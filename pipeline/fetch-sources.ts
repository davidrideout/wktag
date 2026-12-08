// Downloads the word lists into data/sources/, one folder per source.
// Nothing here needs credentials. Re-run to refresh a list.
import { execFileSync } from 'node:child_process';
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { PATHS } from './paths.ts';

const HEADERS = { 'User-Agent': 'wktag-pipeline' };

async function download(url: string, file: string): Promise<void> {
  const response = await fetch(url, { headers: HEADERS, redirect: 'follow' });
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  await mkdir(dirname(file), { recursive: true });
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(file, bytes);
  console.log(`  ${(bytes.length / 1e6).toFixed(1).padStart(6)} MB  ${file}`);
}

async function fetchJlpt() {
  const base = 'https://raw.githubusercontent.com/stephenmk/yomitan-jlpt-vocab/main/yomitan-jlpt-vocab';
  for (const level of [1, 2, 3, 4, 5]) {
    const name = `term_meta_bank_${level}.json`;
    await download(`${base}/${name}`, join(PATHS.sources.jlptDir, name));
  }
}

async function fetchJiten() {
  // mediaType 1 is Anime; no mediaType is the combined (global) list.
  const base = 'https://api.jiten.moe/api/frequency-list/download?downloadType=csv';
  await download(base, PATHS.sources.jitenGlobal);
  await download(`${base}&mediaType=1`, PATHS.sources.jitenAnime);
}

async function fetchGenki() {
  await download(
    'https://raw.githubusercontent.com/SethClydesdale/genki-study-resources/master/resources/javascript/jisho.js',
    PATHS.sources.genki,
  );
}

async function fetchJmdict() {
  const release = (await (
    await fetch('https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest', { headers: HEADERS })
  ).json()) as { assets?: Array<{ name: string; browser_download_url: string }> };
  const asset = release.assets?.find((a) => /^jmdict-eng-\d[^/]*\.json\.tgz$/.test(a.name));
  if (!asset) throw new Error('Could not find the jmdict-eng .tgz in the latest jmdict-simplified release.');

  const dir = PATHS.sources.jmdictDir;
  const archive = join(dir, 'jmdict-eng.json.tgz');
  await download(asset.browser_download_url, archive);
  execFileSync('tar', ['-xzf', archive, '-C', dir]);
  await rm(archive);

  const extracted = (await readdir(dir)).find((name) => /^jmdict-eng-.*\.json$/.test(name));
  if (!extracted) throw new Error(`The JMdict archive did not contain a jmdict-eng-*.json file (${dir}).`);
  await rename(join(dir, extracted), PATHS.sources.jmdict);
  console.log(`          ${PATHS.sources.jmdict}`);
}

async function main() {
  const steps: Array<[string, () => Promise<void>]> = [
    ['JLPT (stephenmk/yomitan-jlpt-vocab)', fetchJlpt],
    ['Jiten frequency lists', fetchJiten],
    ['Genki 3rd edition dictionary (genki-study-resources)', fetchGenki],
    ['JMdict (scriptin/jmdict-simplified)', fetchJmdict],
  ];
  for (const [label, step] of steps) {
    console.log(label);
    await step();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
