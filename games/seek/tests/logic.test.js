const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');
const THEMES = require('../web/themes.js');

test('clean keeps ñ, drops accents', () => {
  assert.strictEqual(L.clean('Limón'), 'limon');
  assert.strictEqual(L.clean('Piñata'), 'piñata');
  assert.strictEqual(L.clean('ARCOÍRIS'), 'arcoiris');
});

test('every theme has enough usable words', () => {
  for (const lang of ['en', 'es']) {
    assert.ok(THEMES[lang].length >= 30);
    for (const [name, words] of THEMES[lang]) {
      const u = L.usable(words);
      assert.ok(u.length >= 12, `${lang} ${name}: ${u.length}`);
      assert.strictEqual(new Set(u.map(x => x[1])).size, u.length, `${lang} ${name} has duplicates`);
    }
  }
});

test('generated grids contain every word exactly once', () => {
  for (const lang of ['en', 'es']) {
    for (let day = 0; day < 60; day++) {
      const p = L.puzzle(THEMES, day, 1000 + day, lang);
      assert.strictEqual(p.grid.length, L.SIZE);
      assert.ok(p.grid.every(row => [...row].length === L.SIZE));
      assert.strictEqual(p.placed.length, L.COUNT);
      for (const w of p.placed) {
        const [r0, c0, r1, c1] = L.ends(w);
        const read = [...Array(w.w.length)].map((_, i) => [...p.grid[w.r + w.dr * i]][w.c + w.dc * i]).join('');
        assert.strictEqual(read, w.w);
        assert.strictEqual(L.occurrences(p.grid, w.w), 1, w.w);
        assert.strictEqual(L.match(p.placed, r0, c0, r1, c1), w);
        assert.strictEqual(L.match(p.placed, r1, c1, r0, c0), w); // backwards drag works too
      }
    }
  }
  const a = L.puzzle(THEMES, 5, 42, 'en'), b = L.puzzle(THEMES, 5, 42, 'en');
  assert.deepStrictEqual(a, b, 'daily is deterministic');
});

test('snap to 8 directions, clamped', () => {
  assert.deepStrictEqual(L.snap(0, 0, 0, 4), [0, 4]);
  assert.deepStrictEqual(L.snap(0, 0, 3, 4), [4, 4]);   // near-diagonal → diagonal
  assert.deepStrictEqual(L.snap(5, 5, 9, 6), [9, 5]);   // mostly down → down
  assert.deepStrictEqual(L.snap(8, 8, 12, 12), [9, 9]); // clamped to the grid
  assert.deepStrictEqual(L.snap(2, 2, 2, 2), [2, 2]);
  assert.strictEqual(L.match([], 0, 0, 0, 3), null);
  assert.strictEqual(L.fmt(75), '1:15');
});
