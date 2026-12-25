import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { buildRelease, formatVersion } from '../scripts/release.mjs';

const root = new URL('../', import.meta.url);
const text = path => readFile(new URL(path, root), 'utf8');
const manifest = JSON.parse(await text('manifest.webmanifest'));
const { catalog } = createRequire(import.meta.url)('../circuits.js');

async function pngSize(path) {
  const data = await readFile(new URL(path, root));
  assert.equal(data.toString('latin1', 1, 4), 'PNG', path);
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
}

test('version labels preserve every release through the major rollover', () => {
  assert.deepEqual([1, 2, 9, 10, 98, 99, 100, 101, 199, 200].map(formatVersion),
    ['0.1', '0.2', '0.9', '0.10', '0.98', '0.99', '1', '1.1', '1.99', '2']);
  for (const invalid of [0, -1, 1.2, '2', NaN]) assert.throws(() => formatVersion(invalid), RangeError);
});

test('the published asset list and version label are current', async () => {
  for (const [file, content] of Object.entries(await buildRelease())) {
    assert.equal(await text(file), content, `${file} is out of date. Run npm run release:sync.`);
  }
});

test('every script that is loaded later is available offline', async () => {
  const { 'offline-files.js': listing } = await buildRelease();
  const code = await text('tool.js');
  const files = Array.from(code.matchAll(/'(vendor\/[^'+]+\.(?:js|css))'/g), match => match[1]);
  files.push(...['tex-svg', 'jspdf', 'font'].map(name => `vendor/pdf/${name}.js`));
  assert.match(code, /\['tex-svg','jspdf','font'\]/);
  assert.ok(files.length >= 6);
  for (const file of files) assert.ok(listing.includes(`"${file}": "sha256-`), file);
});

test('the manifest meets the WebAPK install criteria', async () => {
  assert.ok(manifest.name && manifest.short_name && manifest.start_url);
  assert.equal(manifest.display, 'standalone');
  assert.notEqual(manifest.prefer_related_applications, true);
  // The id identifies installed copies. Changing it would cut them off from updates.
  assert.equal(manifest.id, './');
  for (const icon of manifest.icons) assert.equal((await pngSize(icon.src)).join('x'), icon.sizes, icon.src);
  for (const purpose of ['any', 'maskable']) {
    assert.deepEqual(manifest.icons.filter(icon => icon.purpose === purpose).map(icon => icon.sizes), ['192x192', '512x512']);
  }
});

test('install screenshots follow the size rules of the install dialog', async () => {
  const ratios = { narrow: new Set(), wide: new Set() };
  for (const shot of manifest.screenshots) {
    const [width, height] = await pngSize(shot.src);
    assert.equal(`${width}x${height}`, shot.sizes, shot.src);
    assert.ok(Math.min(width, height) >= 320 && Math.max(width, height) <= 3840, shot.src);
    assert.ok(Math.max(width, height) / Math.min(width, height) <= 2.3, shot.src);
    ratios[shot.form_factor].add(width / height);
  }
  assert.deepEqual([ratios.narrow.size, ratios.wide.size], [1, 1]);
});

test('README, page and manifest state the number of calculators', async () => {
  // Alternatives such as the known pairs of Ohm's law count as one.
  const tiles = catalog.filter(tool => !tool.choice || tool.choice.of === tool.id);
  const readme = await text('README.md');
  for (const source of [readme, await text('index.html'), manifest.description]) {
    assert.equal(Number(/(\d+) electronics calculators/.exec(source)?.[1]), tiles.length);
  }
  const table = Array.from(readme.matchAll(/^\| ([^|]+) \| (\d+) \|/gm), ([, name, count]) => [name.replace('Three-pin', '3-pin'), Number(count)]);
  const groups = [...new Set(tiles.map(tool => tool.group))];
  assert.deepEqual(table, groups.map(group => [group, tiles.filter(tool => tool.group === group).length]));
});

test('app shortcuts open existing calculators and have icons', async () => {
  for (const { url, icons } of manifest.shortcuts) {
    assert.ok(catalog.some(tool => `./index.html#${tool.id}` === url), url);
    for (const icon of icons) {
      await access(new URL(icon.src, root));
      assert.equal((await pngSize(icon.src)).join('x'), icon.sizes);
    }
  }
});
