// Seek rules: pure, no DOM, so tests/logic.test.js runs them in node.
(function (root) {
  const SIZE = 10, COUNT = 9;
  const DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
  // Letter frequencies for filler, so the grid doesn't look random-noisy (EN and ES).
  const FILL = { en: 'eeeeeeaaaaarrrriiiioooottttnnnnsssslllcccuuddppmmhhggbbffyywkvxzjq',
    es: 'eeeeeeaaaaaaooooossssrrrrnnnniiiiidddlllcccttuuummppbbggvvyqhfzjñx' };

  // Grid spelling: lower case, accents dropped, ñ kept.
  const clean = w => w.toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'ñ');

  // The words of a theme that fit the grid, cleaned.
  const usable = (list, size = SIZE) => list.split(' ').map(w => [w, clean(w)]).filter(([, c]) => c.length >= 4 && c.length <= size);

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pickN = (arr, n, rand) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };

  // Place words longest first in random directions, sharing letters where they cross. Retries with fresh layouts.
  function generate(words, rand, { size = SIZE, lang = 'en' } = {}) {
    const ws = words.slice().sort((a, b) => b[1].length - a[1].length);
    for (let attempt = 0; attempt < 60; attempt++) {
      const g = Array.from({ length: size }, () => Array(size).fill(''));
      const placed = [];
      let ok = true;
      for (const [label, w] of ws) {
        let done = false;
        for (let k = 0; k < 300 && !done; k++) {
          const [dr, dc] = DIRS[Math.floor(rand() * DIRS.length)];
          const r = Math.floor(rand() * size), c = Math.floor(rand() * size);
          const er = r + dr * (w.length - 1), ec = c + dc * (w.length - 1);
          if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
          let fits = true;
          for (let i = 0; i < w.length && fits; i++) { const ch = g[r + dr * i][c + dc * i]; fits = !ch || ch === w[i]; }
          if (!fits) continue;
          for (let i = 0; i < w.length; i++) g[r + dr * i][c + dc * i] = w[i];
          placed.push({ label, w, r, c, dr, dc });
          done = true;
        }
        if (!done) { ok = false; break; }
      }
      if (!ok) continue;
      const f = FILL[lang] || FILL.en;
      const grid = g.map(row => row.map(ch => ch || f[Math.floor(rand() * f.length)]).join(''));
      // Words are found by their end cells, so a word must not appear twice by accident.
      if (placed.every(p => occurrences(grid, p.w) === 1)) return { grid, placed };
    }
    throw new Error('could not place words');
  }

  function occurrences(grid, w) {
    const n = grid.length, rev = [...w].reverse().join('');
    let count = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of DIRS) {
      let i = 0;
      while (i < w.length) { const rr = r + dr * i, cc = c + dc * i; if (rr < 0 || rr >= n || cc < 0 || cc >= n || [...grid[rr]][cc] !== w[i]) break; i++; }
      if (i === w.length) count++;
    }
    return w === rev ? count / 2 : count;
  }

  // Snap a drag from (r0,c0) toward (r1,c1) to one of the 8 directions; returns the end cell, clamped to the grid.
  function snap(r0, c0, r1, c1, size = SIZE) {
    const dr = r1 - r0, dc = c1 - c0;
    if (!dr && !dc) return [r0, c0];
    const a = Math.round(Math.atan2(dr, dc) / (Math.PI / 4));
    const ur = Math.round(Math.sin(a * Math.PI / 4)), uc = Math.round(Math.cos(a * Math.PI / 4));
    let len = Math.max(Math.abs(dr), Math.abs(dc));
    while (len > 0 && (r0 + ur * len < 0 || r0 + ur * len >= size || c0 + uc * len < 0 || c0 + uc * len >= size)) len--;
    return [r0 + ur * len, c0 + uc * len];
  }

  const ends = p => [p.r, p.c, p.r + p.dr * (p.w.length - 1), p.c + p.dc * (p.w.length - 1)];

  // The placed word selected by a drag, either way round, or null.
  function match(placed, r0, c0, r1, c1) {
    return placed.find(p => {
      const [a, b, c, d] = ends(p);
      return (a === r0 && b === c0 && c === r1 && d === c1) || (a === r1 && b === c1 && c === r0 && d === c0);
    }) || null;
  }

  // Today's puzzle: themes cycle by day, the words and layout come from the date seed.
  function puzzle(themes, day, seed, lang) {
    const list = themes[lang] || themes.en;
    const [name, words] = list[((day % list.length) + list.length) % list.length];
    const rand = rng(seed);
    const pick = pickN(usable(words), COUNT, rand);
    return { theme: name, ...generate(pick, rand, { lang }) };
  }

  function randomPuzzle(themes, lang, rand = Math.random) {
    const list = themes[lang] || themes.en, [name, words] = list[Math.floor(rand() * list.length)];
    const r = rng(Math.floor(rand() * 2 ** 32));
    return { theme: name, ...generate(pickN(usable(words), COUNT, r), r, { lang }) };
  }

  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

  const Logic = { SIZE, COUNT, DIRS, clean, usable, rng, generate, occurrences, snap, ends, match, puzzle, randomPuzzle, fmt };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
