# wktag

A Chrome extension that puts tiny coloured badges on WaniKani's lesson picker, so you can see
which vocabulary is worth learning first: JLPT level, frequency rank, and Genki lesson.

| Badge | List | Text inside |
| --- | --- | --- |
| Blue | JLPT (unofficial estimate) | Level, e.g. `N4` |
| Green | Jiten Global frequency | Smallest rank cut-off the word falls under, e.g. `2k` |
| Pink | Jiten Anime frequency | Same, from anime subtitles |
| Orange | Genki I & II, 3rd edition | Earliest lesson, e.g. `L7` |

Badges sit on each word's top-right corner and stay bright when the word is not selected; WaniKani's
fade is applied to the word instead. Vocabulary with no badge is dimmed. Kanji and radicals are never
touched, because they gate levelling.

No WaniKani API token, no account access, no network requests. Every tagged word is hardcoded in
[`extension/tags.json`](extension/tags.json), and the extension matches a tile by the characters it shows.

Design and decisions: <https://claude.ai/artifact/A94mX3dUPoaiQds1GkouqK>

## Install

Needs Node 24 or newer, only to bundle the scripts.

```sh
npm install
npm run build:ext
```

Then in Chrome: `chrome://extensions` → enable **Developer mode** → **Load unpacked** → pick the
`extension/` folder. Open the lesson picker. Click the extension's icon for settings: which tags to
show, which JLPT levels to show (e.g. N3–N5 only), the rank cut-offs, and dimming.

## The words file

`extension/tags.json` has one line per word, keyed by spelling:

```json
"美味しい":{"jlpt":5,"global":740,"anime":506,"genki":2},
```

It holds about 31,000 words: everything on the JLPT and Genki lists, plus every word ranked in the
top 20,000 of either frequency list. It is generated, so change it through the inputs rather than by hand:

| Command | What it does |
| --- | --- |
| `npm run fetch:sources` | Download the lists into `data/sources/` (about 150 MB, git-ignored) |
| `npm run build:data` | Compile the lists into `extension/tags.json` |
| `npm run build:data -- --public` | Same, without lists that may not be redistributed (Genki) |
| `npm run build:ext` | Bundle the extension's TypeScript into `extension/dist/` |
| `npm test` / `npm run typecheck` | Tests and type-check |

After a rebuild, press the reload arrow on the extension's card in `chrome://extensions`.

### Fixing a word

Edit `data/overrides.json`, then run `npm run build:data`. A number pins a value; `null` removes the tag:

```json
{
  "words": {
    "要る": { "global": 3185, "anime": null }
  }
}
```

## How a word gets its tags

The picker shows a spelling and nothing else, so tags are per spelling:

- **Several readings, one spelling.** The spelling keeps its best value. 人気 gets the rank of にんき
  (1,461), not ひとけ (34,558).
- **Kana and kanji spellings.** Frequency lists rank おいしい (740) and 美味しい (2,637) separately.
  Where JMdict marks a kanji spelling as "usually written in kana", it takes the kana spelling's value,
  so 美味しい shows as top-1k. 刷る is not marked that way, so it never inherits する's rank.
- **する verbs.** A する verb and its noun share tags (勉強する and 勉強), with the tile's own spelling winning
  where a list has both.
- **Script and markers.** テレビ and てれび are one word; WaniKani's `〜` affix marker is ignored.

## Layout

```
shared/              types, badge formatting and word lookup used by both halves
pipeline/            build-time: fetcher, one adapter per list, compile.ts, build.ts
data/overrides.json  manual fixes, keyed by word
extension/           manifest, popup, content.css, tags.json (the hardcoded words)
  src/content/       wk-dom.ts is the only script that knows WaniKani's markup (checked 2026-12-07)
  src/popup/         settings
test/                node:test suites; badges are tested against fixtures/picker.html
```

Adding a list: write an adapter that returns `{ meta, records }`, add it to `loadLists()` in
`pipeline/build.ts`, rebuild. It appears in the settings dropdown by itself.

## Not done yet

- **Dimming has no visible effect on unselected words.** WaniKani's own fade (`opacity: .5` on
  `[aria-selected="false"]`) wins over `.wktag-dim`.
- Per-level "N of M vocabulary are tagged" counts, and a "Select tagged" button.

## Data sources

- JLPT: Jonathan Waller's lists (CC BY) via [stephenmk/yomitan-jlpt-vocab](https://github.com/stephenmk/yomitan-jlpt-vocab) (CC BY-SA 4.0)
- Frequency: [Jiten](https://jiten.moe/other) Global and Anime lists (CC BY-SA 4.0)
- Usually-kana tags: JMdict via [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) (EDRDG licence)
- Genki: the dictionary file from [genki-study-resources](https://github.com/SethClydesdale/genki-study-resources).
  The vocabulary belongs to The Japan Times. `extension/tags.json` includes its lesson tags, so run
  `npm run build:data -- --public` before publishing this repository or the extension.
