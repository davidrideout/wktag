// Bundles the extension's TypeScript into extension/dist/.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = (relative) => fileURLToPath(new URL(`../${relative}`, import.meta.url));

await build({
  entryPoints: {
    content: root('extension/src/content/main.ts'),
    popup: root('extension/src/popup/popup.ts'),
  },
  outdir: root('extension/dist'),
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  logLevel: 'info',
});

if (!existsSync(root('extension/tags.json'))) {
  console.warn('\nextension/tags.json does not exist yet: run `npm run build:data` before loading the extension.');
}
