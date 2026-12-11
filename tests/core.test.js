// Rules tests. Run: node --test tests/core.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/core.js');

const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const game = (o = {}) => S.create({ cols: 23, rows: 12, level: 1, walls: true, rng: seeded(1), ...o });
const head = (g) => g.snake[0];

test('starts in the middle, four long, heading right, food off the snake', () => {
  const g = game();
  assert.equal(g.snake.length, 4);
  assert.deepEqual(head(g), { x: 11, y: 6 });
  assert.equal(g.dir, 'right');
  assert.ok(!g.snake.some((p) => p.x === g.food.x && p.y === g.food.y));
});

test('moves one cell a step and keeps its length', () => {
  const g = game(); g.food = { x: 0, y: 0 };
  S.step(g);
  assert.deepEqual(head(g), { x: 12, y: 6 });
  assert.equal(g.snake.length, 4);
});

test('cannot reverse into itself', () => {
  const g = game(); g.food = { x: 0, y: 0 };
  S.turn(g, 'left'); S.step(g);
  assert.deepEqual(head(g), { x: 12, y: 6 }, 'left is ignored while heading right');
});

test('two quick turns are both kept, one per step', () => {
  const g = game(); g.food = { x: 0, y: 0 };
  S.turn(g, 'up'); S.turn(g, 'left');
  S.step(g); assert.deepEqual(head(g), { x: 11, y: 5 });
  S.step(g); assert.deepEqual(head(g), { x: 10, y: 5 });
  assert.equal(g.status, 'playing');
});

test('a quick up-then-down does not reverse into the body', () => {
  const g = game(); g.food = { x: 0, y: 0 };
  S.turn(g, 'up'); S.turn(g, 'down');
  S.step(g); assert.deepEqual(head(g), { x: 11, y: 5 });
  S.step(g); assert.deepEqual(head(g), { x: 11, y: 4 }, 'down is dropped: it would reverse');
});

test('eating grows the snake, scores the level, and moves the food', () => {
  const g = game({ level: 3 });
  g.food = { x: 12, y: 6 };
  S.step(g);
  assert.equal(g.snake.length, 5);
  assert.equal(g.score, 3);
  assert.ok(!g.snake.some((p) => p.x === g.food.x && p.y === g.food.y));
});

test('walls on: hitting the edge ends the game', () => {
  const g = game(); g.food = { x: 0, y: 0 };
  for (let i = 0; i < 20 && g.status === 'playing'; i++) S.step(g);
  assert.equal(g.status, 'over');
  assert.equal(head(g).x, 22, 'the head stops at the last cell');
});

test('walls off: the snake comes out the other side', () => {
  const g = game({ walls: false }); g.food = { x: 0, y: 0 };
  for (let i = 0; i < 12; i++) S.step(g);
  assert.equal(g.status, 'playing');
  assert.deepEqual(head(g), { x: 0, y: 6 });
});

test('running into its own body ends the game', () => {
  const g = game(); g.food = { x: 0, y: 0 };
  g.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }];
  g.dir = 'right';
  S.turn(g, 'down'); S.step(g);
  assert.equal(g.status, 'over');
});

test('moving into the cell the tail is leaving is allowed', () => {
  const g = game(); g.food = { x: 0, y: 0 };
  g.snake = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }];
  g.dir = 'up';
  S.turn(g, 'down'); // ignored (reverse); force a legal loop instead
  g.queue = []; g.dir = 'left';
  S.turn(g, 'down'); S.step(g);
  assert.deepEqual(head(g), { x: 5, y: 6 });
  assert.equal(g.status, 'playing');
});

test('every fifth meal brings a critter that leaves after a while', () => {
  const g = game({ level: 2 });
  for (let n = 1; n <= 5; n++) {
    const h = head(g); g.food = { x: h.x + 1, y: h.y };
    S.step(g);
    assert.equal(!!g.critter, n === 5, 'critter after meal ' + n);
  }
  assert.ok(!g.snake.some((p) => p.x === g.critter.x && p.y === g.critter.y));
  const left = g.critter.left;
  assert.ok(left >= 15);
  g.food = { x: 0, y: 0 };
  const saved = g.critter; g.critter = { ...saved, x: 0, y: 11 };
  for (let i = 0; i < left; i++) { g.snake = [{ x: 11, y: 6 }, { x: 10, y: 6 }, { x: 9, y: 6 }]; S.step(g); }
  assert.equal(g.critter, null, 'critter gone after its countdown');
});

test('eating the critter scores more for a quicker catch', () => {
  const g = game({ level: 2 });
  g.food = { x: 0, y: 0 };
  g.critter = { x: 12, y: 6, left: 20, total: 20 };
  S.step(g);
  assert.equal(g.critter, null);
  assert.ok(g.score >= 10 * 2 && g.score <= 50 * 2, 'bonus ' + g.score);
});

test('speed rises with the level', () => {
  for (let l = 1; l < 9; l++) assert.ok(S.interval(l) > S.interval(l + 1));
});
