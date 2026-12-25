// Echo rules: pure, no DOM, so tests/logic.test.js runs them in node.
(function (root) {
  const MODES = ['classic', 'reverse', 'chaos', 'daily'];
  const PADS = 4;

  // mulberry32: tiny seeded PRNG, returns floats in [0, 1).
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Local calendar date, so "today" matches the player's clock.
  const dateKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // FNV-1a of the date string: same seed for everyone on the same day.
  function dailySeed(key) {
    let h = 0x811c9dc5;
    for (const ch of 'echo:' + key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }

  // n pads from seed. Prefix-stable (round r plays the first r steps), never 3 of the same pad in a row.
  function sequence(seed, n) {
    const r = rng(seed), out = [];
    while (out.length < n) {
      const p = Math.floor(r() * PADS);
      const k = out.length;
      if (k >= 2 && out[k - 1] === p && out[k - 2] === p) continue;
      out.push(p);
    }
    return out;
  }

  // Pad the player must tap at input index i, for the first `len` steps of seq.
  const expected = (seq, len, mode, i) => (mode === 'reverse' ? seq[len - 1 - i] : seq[i]);

  // 'ok' (keep going), 'done' (round cleared) or 'wrong'.
  function check(seq, len, mode, i, pad) {
    if (pad !== expected(seq, len, mode, i)) return 'wrong';
    return i === len - 1 ? 'done' : 'ok';
  }

  // Chaos layout: layout[slot] = pad. Pads keep their colour/tone; only their place changes.
  const IDENTITY = [0, 1, 2, 3];
  const padAt = (layout, slot) => layout[slot];
  // Swap before rounds 4, 7, 10, ... in chaos mode.
  const swapsBefore = (mode, round) => mode === 'chaos' && round > 1 && round % 3 === 1;
  // New permutation where every pad moves (a derangement), so the swap is always visible.
  function shuffleLayout(layout, rand = Math.random) {
    for (;;) {
      const next = layout.slice();
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      if (next.every((p, s) => p !== layout[s])) return next;
    }
  }

  // Playback speeds up as the sequence grows: light time and gap per step (ms), with floors.
  const timing = round => ({
    on: Math.max(200, 460 - 18 * (round - 1)),
    gap: Math.max(70, 150 - 6 * (round - 1)),
  });

  // Score = rounds cleared. Milestone every 5.
  const isMilestone = score => score > 0 && score % 5 === 0;

  // bests: {classic, reverse, chaos: n, daily: {date, score}}. Daily best resets each day.
  function bestFor(bests, mode, today) {
    if (mode !== 'daily') return (bests && bests[mode]) || 0;
    const d = bests && bests.daily;
    return d && d.date === today ? d.score : 0;
  }
  function recordBest(bests, mode, score, today) {
    const next = Object.assign({}, bests);
    const isNew = score > bestFor(bests, mode, today);
    if (isNew) next[mode] = mode === 'daily' ? { date: today, score } : score;
    return { bests: next, isNew };
  }

  const Logic = { MODES, PADS, IDENTITY, rng, dateKey, dailySeed, sequence, expected, check, padAt, swapsBefore,
    shuffleLayout, timing, isMilestone, bestFor, recordBest };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
