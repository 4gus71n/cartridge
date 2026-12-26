const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

for (const [name, [cols, rows]] of Object.entries(L.SIZES)) {
  test(`${name}: pieces tile the picture exactly`, () => {
    assert.ok(Number.isInteger(L.IW / cols) && Number.isInteger(L.IH / rows));
    const cu = L.cut(cols, rows, L.rng(7));
    // Every picture pixel belongs to exactly one piece: knobs fit their sockets.
    const owner = new Uint8Array(L.IW * L.IH);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const mk = L.mask(cu, r, c), [hx, hy] = L.home(cu, r, c);
      for (let y = 0; y < mk.h; y++) for (let x = 0; x < mk.w; x++) {
        if (!mk.data[y * mk.w + x]) continue;
        const X = hx + x, Y = hy + y;
        assert.ok(X >= 0 && X < L.IW && Y >= 0 && Y < L.IH, `piece ${r},${c} pokes outside at ${X},${Y}`);
        owner[Y * L.IW + X]++;
      }
    }
    assert.ok(owner.every(n => n === 1), 'no gaps or overlaps');
  });
}

test('sides: borders are flat, neighbours match', () => {
  const cu = L.cut(4, 5, L.rng(3));
  assert.deepStrictEqual(L.sides(cu, 0, 0).filter((_, i) => i === 0 || i === 3), [0, 0]);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) assert.strictEqual(L.sides(cu, r, c)[1], -L.sides(cu, r, c + 1)[3]);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) assert.strictEqual(L.sides(cu, r, c)[2], -L.sides(cu, r + 1, c)[0]);
});

test('scatter stays in the box, snapping works', () => {
  const cu = L.cut(6, 8, L.rng(9)), box = { x: -4, y: 130, w: 110, h: 80 };
  const pos = L.scatter(cu, box, L.rng(1));
  assert.strictEqual(pos.length, 48);
  for (const p of pos) { assert.ok(p.x >= box.x - 3 && p.x <= box.x + box.w); assert.ok(p.y >= box.y - 3 && p.y <= box.y + box.h); assert.ok(!p.placed); }
  const [hx, hy] = L.home(cu, 1, 2);
  assert.ok(L.snaps(cu, 1 * 6 + 2, hx + 3, hy - 4));
  assert.ok(!L.snaps(cu, 1 * 6 + 2, hx + 5, hy));
  assert.ok(!L.done(pos));
  assert.ok(L.done(pos.map(p => ({ ...p, placed: true }))));
  assert.strictEqual(L.fmt(61), '1:01');
});
