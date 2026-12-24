// node --test games/_shared/vector.test.js — runs without a DOM.
const test = require('node:test');
const assert = require('node:assert');
const Vector = require('./vector.js');

const fakeCtx = () => {
  const g = { strokes: 0, moves: 0, lines: 0, globalAlpha: 1, widths: [],
    beginPath() {}, closePath() {}, arc() {}, moveTo() { g.moves++; }, lineTo() { g.lines++; },
    stroke() { g.strokes++; g.widths.push(g.lineWidth); } };
  return g;
};

test('palette is hex; rgba converts', () => {
  for (const c of Object.values(Vector.C)) assert.match(c, /^#[0-9a-f]{6}$/);
  assert.strictEqual(Vector.rgba('#ff8000', 0.5), 'rgba(255,128,0,0.5)');
});

test('glow strokes every path twice: wide halo then thin core, alpha restored', () => {
  const g = fakeCtx();
  g.globalAlpha = 0.8;
  Vector.line(g, 0, 0, 10, 10, Vector.C.green, 2);
  assert.strictEqual(g.strokes, 2);
  assert.ok(g.widths[0] > g.widths[1]);
  assert.strictEqual(g.widths[1], 2);
  assert.strictEqual(g.globalAlpha, 0.8);
});

test('font covers A-Z, 0-9 and punctuation; glyphs stay on the 4x6 grid', () => {
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:!?-+/\'%()=$<> ') assert.ok(Vector.FONT[ch], ch);
  for (const [ch, lines] of Object.entries(Vector.FONT)) {
    for (const p of lines) {
      assert.ok(p.length >= 4 && p.length % 2 === 0, ch);
      p.forEach((v, i) => assert.ok(v >= 0 && v <= (i % 2 ? 7 : 4), ch));
    }
  }
});

test('Spanish accents and ¡¿ fold to base glyphs; one stroke pair per text call', () => {
  const a = fakeCtx(), b = fakeCtx();
  Vector.text(a, '¡Ñandú, cámara!', 0, 0, 12, Vector.C.cyan);
  Vector.text(b, '!NANDU, CAMARA!', 0, 0, 12, Vector.C.cyan);
  assert.ok(a.lines > 0);
  assert.strictEqual(a.lines, b.lines);
  assert.strictEqual(a.strokes, 2);
  assert.strictEqual(Vector.norm('¿qué?'), '?QUE?');
});

test('text width: 6 units per glyph minus the trailing gap; alignment shifts the start', () => {
  assert.strictEqual(Vector.textWidth('ABC', 6), 16);
  assert.strictEqual(Vector.textWidth('', 6), 0);
  const xs = [];
  const g = Object.assign(fakeCtx(), { moveTo(x) { xs.push(x); } });
  Vector.text(g, 'I', 100, 0, 6, '#fff', { align: 'right' });
  assert.strictEqual(Math.min(...xs), 96);
});

test('shape transforms local points', () => {
  const pts = [];
  const g = Object.assign(fakeCtx(), { moveTo(x, y) { pts.push([x, y]); }, lineTo(x, y) { pts.push([x, y]); } });
  Vector.shape(g, [1, 0, 2, 0], 10, 10, Math.PI / 2, 2, '#fff', 1);
  assert.deepStrictEqual(pts.map(p => p.map(Math.round)), [[10, 12], [10, 14]]);
});

test('flicker stays in a narrow bright band', () => {
  for (let t = 0; t < 20000; t += 7) { const f = Vector.flicker(t); assert.ok(f > 0.75 && f <= 1, f); }
});

test('sparks move, fade and die', () => {
  const fx = Vector.sparks();
  fx.burst(0, 0, [Vector.C.yellow], 10, 100, { gravity: 50, life: 0.5 });
  assert.strictEqual(fx.count, 10);
  const g = fakeCtx();
  fx.draw(g);
  assert.strictEqual(g.strokes, 20);
  const xs = [];
  fx.draw(Object.assign(fakeCtx(), { moveTo(x) { xs.push(x); } }), 1, (x, y) => [x + 1000, y]);
  assert.ok(xs.every(x => x > 900), 'map moves sparks to screen space');
  for (let i = 0; i < 60; i++) fx.step(1 / 60);
  assert.strictEqual(fx.count, 0);
});

test('3D camera: ahead projects to the centre, right goes right, up goes up, behind is null', () => {
  const cam = Vector.cam3({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, focal: 100, cx: 50, cy: 50 });
  assert.deepStrictEqual(cam.project(0, 0, 10), [50, 50, 10]);
  assert.ok(cam.project(5, 0, 10)[0] > 50 && cam.project(0, 5, 10)[1] < 50);
  assert.strictEqual(cam.project(0, 0, -10), null);
  const east = Vector.cam3({ x: 0, y: 0, z: 0, yaw: Math.PI / 2, focal: 100, cx: 50, cy: 50 });
  assert.ok(Math.abs(east.project(10, 0, 0)[0] - 50) < 1e-9, 'yaw 90° looks along +x');
  const down = Vector.cam3({ x: 0, y: 0, z: 0, pitch: -0.3, focal: 100, cx: 50, cy: 50 });
  assert.ok(down.project(0, 0, 10)[1] < 50, 'looking down puts the horizon above centre');
});

test('3D segments and faces clip at the near plane; boxes have 12 edges', () => {
  const cam = Vector.cam3({ x: 0, y: 0, z: 0, focal: 100, cx: 0, cy: 0, near: 1 });
  const pts = [];
  const g = Object.assign(fakeCtx(), { moveTo(x, y) { pts.push([x, y]); }, lineTo(x, y) { pts.push([x, y]); } });
  assert.strictEqual(Vector.seg3(g, cam, 0, 0, -5, 0, 0, -1), false);
  assert.ok(Vector.seg3(g, cam, 1, 0, -5, 1, 0, 5));
  assert.ok(pts.every(p => Number.isFinite(p[0]) && Number.isFinite(p[1])));
  assert.ok(Vector.face3(fakeCtx(), cam, [-1, -1, -3, 1, -1, -3, 1, 1, 4, -1, 1, 4]), 'half-behind face still draws');
  assert.strictEqual(Vector.face3(fakeCtx(), cam, [-1, -1, -3, 1, -1, -3, 1, 1, -4]), false);
  const segs = Vector.box3([], 0, 0, 0, 1, 1, 1);
  assert.strictEqual(segs.length, 12 * 6);
  const l = fakeCtx(); Vector.lines3(l, Vector.cam3({ x: 0.5, y: 0.5, z: -5, focal: 100, cx: 0, cy: 0 }), segs, '#fff', 1);
  assert.strictEqual(l.moves, 12); assert.strictEqual(l.strokes, 2);
});
