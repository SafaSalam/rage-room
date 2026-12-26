import test from 'node:test';
import assert from 'node:assert/strict';
import { area, centroid, clip, convexHull, distance, fracture } from '../src/geometry.js';

const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];

function seeded(n) {
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

test('area and centroid of a square', () => {
  assert.equal(area(square), 10000);
  assert.deepEqual(centroid(square), { x: 50, y: 50 });
});

test('clip keeps the side below the line', () => {
  assert.equal(area(clip(square, 1, 0, 25)), 2500);
  assert.equal(clip(square, 1, 0, -5).length, 0);
});

test('hull drops interior points', () => {
  assert.equal(convexHull([...square, { x: 50, y: 50 }]).length, 4);
});

test('distance is zero inside, whichever way the polygon winds', () => {
  assert.equal(distance(square, { x: 50, y: 50 }), 0);
  assert.equal(distance([...square].reverse(), { x: 50, y: 50 }), 0);
  assert.equal(distance(square, { x: 130, y: 50 }), 30);
});

test('shards cover the whole object without overlap', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const shards = fracture(square, { x: 20, y: 80 }, 14, seeded(seed));
    assert.ok(shards.length > 3);
    const total = shards.reduce((sum, s) => sum + area(s), 0);
    assert.ok(Math.abs(total - 10000) < 30, `seed ${seed}: ${total}`);
  }
});
