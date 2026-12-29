const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');
const h = L.house();

test('the map is rectangular and every floor tile is reachable from the front door', () => {
  for (const row of h.map) assert.strictEqual(row.length, h.W);
  const d = L.distances(h, L.COP_START);
  for (let y = 0; y < h.H; y++) for (let x = 0; x < h.W; x++)
    if (L.walkable(h, x, y)) assert.ok(d.has(y * 64 + x), `tile ${x},${y} is cut off`);
});

test('furniture sits on floor, never overlaps, and the cop can stand next to every piece', () => {
  const seen = new Set(), d = L.distances(h, L.COP_START);
  for (const f of h.furn) for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) {
    assert.ok(L.floor(h, x, y) && h.map[y][x] !== '.', `${f.kind} on a wall or door at ${x},${y}`);
    assert.ok(!seen.has(y * 64 + x)); seen.add(y * 64 + x);
  }
  for (const f of h.furn) assert.ok([...d.keys()].some(k => L.touches(h, k % 64, (k / 64) | 0, f.id)), f.kind);
  assert.ok(h.furn.filter(f => f.hide).length >= 15);
});

test('tapping furniture walks next to it; tapping a wall walks to the nearest floor', () => {
  const sofa = h.furn.find(f => f.kind === 'sofa');
  const r = L.tap(h, L.COP_START, sofa.x + 0.5, sofa.y + 0.5);
  assert.strictEqual(r.furn, sofa.id);
  const end = r.path[r.path.length - 1];
  assert.ok(L.touches(h, end.x, end.y, sofa.id));
  for (let i = 1; i < r.path.length; i++)
    assert.strictEqual(Math.abs(r.path[i].x - r.path[i - 1].x) + Math.abs(r.path[i].y - r.path[i - 1].y), 1);
  const w = L.tap(h, L.COP_START, 0.2, 15.5); // left outer wall, hall
  assert.strictEqual(w.furn, -1);
  assert.deepStrictEqual(w.path[w.path.length - 1], { x: 1, y: 15 });
  assert.deepStrictEqual(L.tap(h, L.COP_START, 5.5, 27.5).path, []);
});

test('the robber hides far from the cop, never in the same spot, and runs a valid path there', () => {
  const rnd = L.rng(42);
  let spot = L.chooseSpot(h, rnd, -1, L.COP_START);
  for (let i = 0; i < 300; i++) {
    const free = [];
    for (let y = 0; y < h.H; y++) for (let x = 0; x < h.W; x++) if (L.walkable(h, x, y)) free.push({ x, y });
    const cop = free[(rnd() * free.length) | 0];
    const next = L.chooseSpot(h, rnd, spot, cop);
    assert.notStrictEqual(next, spot);
    assert.ok(h.furn[next].hide);
    assert.ok(!L.touches(h, cop.x, cop.y, next), 'never right next to the cop');
    const run = L.escape(h, spot, next, cop);
    assert.ok(L.touches(h, run.start.x, run.start.y, spot));
    const end = run.steps.length ? run.steps[run.steps.length - 1] : run.start;
    assert.ok(L.touches(h, end.x, end.y, next));
    spot = next;
  }
});
