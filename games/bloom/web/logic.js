// Bloom rules: pure, no DOM, so tests/logic.test.js runs them in node.
// A puzzle is 7 letters: puzzle[0] is the centre (must be in every word), the other 6 are petals.
(function (root) {
  const RANKS = [['seed', 0], ['sprout', 0.04], ['shoot', 0.1], ['bud', 0.2], ['bloom', 0.32], ['blossom', 0.5], ['garden', 0.72]];
  const GOAL = 4; // reaching 'bloom' keeps the daily streak going

  function make(W) {
    const common = W.common.split(' '), bonus = new Set(W.bonus.split(' '));
    return { common, isBonus: w => bonus.has(w), puzzles: W.puzzles.split(' ') };
  }

  const fits = (w, p) => w.length >= 4 && w.includes(p[0]) && [...w].every(ch => p.includes(ch));
  const isPangram = (w, p) => [...p].every(ch => w.includes(ch));
  const points = (w, p) => (w.length === 4 ? 1 : w.length) + (isPangram(w, p) ? 7 : 0);

  // Every counted answer for a puzzle, sorted, and the max score.
  function solve(D, p) {
    const answers = D.common.filter(w => fits(w, p));
    return { answers, max: answers.reduce((s, w) => s + points(w, p), 0) };
  }

  // Result of submitting `w`: {ok, why?, points?, bonus?, pangram?}
  function check(D, p, answers, found, w) {
    if (w.length < 4) return { ok: false, why: 'short' };
    if (!w.includes(p[0])) return { ok: false, why: 'center' };
    if (![...w].every(ch => p.includes(ch))) return { ok: false, why: 'letters' };
    if (found.includes(w)) return { ok: false, why: 'dup' };
    const counted = answers.includes(w);
    if (!counted && !D.isBonus(w)) return { ok: false, why: 'word' };
    return { ok: true, points: points(w, p), bonus: !counted, pangram: isPangram(w, p) };
  }

  const score = (found, p) => found.reduce((s, w) => s + points(w, p), 0);

  // Index into RANKS for a score; bonus words can push past max, so clamp.
  function rank(sc, max) {
    let r = 0;
    RANKS.forEach(([, f], i) => { if (sc >= Math.ceil(f * max)) r = i; });
    return r;
  }
  const nextAt = (r, max) => (r + 1 < RANKS.length ? Math.ceil(RANKS[r + 1][1] * max) : null);

  const dailyPuzzle = (D, day) => D.puzzles[((day % D.puzzles.length) + D.puzzles.length) % D.puzzles.length];

  // Petal order for display; shuffle keeps the centre fixed.
  function shufflePetals(petals, rand = Math.random) {
    const a = petals.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Two-letter starts with counts of unfound answers: the in-game hint grid.
  function hints(answers, found) {
    const h = {};
    for (const w of answers) if (!found.includes(w)) h[w.slice(0, 2)] = (h[w.slice(0, 2)] || 0) + 1;
    return h;
  }

  const Logic = { RANKS, GOAL, make, fits, isPangram, points, solve, check, score, rank, nextAt, dailyPuzzle, shufflePetals, hints };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
