const test = require('node:test');
const assert = require('node:assert');
const Logic = require('../web/logic.js');
const Sprites = require('../web/sprites.js');

function seeded(s = 1) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const world = () => Logic.createWorld(100, 210, seeded(3));

test('starts with bubbles on screen and keeps refilling them', () => {
  const w = world();
  assert.strictEqual(w.bubbles.length, Logic.MAX_BUBBLES);
  for (let i = 0; i < 60 * 60; i++) Logic.step(w, 1 / 60); // a minute untouched
  assert.ok(w.bubbles.length >= Logic.MAX_BUBBLES - 1, 'bubbles keep coming with no taps');
});

test('animal bag: all animals per round, never the same twice in a row', () => {
  const w = world(); w.bag = []; let prev = null; const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const n = Logic.nextAnimal(w);
    assert.notStrictEqual(n, prev); prev = n;
    if (i < Logic.NAMES.length) seen.add(n);
  }
  assert.strictEqual(seen.size, Logic.NAMES.length);
});

test('taps near a bubble hit it (generous), far taps miss', () => {
  const w = world(), b = w.bubbles[0];
  assert.strictEqual(Logic.hitBubble(w, b.x + b.r * 1.2, b.y), b);
  w.bubbles = [b];
  assert.strictEqual(Logic.hitBubble(w, b.x + b.r * 2, b.y), null);
});

test('pop: animal falls, lands (event), hops, trots off screen and is removed', () => {
  const w = world(), b = w.bubbles[0];
  const { animal } = Logic.pop(w, b);
  assert.strictEqual(animal.name, b.animal);
  assert.ok(!w.bubbles.includes(b));
  let landed = false, trotted = false;
  for (let i = 0; i < 60 * 20 && w.animals.includes(animal); i++) {
    Logic.step(w, 1 / 60);
    if (w.events.some(e => e.type === 'land')) landed = true;
    w.events.length = 0;
    if (animal.state === 'trot') trotted = true;
  }
  assert.ok(landed && trotted);
  assert.ok(!w.animals.includes(animal), 'animal left the screen');
  assert.strictEqual(animal.scale, 2);
});

test('animals stand in the grass and can be tapped to hop again', () => {
  const w = world(); const { animal } = Logic.pop(w, w.bubbles[0]);
  while (animal.state === 'fall') Logic.step(w, 1 / 60);
  assert.ok(animal.y >= w.laneMin && animal.y <= w.laneMax);
  assert.strictEqual(Logic.hitAnimal(w, animal.x, animal.y - 10), animal);
  animal.state = 'trot'; Logic.cheer(animal);
  assert.strictEqual(animal.state, 'happy');
});

test('celebrates every 10 pops', () => {
  const w = world(); const flags = [];
  for (let i = 0; i < 20; i++) { Logic.step(w, 1); flags.push(Logic.pop(w, w.bubbles[0]).celebrate); }
  assert.deepStrictEqual(flags.map((f, i) => f ? i + 1 : 0).filter(Boolean), [10, 20]);
});

test('every animal has art with even rows, two walk frames and known colours', () => {
  assert.deepStrictEqual(Sprites.NAMES.slice().sort(), Logic.NAMES.slice().sort());
  for (const n of Sprites.NAMES) {
    const a = Sprites.ANIMALS[n], fr = Sprites.frames(a);
    assert.strictEqual(fr.length, 2);
    for (const rows of fr) {
      assert.ok(rows.every(r => r.length === rows[0].length), n);
      for (const ch of rows.join('')) assert.ok(ch === '.' || a.colors[ch], `${n}: colour ${ch}`);
    }
  }
});
