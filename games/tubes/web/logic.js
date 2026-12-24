// Tubes rules: pure, no DOM. A state is an array of tubes, each an array of colour ids (bottom → top).
(function (root) {
  const CAP = 4;
  function rng(seed) { // mulberry32
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  // Level 1 teaches the rules with 3 colours; from level 2 it jumps to 7 and climbs to 10.
  const colorsFor = level => (level <= 1 ? 3 : level === 2 ? 7 : level <= 4 ? 8 : level <= 7 ? 9 : 10);
  const top = t => t[t.length - 1];
  const canMove = (s, a, b) => a !== b && s[a].length > 0 && s[b].length < CAP && (s[b].length === 0 || top(s[b]) === top(s[a]));
  const move = (s, a, b) => { const n = s.map(t => t.slice()); n[b].push(n[a].pop()); return n; };
  const tubeDone = t => t.length === CAP && t.every(c => c === t[0]);
  const isSolved = s => s.every(t => t.length === 0 || tubeDone(t));
  const key = s => s.map(t => t.join('')).sort().join('|');

  // Depth-first search with a visited set; returns a move list or null when the node budget runs out.
  function solve(s, budget = 60000) {
    const seen = new Set(), path = [];
    function dfs(st) {
      if (isSolved(st)) return true;
      if (--budget < 0) return false;
      const k = key(st); if (seen.has(k)) return false; seen.add(k);
      for (let a = 0; a < st.length; a++) {
        if (!st[a].length || tubeDone(st[a])) continue;
        for (let b = 0; b < st.length; b++) {
          if (!canMove(st, a, b)) continue;
          if (!st[b].length && st[a].every(c => c === st[a][0])) continue; // pointless: moving a uniform tube into an empty one
          path.push([a, b]);
          if (dfs(move(st, a, b))) return true;
          path.pop();
        }
      }
      return false;
    }
    return dfs(s) ? path : null;
  }

  // Same level number → same puzzle. Deals randomly until the solver proves it solvable.
  function generate(level) {
    const r = rng(level * 7919);
    const k = colorsFor(level);
    for (;;) {
      const balls = [];
      for (let c = 0; c < k; c++) for (let i = 0; i < CAP; i++) balls.push(c);
      for (let i = balls.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [balls[i], balls[j]] = [balls[j], balls[i]]; }
      const s = [];
      for (let c = 0; c < k; c++) s.push(balls.slice(c * CAP, c * CAP + CAP));
      s.push([], []);
      if (!s.some(tubeDone) && solve(s)) return s;
    }
  }

  const Logic = { CAP, rng, colorsFor, canMove, move, tubeDone, isSolved, solve, generate };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
