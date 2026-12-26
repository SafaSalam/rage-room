import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stamp } from '../tools/version.js';

test('index.html carries the current version (if not, run npm run version)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html === stamp(html), 'files changed: run npm run version');
  assert.match(html, /"\.\/src\/render\.js": "\.\/src\/render\.js\?v=\w{10}"/);
  assert.match(html, /src="src\/main\.js\?v=\w{10}"/);
});
