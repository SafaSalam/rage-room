import test from 'node:test';
import assert from 'node:assert/strict';
import { COMBO_WINDOW, FRENZY_TIME, coolDown, createScore, inFrenzy, smash, tick } from '../src/score.js';

test('quick smashes build a combo that raises the bill', () => {
  const s = createScore();
  const amounts = [0, 100, 200, 300].map((t) => smash(s, 10, t));
  assert.deepEqual(amounts, [10, 10, 10, 20]);
  assert.equal(s.total, 50);
  assert.equal(s.bestCombo, 4);
});

test('a pause resets the combo but not the best', () => {
  const s = createScore();
  smash(s, 10, 0);
  smash(s, 10, 10);
  tick(s, 11 + COMBO_WINDOW, 16);
  assert.equal(s.combo, 0);
  smash(s, 10, 5000);
  assert.equal(s.combo, 1);
  assert.equal(s.bestCombo, 2);
});

test('a full meter starts a frenzy that ends by itself', () => {
  const s = createScore();
  let now = 0;
  while (!inFrenzy(s, now) && now < 100) smash(s, 1, ++now);
  assert.equal(s.frenzies, 1);
  tick(s, now + FRENZY_TIME + 1, 16);
  assert.equal(inFrenzy(s, now + FRENZY_TIME + 1), false);
  assert.equal(s.rage, 0);
});

test('sweeping up ends a frenzy and empties the meter', () => {
  const s = createScore();
  for (let i = 1; i < 20; i++) smash(s, 1, i);
  coolDown(s, 2000);
  assert.equal(inFrenzy(s, 20), false);
  assert.equal(s.rage, 0);
  assert.equal(s.total > 0, true);
});
