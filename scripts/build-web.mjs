import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { spriteNames } from '../sprites/manifest.js';
import { CATS, PACKAGES, usesCuePatterns } from '../game-core.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'dist');
const audioFiles = await readdir(join(root, 'audio'));
const files = [
  'index.html', 'style.css', 'churu.webp', 'hands/teal-grips.webp','sprites/cheese-cues.webp',
  'cats/churu-reactions.webp', 'cats/fever.webp', 'cats/ending-foil-masks.webp',
  'record-art/template.png', 'record-art/cheese.png',
  'fonts/Galmuri11.woff2', 'fonts/Galmuri11-Bold.woff2', 'fonts/OFL.md',
  ...spriteNames.map(name => 'sprites/' + name + '.webp'),
  ...CATS.slice(1).map(cat => 'cats/' + cat.id + '-poses.webp'),
  ...CATS.slice(1).filter(usesCuePatterns).map(cat => 'cats/' + cat.id + '-cues.webp'),
  ...PACKAGES.map(([, name]) => 'bags/' + name + '.webp'),
  ...audioFiles.filter(name => name.endsWith('.wav')).map(name => 'audio/' + name),
];

await rm(out, { recursive: true, force: true });
await mkdir(out);
await Promise.all(files.map(async file => {
  const dest = join(out, file);
  await mkdir(dirname(dest), { recursive: true });
  await cp(join(root, file), dest);
}));
await build({
  absWorkingDir: root,
  entryPoints: ['game.js'],
  outfile: join(out, 'game.js'),
  bundle: true,
  format: 'esm',
  target: ['es2020'],
  minify: true,
});
