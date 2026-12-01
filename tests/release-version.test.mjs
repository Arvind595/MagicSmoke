import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { formatVersion } from '../release-version.js';

test('version labels preserve every release through the major rollover', () => {
  assert.deepEqual([1, 2, 9, 10, 98, 99, 100, 101, 199, 200].map(formatVersion),
    ['0.1', '0.2', '0.9', '0.10', '0.98', '0.99', '1', '1.1', '1.99', '2']);
  for (const invalid of [0, -1, 1.2, '2', NaN]) assert.throws(() => formatVersion(invalid), RangeError);
});

test('published metadata agrees with the app and keeps numeric update ordering', async () => {
  const feed = JSON.parse(await readFile(new URL('../version.json', import.meta.url), 'utf8'));
  const deployment = JSON.parse(await readFile(new URL('../deployment-manifest.json', import.meta.url), 'utf8'));
  assert.equal(feed.displayVersion, formatVersion(feed.version));
  assert.equal(deployment.version, feed.version);
  assert.equal(deployment.displayVersion, feed.displayVersion);
  assert.ok(Number.isSafeInteger(feed.version));
});
