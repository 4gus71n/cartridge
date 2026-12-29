// Pure rules for Hide & Sneak: the house map, tap targets, BFS paths and where the robber hides next.
// No DOM, so tests/logic.test.js runs it in node. Tiles are 8 px; '#' wall, ' ' outside, '.' door, letters = room floors.
(function (root) {
  const MAP = [
    '################',
    '#LLLLLL#KKKKKKK#',
    '#LLLLLL#KKKKKKK#',
    '#LLLLLL.KKKKKKK#',
    '#LLLLLL#KKKKKKK#',
    '#LLLLLL#KKKKKKK#',
    '#LLLLLL#KKKKKKK#',
    '#LLLLLL#KKKKKKK#',
    '###.########.###',
    '#HHHHHHHHH#BBBB#',
    '#HHHHHHHHH#BBBB#',
    '#HHHHHHHHH.BBBB#',
    '#HHHHHHHHH#BBBB#',
    '#HHHHHHHHH#BBBB#',
    '#HHHHHHHHH#BBBB#',
    '#HHHHHHHHH#BBBB#',
    '#HHHHHHHHH######',
    '#HHHHHHHHH#OOOO#',
    '#HHHHHHHHH#OOOO#',
    '#HHHHHHHHH.OOOO#',
    '#HHHHHHHHH#OOOO#',
    '#HHHHHHHHH#OOOO#',
    '#HHHHHHHHH#OOOO#',
    '#HHHHHHHHH#OOOO#',
    '#HHHHHHHHH######',
    '#####.##########',
    '   #EEEEEE#     ',
    '   #EEEEEE#     ',
    '   #EEEEEE#     ',
    '   ########     ',
  ];
  // Furniture in tiles. hide = the robber can hide in/behind it.
  const FURNITURE = [
    { kind: 'sofa', x: 2, y: 1, w: 3, h: 1 }, { kind: 'tv', x: 1, y: 3, w: 1, h: 2 },
    { kind: 'armchair', x: 6, y: 5, w: 1, h: 1 }, { kind: 'plant', x: 1, y: 6, w: 1, h: 1 },
    { kind: 'counter', x: 8, y: 1, w: 3, h: 1 }, { kind: 'stove', x: 11, y: 1, w: 1, h: 1, hide: false },
    { kind: 'fridge', x: 14, y: 1, w: 1, h: 2 }, { kind: 'table', x: 10, y: 3, w: 3, h: 2 },
    { kind: 'plant', x: 14, y: 6, w: 1, h: 1 },
    { kind: 'plant', x: 1, y: 9, w: 1, h: 1 }, { kind: 'sideboard', x: 5, y: 9, w: 3, h: 1 },
    { kind: 'aquarium', x: 1, y: 11, w: 1, h: 2 }, { kind: 'wardrobe', x: 9, y: 13, w: 1, h: 2 },
    { kind: 'armchair', x: 1, y: 17, w: 1, h: 1 }, { kind: 'piano', x: 1, y: 19, w: 1, h: 2 },
    { kind: 'boxes', x: 8, y: 21, w: 2, h: 1 }, { kind: 'plant', x: 1, y: 24, w: 1, h: 1 },
    { kind: 'tub', x: 12, y: 9, w: 3, h: 1 }, { kind: 'toilet', x: 14, y: 13, w: 1, h: 1, hide: false },
    { kind: 'hamper', x: 14, y: 15, w: 1, h: 1 },
    { kind: 'desk', x: 11, y: 17, w: 2, h: 1 }, { kind: 'bookshelf', x: 14, y: 18, w: 1, h: 3 },
    { kind: 'plant', x: 11, y: 21, w: 1, h: 1 },
    { kind: 'closet', x: 8, y: 26, w: 2, h: 1 }, { kind: 'bench', x: 4, y: 28, w: 2, h: 1 },
    { kind: 'plant', x: 9, y: 28, w: 1, h: 1 }, { kind: 'plant', x: 9, y: 24, w: 1, h: 1 },
  ].map((f, i) => ({ ...f, id: i, hide: f.hide !== false }));

  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function house() {
    const W = MAP[0].length, H = MAP.length;
    const furnAt = Array.from({ length: H }, () => new Array(W).fill(-1));
    for (const f of FURNITURE) for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) furnAt[y][x] = f.id;
    return { W, H, map: MAP, furn: FURNITURE, furnAt };
  }
  const floor = (h, x, y) => x >= 0 && y >= 0 && x < h.W && y < h.H && h.map[y][x] !== '#' && h.map[y][x] !== ' ';
  const walkable = (h, x, y) => floor(h, x, y) && h.furnAt[y][x] < 0;
  const key = (x, y) => y * 64 + x;

  // BFS from `from` to the first tile where goal(x, y) holds. Returns the steps (start excluded), [] if already
  // there, null if unreachable. `blocked(x, y)` optionally forbids tiles (the cop, for the robber).
  function path(h, from, goal, blocked) {
    if (goal(from.x, from.y)) return [];
    const prev = new Map([[key(from.x, from.y), null]]), q = [from];
    for (let i = 0; i < q.length; i++) {
      const p = q[i];
      for (const [dx, dy] of DIRS) {
        const x = p.x + dx, y = p.y + dy, k = key(x, y);
        if (prev.has(k) || !walkable(h, x, y) || (blocked && blocked(x, y))) continue;
        prev.set(k, p);
        const n = { x, y };
        if (goal(x, y)) {
          const out = [];
          for (let c = n; c !== from; c = prev.get(key(c.x, c.y))) out.unshift(c);
          return out;
        }
        q.push(n);
      }
    }
    return null;
  }

  const touches = (h, x, y, id) => DIRS.some(([dx, dy]) => (h.furnAt[y + dy] || [])[x + dx] === id);

  // A tap at tile coords (fractional ok): furniture → walk next to it; floor → walk there; wall → nearest floor.
  function tap(h, from, tx, ty) {
    const x = Math.floor(tx), y = Math.floor(ty);
    const id = floor(h, x, y) ? h.furnAt[y][x] : -1;
    if (id >= 0) return { furn: id, path: path(h, from, (a, b) => touches(h, a, b, id)) || [] };
    let best = null, bd = Infinity;
    for (let j = 0; j < h.H; j++) for (let i = 0; i < h.W; i++) {
      const d = (i + 0.5 - tx) ** 2 + (j + 0.5 - ty) ** 2;
      if (walkable(h, i, j) && d < bd) { bd = d; best = { x: i, y: j }; }
    }
    return { furn: -1, path: path(h, from, (a, b) => a === best.x && b === best.y) || [] };
  }

  // Walking distance from the cop to every tile.
  function distances(h, from) {
    const d = new Map([[key(from.x, from.y), 0]]), q = [from];
    for (let i = 0; i < q.length; i++) for (const [dx, dy] of DIRS) {
      const x = q[i].x + dx, y = q[i].y + dy;
      if (walkable(h, x, y) && !d.has(key(x, y))) { d.set(key(x, y), d.get(key(q[i].x, q[i].y)) + 1); q.push({ x, y }); }
    }
    return d;
  }
  // How many steps the cop needs to stand next to furniture `id`.
  function reach(h, d, id) {
    let best = Infinity;
    for (const [k, v] of d) if (v < best && touches(h, k % 64, (k / 64) | 0, id)) best = v;
    return best;
  }

  // Next hiding spot: not the current one, and at least `far` steps away from the cop (else the farthest one).
  function chooseSpot(h, rnd, current, cop, far = 7) {
    const d = distances(h, cop);
    const spots = h.furn.filter(f => f.hide && f.id !== current).map(f => ({ id: f.id, r: reach(h, d, f.id) }));
    const ok = spots.filter(s => s.r >= far && s.r < Infinity);
    if (ok.length) return ok[(rnd() * ok.length) | 0].id;
    return spots.sort((a, b) => b.r - a.r)[0].id;
  }

  // The robber's run: jump out to the free side of `from` farthest from the cop, then walk next to `to`.
  // Avoids the cop's tile when it can.
  function escape(h, from, to, cop) {
    const d = distances(h, cop), f = h.furn[from], starts = [];
    for (let y = f.y - 1; y <= f.y + f.h; y++) for (let x = f.x - 1; x <= f.x + f.w; x++)
      if (walkable(h, x, y) && touches(h, x, y, from)) starts.push({ x, y, d: d.get(key(x, y)) ?? 99 });
    starts.sort((a, b) => b.d - a.d);
    const start = { x: starts[0].x, y: starts[0].y };
    const goal = (x, y) => touches(h, x, y, to);
    const steps = path(h, start, goal, (x, y) => x === cop.x && y === cop.y) || path(h, start, goal) || [];
    return { start, steps };
  }

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const Logic = { house, floor, walkable, path, touches, tap, chooseSpot, escape, distances, rng, COP_START: { x: 5, y: 27 } };
  if (typeof module !== 'undefined') module.exports = Logic; else root.Logic = Logic;
})(this);
