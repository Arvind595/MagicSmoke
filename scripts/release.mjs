import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { formatVersion } from '../release-version.js';

const check = process.argv.includes('--check');
const root = new URL('../', import.meta.url);
const location = path => new URL(path, root);
const read = path => readFile(location(path), 'utf8');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const { version, highlights } = JSON.parse(await read('release.json'));
if (!Number.isSafeInteger(version) || version < 1 || !Array.isArray(highlights) || !highlights.length ||
    highlights.some(note => typeof note !== 'string' || !note.trim())) {
  throw new Error('release.json requires a positive integer version and at least one release highlight.');
}
const displayVersion = formatVersion(version);

const assets = ['./theme.js', './app.js', './updates.js', './release-version.js', './voltage-divider.js', './style.css', './manifest.webmanifest'];
for (const dir of ['icons', 'fonts']) {
  for (const name of await readdir(location(`${dir}/`))) assets.push(`./${dir}/${name}`);
}
assets.sort();
const fingerprints = Object.fromEntries(await Promise.all(assets.map(async asset => [asset, hash(await readFile(location(asset)))])));
const topLevel = new Set(['./theme.js', './app.js', './style.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png']);
const versioned = asset => `${asset}?v=${fingerprints[asset].slice(0, 12)}`;

function replaceRequired(text, pattern, replacement) {
  if (!pattern.test(text)) throw new Error(`Missing release marker: ${pattern}`);
  pattern.lastIndex = 0;
  return text.replace(pattern, replacement);
}

let html = await read('index.html');
html = replaceRequired(html, /(<meta name="magicsmoke-release" content=")\d+("\s*>)/, (_match, before, after) => `${before}${version}${after}`);
html = replaceRequired(html, /(<script id="release-notes" type="application\/json">)[^\n]*(<\/script>)/,
  (_match, before, after) => `${before}${JSON.stringify(highlights).replace(/</g, '\\u003c')}${after}`);
for (const asset of topLevel) {
  const escaped = asset.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  html = replaceRequired(html, new RegExp(`(["'])${escaped}(?:\\?v=[a-f0-9]+)?\\1`), (_match, quote) => `${quote}${versioned(asset)}${quote}`);
}

const offline = { './index.html': hash(html) };
for (const asset of assets) {
  offline[topLevel.has(asset) ? versioned(asset) : asset] = fingerprints[asset];
}
const worker = await read('sw.js');
const template = /\/\/ BEGIN GENERATED RELEASE\n[\s\S]*?\/\/ END GENERATED RELEASE/;
const cacheRevision = hash(worker.replace(template, '') + JSON.stringify(offline)).slice(0, 12);
const workerOutput = replaceRequired(worker, template, () => `// BEGIN GENERATED RELEASE\nconst RELEASE = ${version};\nconst DISPLAY_VERSION = '${displayVersion}';\nconst CACHE_REVISION = '${cacheRevision}';\nconst OFFLINE_FILES = ${JSON.stringify(offline, null, 2)};\n// END GENERATED RELEASE`);
const versionOutput = JSON.stringify({ version, displayVersion }) + '\n';
const files = { ...offline, './version.json': hash(versionOutput), './sw.js': hash(workerOutput) };
const outputs = {
  'index.html': html,
  'sw.js': workerOutput,
  'version.json': versionOutput,
  'deployment-manifest.json': JSON.stringify({ version, displayVersion, cacheRevision, files }, null, 2) + '\n',
};

for (const [file, content] of Object.entries(outputs)) {
  if (check) {
    if (await read(file).catch(() => null) !== content) {
      console.error(`${file} is out of date. Run npm run release:sync.`);
      process.exitCode = 1;
    }
  } else {
    await writeFile(location(file), content);
  }
}
if (!process.exitCode) console.log(`MagicSmoke v${displayVersion} ${check ? 'verified' : 'synced'} (${cacheRevision}).`);
