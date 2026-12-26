import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLabel, fitLabel } from '../src/label.js';

const measure = (text, size) => text.length * size * 0.6;

test('labels are trimmed to 40 characters without splitting emoji', () => {
  assert.equal(cleanLabel('  my   boss '), 'my boss');
  assert.equal([...cleanLabel('😡'.repeat(60))].length, 40);
});

test('text fits its box', () => {
  for (const text of ['Rent', 'Group projects', 'the wifi going down in every exam', 'Supercalifragilisticexpialidocious']) {
    const { size, lines } = fitLabel(text, 100, 70, measure);
    assert.ok(lines.every((l) => measure(l, size) <= 100), text);
    assert.ok(lines.length * size * 1.05 <= 70, text);
    assert.equal(lines.join('').replace(/ /g, ''), text.replace(/ /g, ''));
  }
});
