import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

test('cli prints per-source counts in human output', async () => {
  const { stdout } = await execFileAsync('node', ['src/cli.js', 'айфон 15', '--limit', '1']);
  assert.match(stdout, /Per source: wildberries=1, ozon=0, yandex_market=0, dynamic=0/);
  assert.match(stdout, /Offers: 1/);
});
