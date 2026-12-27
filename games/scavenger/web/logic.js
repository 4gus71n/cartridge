/* Scavenger rules: dungeon generator, drone simulation (runs the Python script), bunker economy. Pure, no DOM. */
(function (root) {
  'use strict';
  const Py = root.Py || require('./py.js');

  const W = 13, H = 17;
  const DIRS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
  const DIR_ALIAS = { n: 'n', e: 'e', s: 's', w: 'w', north: 'n', east: 'e', south: 's', west: 'w', up: 'n', down: 's', left: 'w', right: 'e' };

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const key = (x, y) => x + ',' + y;

  // ---------------------------------------------------------------- content
  const TIERS = [
    { rooms: 4, rad: 0, bots: 0, vault: false, loot: { food: 0.38, scrap: 0.57, decor: 0.05 } },
    { rooms: 5, rad: 1, bots: 0, vault: false, loot: { food: 0.3, scrap: 0.4, circuit: 0.25, decor: 0.05 } },
    { rooms: 6, rad: 0, bots: 2, vault: true, loot: { food: 0.3, scrap: 0.35, circuit: 0.25, decor: 0.1 } },
    { rooms: 6, rad: 2, bots: 3, vault: true, loot: { food: 0.3, scrap: 0.3, circuit: 0.25, decor: 0.15 } },
  ];
  const VAULT_LOOT = { food: 0.4, circuit: 0.3, decor: 0.3 };
  const DECOR = ['plant', 'poster', 'lamp', 'radio', 'rug', 'teddy', 'clock', 'globe', 'guitar', 'gnome', 'tank', 'painting'];
  const SLOTS = 6;

  // Hardware. Battery and cargo have levels; the rest are modules that add functions to the API.
  const BATTERY = [100, 150, 210, 280], CARGO = [3, 5, 8];
  const UPGRADES = [
    { id: 'battery', levels: [{ scrap: 4 }, { scrap: 8, circuit: 1 }, { scrap: 12, circuit: 3 }] },
    { id: 'cargo', levels: [{ scrap: 3 }, { scrap: 6, circuit: 2 }] },
    { id: 'scan', levels: [{ scrap: 5, circuit: 1 }], api: ['scan()'] },
    { id: 'nav', levels: [{ scrap: 4, circuit: 2 }], api: ['path_to(x, y)'] },
    { id: 'shield', levels: [{ scrap: 6, circuit: 1 }] },
    { id: 'lock', levels: [{ scrap: 3, circuit: 1 }], api: ['lock(d)', 'unlock(d)'] },
    { id: 'mine', levels: [{ scrap: 4, circuit: 2 }], api: ['mine()'] },
    { id: 'gun', levels: [{ scrap: 8, circuit: 3 }], api: ['shoot(d)'] },
  ];
  const MOD_OF = { scan: 'scan', path_to: 'nav', lock: 'lock', unlock: 'lock', mine: 'mine', shoot: 'gun' };
  const AMMO = 3, SCAN_R = 5, GUN_R = 6, RAD_COST = 3, OPS_PER_TICK = 150, MAX_OPS = 400000;
  const COST = { move: 1, bump: 1, pick: 1, wait: 1, scan: 2, nav: 1, lock: 1, mine: 1, shoot: 3, idle: 1 };

  function pickLoot(r, table) {
    let x = r();
    for (const [k, p] of Object.entries(table)) { if ((x -= p) < 0) return k; }
    return Object.keys(table)[0];
  }

  // ---------------------------------------------------------------- generator
  function generate(seed, tier) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const m = tryGenerate(seed * 31 + attempt, tier);
      if (m) return m;
    }
    throw new Error('generator failed'); // never seen in tests over thousands of seeds
  }

  function tryGenerate(seed, tier) {
    const r = rng(seed), T = TIERS[tier];
    const g = Array.from({ length: H }, () => Array(W).fill('#'));
    const rooms = [];
    for (let i = 0; i < 300 && rooms.length < T.rooms; i++) {
      const w = ri(r, 3, 5), h = ri(r, 3, 4);
      const x = ri(r, 1, W - 1 - w), y = ri(r, 1, H - 1 - h);
      if (rooms.some(o => x <= o.x + o.w && o.x <= x + w && y <= o.y + o.h && o.y <= y + h)) continue; // keep a wall between rooms
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    }
    if (rooms.length < T.rooms) return null;
    const inRoom = (x, y) => rooms.findIndex(o => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
    rooms.forEach(o => { for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) g[y][x] = '.'; });
    // Connect each room to the nearest earlier one with an L corridor.
    const carve = (x, y) => { if (g[y][x] === '#') g[y][x] = 'c'; };
    for (let i = 1; i < rooms.length; i++) {
      const a = rooms[i];
      let b = rooms[0];
      for (let j = 0; j < i; j++) if (Math.abs(rooms[j].cx - a.cx) + Math.abs(rooms[j].cy - a.cy) < Math.abs(b.cx - a.cx) + Math.abs(b.cy - a.cy)) b = rooms[j];
      const hFirst = r() < 0.5;
      let x = a.cx, y = a.cy;
      const walkX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); carve(x, y); } };
      const walkY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); carve(x, y); } };
      if (hFirst) { walkX(); walkY(); } else { walkY(); walkX(); }
    }
    // Doors: a corridor tile touching a room, in a straight passage (walls on both other sides).
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (g[y][x] !== 'c') continue;
      const touch = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inRoom(x + dx, y + dy) >= 0);
      const wallsLR = g[y][x - 1] === '#' && g[y][x + 1] === '#', wallsUD = g[y - 1][x] === '#' && g[y + 1][x] === '#';
      g[y][x] = touch && (wallsLR || wallsUD) ? '+' : '.';
    }
    const home = { x: rooms[0].cx, y: rooms[0].cy };
    g[home.y][home.x] = 'H';

    const items = new Map(), rad = new Set();
    const free = o => {
      const cells = [];
      for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) if (g[y][x] === '.' && !items.has(key(x, y))) cells.push([x, y]);
      return cells;
    };
    const place = (o, table) => {
      const cells = free(o);
      if (!cells.length) return;
      const [x, y] = cells[Math.floor(r() * cells.length)], kind = pickLoot(r, table);
      const n = kind === 'scrap' ? ri(r, 1, 2 + (tier >> 1)) : 1;
      items.set(key(x, y), { kind, n, decor: kind === 'decor' ? DECOR[Math.floor(r() * DECOR.length)] : null });
    };
    // Vault: a far room with every entrance locked.
    let vault = -1;
    if (T.vault) {
      let best = 0;
      rooms.forEach((o, i) => { const d = Math.abs(o.cx - home.x) + Math.abs(o.cy - home.y); if (i && d > best) { best = d; vault = i; } });
      const o = rooms[vault];
      for (let y = o.y - 1; y <= o.y + o.h; y++) for (let x = o.x - 1; x <= o.x + o.w; x++) {
        const ring = x === o.x - 1 || x === o.x + o.w || y === o.y - 1 || y === o.y + o.h;
        if (ring && g[y] && (g[y][x] === '.' || g[y][x] === '+')) g[y][x] = 'L';
      }
      place(o, VAULT_LOOT); place(o, VAULT_LOOT);
    }
    rooms.forEach((o, i) => { if (i && i !== vault) { place(o, T.loot); if (r() < 0.4) place(o, T.loot); } });
    // Radiation fills whole rooms (never home or the vault).
    const radRooms = rooms.map((o, i) => i).filter(i => i && i !== vault).sort(() => r() - 0.5).slice(0, T.rad);
    radRooms.forEach(i => { const o = rooms[i]; for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) rad.add(key(x, y)); });

    const map = { W, H, tier, seed, grid: g.map(row => row.join('')), home, items, rad, bots: [] };
    // Every item outside the vault must be reachable without unlocking anything.
    const reach = bfs(map, home.x, home.y, null);
    for (const [k] of items) {
      const [x, y] = k.split(',').map(Number);
      if (inRoom(x, y) !== vault && !reach.has(k)) return null;
    }
    // Patrol bots walk back and forth along a straight line, away from home.
    const cand = [...reach.keys()].map(k => k.split(',').map(Number)).filter(([x, y]) => Math.abs(x - home.x) + Math.abs(y - home.y) >= 6);
    for (let b = 0; b < T.bots && cand.length; b++) {
      for (let t = 0; t < 30; t++) {
        const [x, y] = cand[Math.floor(r() * cand.length)];
        const dirs = Object.values(DIRS).sort(() => r() - 0.5);
        let path = null;
        for (const [dx, dy] of dirs) {
          const p = [[x, y]];
          while (p.length < 6) {
            const [px, py] = p[p.length - 1], nx = px + dx, ny = py + dy;
            if (!walkable(map, nx, ny, false) || (nx === home.x && ny === home.y)) break;
            p.push([nx, ny]);
          }
          if (p.length >= 3) { path = p; break; }
        }
        if (path && !map.bots.some(o => o.path.some(([a, c]) => path.some(([e, f]) => a === e && c === f)))) { map.bots.push({ path }); break; }
      }
    }
    return map;
  }

  const tileAt = (map, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : map.grid[y][x]);
  function walkable(map, x, y, unlocked) {
    const t = tileAt(map, x, y);
    return t === '.' || t === '+' || t === 'H' || (unlocked && t === 'L');
  }
  // Distances from (sx, sy). grid override (live tiles) lets the sim see locks it changed.
  function bfs(map, sx, sy, grid) {
    const get = grid ? (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : grid[y][x]) : (x, y) => tileAt(map, x, y);
    const dist = new Map([[key(sx, sy), null]]), q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const d of ['n', 'e', 's', 'w']) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1], t = get(nx, ny), k = key(nx, ny);
        if (dist.has(k) || !(t === '.' || t === '+' || t === 'H')) continue;
        dist.set(k, { from: key(x, y), d });
        q.push([nx, ny]);
      }
    }
    return dist;
  }

  // ---------------------------------------------------------------- simulation
  class Halt { constructor(why) { this.why = why; } }

  function droneSpec(state) {
    return { energy: BATTERY[state.up.battery], cap: CARGO[state.up.cargo], mods: new Set(state.mods) };
  }

  // Runs the script against a map. Returns { frames, result, cargo, error, ticks }.
  // result: 'home' (loot kept) | 'stranded' (ended away from home) | 'destroyed' | 'battery' (ran flat away from home).
  function simulate(map, src, spec) {
    const grid = map.grid.map(row => row.split(''));
    const items = new Map([...map.items].map(([k, v]) => [k, Object.assign({}, v)]));
    const bots = map.bots.map(b => ({ path: b.path, i: 0, dir: 1, alive: true }));
    const mines = new Set();
    const d = { x: map.home.x, y: map.home.y, e: spec.energy, cargo: [], mines: AMMO, shots: AMMO };
    const frames = [];
    let line = 0, ops = 0, ev = [], dead = false;
    const botPos = b => b.path[b.i];
    const frame = () => {
      frames.push({ x: d.x, y: d.y, e: d.e, c: d.cargo.length, line, bots: bots.map(b => [...botPos(b), b.alive ? 1 : 0]), ev });
      ev = [];
    };
    frame();

    const spend = n => { d.e = Math.max(0, d.e - n); };
    const checkHit = (ox, oy) => {
      for (const b of bots) {
        if (!b.alive) continue;
        const [bx, by] = botPos(b);
        if (bx === d.x && by === d.y) return true;
        if (b.prev && b.prev[0] === d.x && b.prev[1] === d.y && bx === ox && by === oy) return true; // swapped places
      }
      return false;
    };
    // One unit of time: bots step, collisions resolve, a frame is recorded.
    function tick(ox = d.x, oy = d.y) {
      for (const b of bots) {
        b.prev = botPos(b);
        if (!b.alive || b.path.length < 2) continue;
        let ni = b.i + b.dir;
        if (ni < 0 || ni >= b.path.length) { b.dir = -b.dir; ni = b.i + b.dir; }
        const [nx, ny] = b.path[ni];
        if (grid[ny][nx] === 'L') { b.dir = -b.dir; continue; } // locked door: turn around
        b.i = ni;
        const k = key(nx, ny);
        if (mines.has(k)) { mines.delete(k); b.alive = false; ev.push(['boom', nx, ny]); }
      }
      if (checkHit(ox, oy)) { dead = true; ev.push(['dead', d.x, d.y]); frame(); throw new Halt('destroyed'); }
      frame();
      if (d.e <= 0) throw new Halt('battery');
    }
    const dirArg = (a, name, ln) => {
      if (a.length !== 1) throw new Py.PyError('TypeError', `${name}() takes 1 argument (a direction: N, E, S or W)`, ln);
      const k = typeof a[0] === 'string' ? DIR_ALIAS[a[0].toLowerCase()] : null;
      if (!k) throw new Py.PyError('ValueError', `${name}(): ${Py.repr(a[0])} is not a direction, use N, E, S or W`, ln);
      return k;
    };
    const noArgs = (a, name, ln) => { if (a.length) throw new Py.PyError('TypeError', `${name}() takes no arguments`, ln); };
    const kindAt = (x, y) => {
      if (bots.some(b => b.alive && botPos(b)[0] === x && botPos(b)[1] === y)) return 'bot';
      const t = x < 0 || y < 0 || x >= W || y >= H ? '#' : grid[y][x];
      if (t === '#') return 'wall';
      if (t === 'L') return 'locked';
      if (items.has(key(x, y))) return 'item';
      if (t === 'H') return 'home';
      if (mines.has(key(x, y))) return 'mine';
      if (t === '+') return 'door';
      if (map.rad.has(key(x, y))) return 'rad';
      return 'floor';
    };
    const moveCost = (x, y) => COST.move + (map.rad.has(key(x, y)) ? (spec.mods.has('shield') ? 1 : RAD_COST) : 0);

    const api = {
      N: 'n', E: 'e', S: 's', W: 'w',
      move(a, kw, ln) {
        const k = dirArg(a, 'move', ln), nx = d.x + DIRS[k][0], ny = d.y + DIRS[k][1];
        const t = nx < 0 || ny < 0 || nx >= W || ny >= H ? '#' : grid[ny][nx];
        if (t === '#' || t === 'L') { spend(COST.bump); ev.push(['bump', nx, ny]); tick(); return false; }
        const ox = d.x, oy = d.y;
        d.x = nx; d.y = ny;
        spend(moveCost(nx, ny));
        tick(ox, oy);
        return true;
      },
      look(a, kw, ln) { const k = dirArg(a, 'look', ln); return kindAt(d.x + DIRS[k][0], d.y + DIRS[k][1]); },
      here(a, kw, ln) { noArgs(a, 'here', ln); const k = kindAt(d.x, d.y); return k === 'bot' ? 'floor' : k; },
      pick(a, kw, ln) {
        noArgs(a, 'pick', ln);
        const k = key(d.x, d.y), it = items.get(k);
        spend(COST.pick);
        let ok = false;
        if (it && d.cargo.length < spec.cap) { items.delete(k); d.cargo.push(it); ev.push(['pick', d.x, d.y, it.kind]); ok = true; }
        else ev.push(['nopick', d.x, d.y, it ? 'full' : 'none']);
        tick();
        return ok;
      },
      wait(a, kw, ln) { noArgs(a, 'wait', ln); spend(COST.wait); tick(); return null; },
      pos() { return Py.tup([d.x, d.y]); },
      home() { return Py.tup([map.home.x, map.home.y]); },
      battery() { return d.e; },
      cargo() { return d.cargo.length; },
      capacity() { return spec.cap; },
      scan(a, kw, ln) {
        noArgs(a, 'scan', ln);
        spend(COST.scan);
        const found = [];
        for (const [k, it] of items) {
          const [x, y] = k.split(',').map(Number);
          if (Math.abs(x - d.x) + Math.abs(y - d.y) <= SCAN_R) found.push(Py.tup([it.kind, x, y]));
        }
        bots.forEach(b => { if (!b.alive) return; const [x, y] = botPos(b); if (Math.abs(x - d.x) + Math.abs(y - d.y) <= SCAN_R) found.push(Py.tup(['bot', x, y])); });
        ev.push(['scan', d.x, d.y]);
        tick();
        return found;
      },
      path_to(a, kw, ln) {
        if (a.length === 1 && Py.isTuple(a[0])) a = a[0];
        if (a.length !== 2) throw new Py.PyError('TypeError', 'path_to() takes x, y (or a (x, y) tuple)', ln);
        spend(COST.nav);
        const [tx, ty] = a, dist = bfs(map, d.x, d.y, grid);
        let k = key(tx, ty);
        if (!dist.has(k)) return [];
        const out = [];
        while (dist.get(k)) { const st = dist.get(k); out.push(st.d); k = st.from; }
        return out.reverse();
      },
      lock(a, kw, ln) { return setLock(dirArg(a, 'lock', ln), '+', 'L', 'lock'); },
      unlock(a, kw, ln) { return setLock(dirArg(a, 'unlock', ln), 'L', '+', 'unlock'); },
      mine(a, kw, ln) {
        noArgs(a, 'mine', ln);
        spend(COST.mine);
        let ok = false;
        if (d.mines > 0 && grid[d.y][d.x] !== 'H') { d.mines--; mines.add(key(d.x, d.y)); ev.push(['mine', d.x, d.y]); ok = true; }
        tick();
        return ok;
      },
      shoot(a, kw, ln) {
        const k = dirArg(a, 'shoot', ln);
        spend(COST.shoot);
        if (d.shots <= 0) { tick(); return false; }
        d.shots--;
        let x = d.x, y = d.y, hit = false;
        for (let i = 0; i < GUN_R; i++) {
          x += DIRS[k][0]; y += DIRS[k][1];
          const t = x < 0 || y < 0 || x >= W || y >= H ? '#' : grid[y][x];
          if (t === '#' || t === 'L') break;
          const b = bots.find(o => o.alive && botPos(o)[0] === x && botPos(o)[1] === y);
          if (b) { b.alive = false; hit = true; break; }
        }
        ev.push(['shot', d.x, d.y, x, y, hit ? 1 : 0]);
        tick();
        return hit;
      },
    };
    function setLock(k, from, to, what) {
      const x = d.x + DIRS[k][0], y = d.y + DIRS[k][1];
      spend(COST.lock);
      let ok = false;
      if (grid[y] && grid[y][x] === from && !bots.some(b => b.alive && botPos(b)[0] === x && botPos(b)[1] === y)) {
        grid[y][x] = to; ev.push([what, x, y]); ok = true;
      }
      tick();
      return ok;
    }
    for (const [fn, mod] of Object.entries(MOD_OF)) {
      if (!spec.mods.has(mod)) api[fn] = (a, kw, ln) => { throw new Py.PyError('NameError', `${fn}() needs the ${mod.toUpperCase()} module (Workshop)`, ln); };
    }

    let error = null, why = 'done';
    try {
      const prog = Py.compile(src);
      Py.run(prog, {
        builtins: api, seed: map.seed, maxDepth: 220,
        out: s => { ev.push(['say', String(s).slice(0, 80)]); },
        onOp: ln => {
          line = ln;
          if (++ops % OPS_PER_TICK === 0) { spend(COST.idle); tick(); }
          if (ops > MAX_OPS) throw new Halt('cpu');
        },
      });
    } catch (e) {
      if (e instanceof Halt) why = e.why;
      else if (e instanceof Py.PyError) { error = { type: e.type, msg: e.msg, line: e.line || line }; }
      else throw e;
    }
    if (ev.length) frame();
    const atHome = d.x === map.home.x && d.y === map.home.y;
    let result;
    if (dead) result = 'destroyed';
    else if (atHome) result = 'home';
    else result = why === 'battery' ? 'battery' : 'stranded';
    return { frames, result, cargo: result === 'home' ? d.cargo : [], lost: result === 'home' ? [] : d.cargo, error, ticks: frames.length - 1, why };
  }

  // ---------------------------------------------------------------- bunker economy
  const START_FOOD = 3, REPAIR = 3;
  const STARTER = `# Drone script: runs once, on its own, when you deploy.
# Depth-first search: explore, pick up loot, walk the
# same trail back home before the battery runs out.

back = {N: S, S: N, E: W, W: E}
step = {N: (0, -1), S: (0, 1), E: (1, 0), W: (-1, 0)}
seen = set()
trail = []

def explore():
    seen.add(pos())
    if here() == "item":
        pick()
    for d in [N, E, S, W]:
        # keep enough charge to walk the trail home
        if battery() <= len(trail) + 3:
            return
        if cargo() == capacity():
            return
        x, y = pos()
        dx, dy = step[d]
        if (x + dx, y + dy) in seen:
            continue
        if look(d) in ["wall", "locked", "bot"]:
            continue
        if move(d):
            trail.append(d)
            explore()
            move(back[trail.pop()])

explore()
print("home with", cargo(), "items")
`;

  function newGame(seed) {
    return { v: 1, seed: seed >>> 0, day: 1, food: START_FOOD, scrap: 0, circuit: 0, up: { battery: 0, cargo: 0 }, mods: [],
      decor: [], slots: Array(SLOTS).fill(null), code: STARTER, ran: false, log: [] };
  }

  // Three sites a day: always a quiet one, then riskier ones as days pass.
  function sites(state) {
    const r = rng(state.seed * 7919 + state.day * 104729);
    const hi = Math.min(3, 1 + Math.floor((state.day - 1) / 2));
    const tiers = [0, Math.min(hi, ri(r, 1, Math.max(1, hi))), state.day >= 3 ? ri(r, Math.max(1, hi - 1), hi) : 1];
    return tiers.map((tier, i) => ({ tier, seed: (state.seed * 131 + state.day * 977 + i * 31) >>> 0, name: Math.floor(r() * 1000) }));
  }

  function upgradeCost(state, id) {
    const u = UPGRADES.find(x => x.id === id);
    const lvl = id === 'battery' || id === 'cargo' ? state.up[id] : (state.mods.includes(id) ? 1 : 0);
    return lvl < u.levels.length ? u.levels[lvl] : null;
  }
  function canAfford(state, cost) { return !!cost && state.scrap >= (cost.scrap || 0) && state.circuit >= (cost.circuit || 0); }
  function buy(state, id) {
    const cost = upgradeCost(state, id);
    if (!canAfford(state, cost)) return false;
    state.scrap -= cost.scrap || 0; state.circuit -= cost.circuit || 0;
    if (id === 'battery' || id === 'cargo') state.up[id]++; else state.mods.push(id);
    return true;
  }

  // Bank the run's loot (only if the drone came home), pay repairs, then the day ends and you eat.
  function finishDay(state, run) {
    const got = { food: 0, scrap: 0, circuit: 0, decor: [] };
    for (const it of run.cargo) {
      if (it.kind === 'decor') { got.decor.push(it.decor); state.decor.push(it.decor); }
      else { got[it.kind] += it.n; state[it.kind] += it.n; }
    }
    const repair = run.result === 'destroyed' ? Math.min(REPAIR, state.scrap) : 0;
    state.scrap -= repair;
    state.food -= 1;
    const starved = state.food < 0;
    state.day += 1;
    return { got, repair, starved };
  }

  function place(state, slot, decorIndex) {
    // decorIndex into state.decor, or null to clear. Each owned item sits in at most one slot.
    if (slot < 0 || slot >= SLOTS) return;
    state.slots = state.slots.map(s => (s === decorIndex ? null : s));
    state.slots[slot] = decorIndex;
  }

  const Logic = { W, H, DIRS, TIERS, DECOR, SLOTS, UPGRADES, BATTERY, CARGO, AMMO, STARTER, START_FOOD, REPAIR, COST, RAD_COST, SCAN_R, GUN_R, MOD_OF,
    rng, generate, simulate, droneSpec, bfs, newGame, sites, upgradeCost, canAfford, buy, finishDay, place, key };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
