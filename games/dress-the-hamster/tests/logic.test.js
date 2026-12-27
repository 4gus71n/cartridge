const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

test('cycling walks every option and wraps back', () => {
  let o = L.fresh().outfit;
  const seen = [];
  for (let i = 0; i < L.SLOTS.hat.length; i++) { o = L.cycle(o, 'hat'); seen.push(o.hat); }
  assert.deepStrictEqual(seen, [...L.SLOTS.hat.slice(1), 'none']);
  assert.strictEqual(L.nextOption(L.fresh().outfit, 'bg'), 'snow');
  assert.strictEqual(L.cycle({ ...L.fresh().outfit, bg: 'farm' }, 'bg').bg, 'beach');
});

test('cycle does not mutate the input', () => {
  const o = L.fresh().outfit;
  L.cycle(o, 'cape');
  assert.strictEqual(o.cape, 'none');
});

test('gallery keeps the newest photos, capped', () => {
  let p = [];
  for (let i = 0; i < 20; i++) p = L.addPhoto(p, { ...L.fresh().outfit, bg: L.SLOTS.bg[i % 4] });
  assert.strictEqual(p.length, L.MAX_PHOTOS);
  assert.strictEqual(p[0].bg, L.SLOTS.bg[19 % 4]);
});

test('parse survives junk and old saves', () => {
  for (const s of [null, '', '{', '42', '"x"', '[]', '{"outfit":5,"photos":"no"}']) assert.deepStrictEqual(L.parse(s), L.fresh());
  const d = L.parse(JSON.stringify({ outfit: { hat: 'crown', glasses: 'laser', bg: 'moon' }, photos: [{ cape: 'red' }, 7] }));
  assert.strictEqual(d.outfit.hat, 'crown');
  assert.strictEqual(d.outfit.glasses, 'none');
  assert.strictEqual(d.outfit.bg, 'beach');
  assert.strictEqual(d.photos.length, 2);
  assert.strictEqual(d.photos[0].cape, 'red');
  const round = L.parse(JSON.stringify({ outfit: L.cycle(L.fresh().outfit, 'boots'), photos: L.addPhoto([], L.fresh().outfit) }));
  assert.strictEqual(round.outfit.boots, 'red');
});
