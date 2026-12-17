import { cp, mkdir, readdir, readFile, rm, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import {buildAdBridge} from './build-ad-bridge.mjs';
import { spriteNames } from '../sprites/manifest.js';
import { CATS, PACKAGES, usesCuePatterns } from '../game-core.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'dist');
const audioFiles = await readdir(join(root, 'audio'));
const deployManifest = JSON.parse(await readFile(join(root, 'record-art/production/deployment-manifest.json'), 'utf8'));
const shareArt = deployManifest.items.filter(item => item.review.status === 'verified');
if (new Set(shareArt.map(item => item.id)).size !== shareArt.length) throw new Error('Duplicate deployment artwork IDs');
const expectedArt = new Set(CATS.flatMap(cat => PACKAGES.map(([, name]) => `${cat.id}-${name}`)));
if (shareArt.length !== expectedArt.size || shareArt.some(item => !expectedArt.has(item.id))) {
  throw new Error('Build requires all 110 reviewed share-art combinations');
}
for (const item of shareArt) {
  if (item.id !== `${item.catId}-${item.packageId}`) throw new Error(`Invalid artwork identity: ${item.id}`);
  if (item.image !== `record-art/deploy/${item.id}.webp`) throw new Error(`Invalid deployment artwork path: ${item.image}`);
  const bytes = await readFile(join(root, item.image));
  if (bytes.length > 700_000 || createHash('sha256').update(bytes).digest('hex') !== item.sha256) {
    throw new Error(`Deployment artwork needs size/quality review: ${item.id}`);
  }
}
const files = [
  'index.html', 'style.css', 'churu.webp', 'hands/teal-grips.webp','sprites/cheese-cues.webp',
  'cats/churu-reactions.webp', 'cats/fever.webp', 'cats/ending-foil-masks.webp',
  'record-art/template.png', 'record-art/cheese.png',
  ...shareArt.map(item => item.image),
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
  external: ['./toss-ads.js'],
  format: 'esm',
  target: ['es2020'],
  minify: true,
});
await buildAdBridge(join(out,'toss-ads.js'));
async function directoryBytes(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const sizes = await Promise.all(entries.map(item => item.isDirectory() ? directoryBytes(join(dir, item.name)) : stat(join(dir, item.name)).then(info => info.size)));
  return sizes.reduce((sum, bytes) => sum + bytes, 0);
}
const webBytes = await directoryBytes(out);
if (webBytes > 100_000_000) throw new Error(`Web bundle exceeds 100 MB: ${webBytes} bytes`);
console.log(`Web assets: ${webBytes} bytes; ${shareArt.length} reviewed share-art WebP files. Original combinations and QA previews are excluded.`);
