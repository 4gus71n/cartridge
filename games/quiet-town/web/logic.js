// Quiet Town rules: world generation, survival stats, services shutting down, containers, crafting, cooking,
// skills, farming. Pure (no DOM), node-tested. game.js draws it and turns taps into Logic calls.
(function (root) {
  'use strict';
  const W = 48, H = 60, DAY = 1440;
  const HUNGER = 45 / DAY, THIRST = 65 / DAY, STARVE = 55 / DAY, HEAL = 25 / DAY; // per game minute
  const LV = [0, 10, 30, 60, 100, 150];

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = v => Math.max(0, Math.min(100, v));
  const dayOf = t => Math.floor(t / DAY) + 1;
  const hourOf = t => Math.floor(t / 60) % 24;

  // ---------- data ----------
  const I = (en, es, o = {}) => ({ en, es, ...o });
  const ITEMS = {
    water: I('Water bottle', 'Botella de agua', { drink: 40, empty: 'bottle' }),
    dirty: I('Creek water', 'Agua del arroyo', { drink: 30, hurt: 12, empty: 'bottle' }),
    bottle: I('Empty bottle', 'Botella vacía'),
    milk: I('Milk', 'Leche', { food: 8, drink: 20, rot: 1 }),
    cheese: I('Cheese', 'Queso', { food: 20, rot: 1 }),
    eggs: I('Eggs', 'Huevos', { food: 18, rot: 5 }),
    eggs_c: I('Fried eggs', 'Huevos fritos', { food: 30, rot: 1, cooked: 1 }),
    chicken: I('Live chicken', 'Gallina viva'),
    ham: I('Ham', 'Jamón', { food: 25, rot: 1 }),
    bread: I('Bread', 'Pan', { food: 20, rot: 1 }),
    yogurt: I('Yogurt', 'Yogur', { food: 12, drink: 6, rot: 1 }),
    juice: I('Juice', 'Jugo', { food: 5, drink: 30, rot: 1 }),
    apple: I('Apple', 'Manzana', { food: 12, drink: 6, rot: 1 }),
    beans: I('Canned beans', 'Lata de porotos', { food: 35 }),
    soup: I('Canned soup', 'Sopa en lata', { food: 25, drink: 12 }),
    tuna: I('Canned tuna', 'Atún en lata', { food: 30 }),
    crackers: I('Crackers', 'Galletitas', { food: 15, drink: -4 }),
    peanut: I('Peanut butter', 'Pasta de maní', { food: 30, drink: -6 }),
    soda: I('Soda', 'Gaseosa', { food: 4, drink: 25 }),
    rice: I('Raw rice', 'Arroz crudo'),
    rice_c: I('Cooked rice', 'Arroz cocido', { food: 40, rot: 2, cooked: 1 }),
    berries: I('Berries', 'Moras', { food: 8, drink: 4, rot: 2 }),
    fish: I('Raw fish', 'Pescado crudo', { food: 10, hurt: 10, rot: 1 }),
    fish_c: I('Grilled fish', 'Pescado asado', { food: 38, rot: 2, cooked: 1 }),
    carrot: I('Carrot', 'Zanahoria', { food: 10, drink: 3, rot: 6, veg: 1 }),
    potato: I('Potato', 'Papa', { food: 7, rot: 8, veg: 1 }),
    tomato: I('Tomato', 'Tomate', { food: 8, drink: 8, rot: 5, veg: 1 }),
    rabbit: I('Raw rabbit', 'Conejo crudo', { food: 10, hurt: 10, rot: 1, game: 1 }),
    squirrel: I('Raw squirrel', 'Ardilla cruda', { food: 8, hurt: 10, rot: 1, game: 1 }),
    meat_c: I('Roast meat', 'Carne asada', { food: 45, rot: 2, cooked: 1 }),
    stew: I('Veggie stew', 'Guiso de verduras', { food: 55, drink: 20, rot: 2, cooked: 1 }),
    seed_carrot: I('Carrot seeds', 'Semillas de zanahoria', { seed: 'carrot' }),
    seed_potato: I('Potato seeds', 'Semillas de papa', { seed: 'potato' }),
    seed_tomato: I('Tomato seeds', 'Semillas de tomate', { seed: 'tomato' }),
    stick: I('Stick', 'Rama'), log: I('Log', 'Tronco'), stone: I('Stone', 'Piedra'),
    nails: I('Nails', 'Clavos'), rope: I('Rope', 'Soga'),
    axe: I('Axe', 'Hacha', { tool: 1 }), hammer: I('Hammer', 'Martillo', { tool: 1 }),
    flashlight: I('Flashlight', 'Linterna', { tool: 1, charge: 480 }),
    batteries: I('Batteries', 'Pilas'),
    lighter: I('Lighter', 'Encendedor', { tool: 1, charge: 12 }),
    drill: I('Fire drill', 'Taladro de fuego', { tool: 1 }),
    shovel: I('Shovel', 'Pala', { tool: 1 }), rod: I('Fishing rod', 'Caña de pescar', { tool: 1 }),
    book_fish: I('Fishing Basics', 'Pesca básica', { book: 'fish' }),
    book_farm: I('Home Gardening', 'Huerta en casa', { book: 'farm' }),
    book_rain: I('Catching Rain', 'Juntar la lluvia', { book: 'rain' }),
    book_wood: I('Woodworking 101', 'Carpintería 101', { book: 'wood' }),
    book_cook: I('Campfire Recipes', 'Recetas de fogón', { book: 'cook' }),
  };
  const SKILLS = {
    forage: I('Foraging', 'Recolección'), fish: I('Fishing', 'Pesca'), farm: I('Farming', 'Huerta'),
    cook: I('Cooking', 'Cocina'), carp: I('Carpentry', 'Carpintería'),
  };
  // need: items consumed, tools: kept, book: must be read, carp: carpentry level.
  const RECIPES = {
    campfire: { need: { stick: 3, stone: 3 }, spark: 1, mins: 30, place: 'campfire', xp: 5 },
    drill: { need: { stick: 3, rope: 1 }, skill: ['forage', 2], mins: 45, give: 'drill', xp: 5 },
    rod: { need: { stick: 2, rope: 1 }, book: 'fish', mins: 30, give: 'rod', xp: 5 },
    axe: { need: { stick: 2, stone: 2, rope: 1 }, carp: 1, mins: 45, give: 'axe', xp: 6 },
    plot: { need: { stick: 4 }, tools: ['shovel'], book: 'farm', mins: 60, place: 'plot', xp: 6 },
    crate: { need: { log: 4, nails: 6 }, tools: ['hammer'], book: 'wood', carp: 1, mins: 90, place: 'crate', xp: 10 },
    barrel: { need: { log: 3, nails: 4 }, tools: ['hammer'], book: 'rain', carp: 2, mins: 90, place: 'barrel', xp: 10 },
    wall: { need: { log: 2 }, mins: 20, place: 'wall', xp: 2 },
    trap: { need: { stick: 4, rope: 1 }, skill: ['forage', 1], mins: 30, place: 'trap', xp: 4 },
    door: { need: { log: 2, nails: 2 }, tools: ['hammer'], mins: 30, place: 'door', xp: 3 },
    coop: { need: { log: 4, nails: 4, stick: 2 }, tools: ['hammer'], carp: 1, mins: 90, place: 'coop', xp: 10 },
  };
  const PLACED = { campfire: I('Campfire', 'Fogata'), plot: I('Garden plot', 'Huerta'), crate: I('Storage crate', 'Cajón'), barrel: I('Rain barrel', 'Barril de lluvia'), wall: I('Log wall', 'Pared de troncos'), trap: I('Snare trap', 'Trampa'), coop: I('Chicken coop', 'Gallinero'), door: I('Door', 'Puerta') };
  // Cooking at a campfire (1 stick of fuel) or the stove (needs power). 'veg' = any vegetable.
  const COOK = {
    boil: { need: { dirty: 1 }, all: true, give: 'water' },
    fish_c: { need: { fish: 1 }, give: 'fish_c', xp: 5 },
    meat_c: { need: { game: 1 }, give: 'meat_c', xp: 5 },
    eggs_c: { need: { eggs: 2 }, give: 'eggs_c', xp: 3 },
    rice_c: { need: { rice: 1, water: 1 }, give: 'rice_c', ret: 'bottle', xp: 4 },
    stew: { need: { veg: 2, water: 1 }, give: 'stew', ret: 'bottle', book: 'cook', xp: 8 },
  };
  const CONTAINERS = ['fridge', 'pantry', 'shelf', 'cooler', 'toolbox', 'bookshelf', 'rack', 'crate'];
  const COLD = ['fridge', 'cooler'];
  const SLOTS = 16, CRATE_SLOTS = 24;
  const GRASS = ['plot', 'trap'];
  // Wooden things burn. A campfire next to one can set it alight; fire spreads to neighbours and rain puts it out.
  const FLAMMABLE = ['tree', 'bush', 'wall', 'door', 'crate', 'coop', 'trap', 'bench', 'barrel', 'bookshelf', 'pantry', 'bed', 'sofa', 'rack', 'plant'];
  const BURN_MINS = 120;
  const REFUND = { wall: { log: 1 }, door: { log: 1, nails: 1 }, trap: { stick: 2, rope: 1 } };

  // ---------- world ----------
  // Tiles: g grass, r road, f wood floor, k shop floor, # wall, d door, w creek, b bridge.
  function buildWorld(seed) {
    const r = rng(seed), t = [], objs = [], rooms = [];
    for (let y = 0; y < H; y++) t.push(new Array(W).fill('g'));
    const creekX = y => 42 + Math.round(Math.sin(y / 4.5) * 1.2);
    for (let y = 0; y < H; y++) { t[y][creekX(y)] = 'w'; t[y][creekX(y) + 1] = 'w'; }
    const road = (x, y) => { t[y][x] = t[y][x] === 'w' ? 'b' : 'r'; };
    for (let x = 0; x < W; x++) for (const y of [10, 11, 32, 33]) road(x, y);
    for (let y = 10; y < 54; y++) { road(16, y); road(17, y); }

    const add = (k, x, y, o = {}) => { const ob = { id: objs.length, k, x, y, ...o }; objs.push(ob); return ob; };
    // A house: walls, wood floor, door facing the road (top or bottom), kitchen on the far wall.
    function house(x, y, w, h, top, opt = {}) {
      room(x, y, w, h, 'f', top);
      const fx0 = x + 1, fx1 = x + w - 2, far = top ? y + h - 2 : y + 1, near = top ? y + 1 : y + h - 2;
      add('fridge', fx0, far, { fixed: opt.fridge }); add('stove', fx0 + 1, far); add('sink', fx0 + 2, far);
      add('pantry', fx0 + 3, far, { fixed: opt.pantry });
      add('bed', fx1, far);
      if (opt.books || r() < 0.6) add('bookshelf', fx1 - 1, far, { fixed: opt.books || [] });
      if (opt.tools || r() < 0.6) add('toolbox', fx1, near, { fixed: opt.tools || [] });
      add('plant', fx0, near, { deco: 1 });
      if (w > 9) add('sofa', fx1 - 2, near + (top ? 2 : -2), { deco: 1 });
    }
    function room(x, y, w, h, floor, top, doorW = 1) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++)
        t[j][i] = j === y || j === y + h - 1 || i === x || i === x + w - 1 ? '#' : floor;
      const dx = x + (w >> 1), dy = top ? y : y + h - 1;
      for (let i = 0; i < doorW; i++) { t[dy][dx - i] = 'd'; add('door', dx - i, dy); }
      rooms.push({ x, y, w, h, door: { x: dx, y: dy } });
    }
    const home = { x: 1, y: 13 };
    house(1, 13, 10, 8, true, {
      fridge: [['milk', 1, 4], ['cheese', 1, 5], ['eggs', 1, 4], ['ham', 1, 3], ['apple', 2, 6], ['bread', 1, 3]],
      pantry: [['water', 2], ['beans', 2], ['soup', 1], ['bottle', 2], ['rice', 1], ['lighter', 1]],
      books: [['book_fish', 1]], tools: [['rope', 1], ['nails', 4]],
    });
    house(1, 22, 10, 8, false, { books: [['book_farm', 1]] });
    house(1, 35, 10, 8, true, { books: [['book_wood', 1]], tools: [['hammer', 1]] });
    house(1, 44, 10, 8, false, { tools: [['shovel', 1], ['rope', 1]] });
    house(19, 23, 9, 8, false, { books: [['book_cook', 1]] });
    house(33, 13, 8, 8, true, { tools: [['nails', 6]] });
    house(32, 35, 9, 8, true, { books: [['book_farm', 1]] });
    house(19, 44, 9, 8, false, { tools: [['hammer', 1], ['nails', 6]] });
    house(30, 44, 9, 8, false, { books: [['book_rain', 1]] });
    // Supermarket: two aisles of shelves, coolers on the back wall, a water shelf.
    room(19, 13, 13, 9, 'k', true, 2);
    for (const x of [21, 22, 23, 27, 28, 29]) for (const y of [16, 18]) add('shelf', x, y);
    for (let x = 20; x <= 30; x += 2) add('cooler', x, 20);
    add('shelf', 20, 14, { fixed: [['water', 6], ['bottle', 3]], nolo: 1 });
    add('shelf', 30, 14, { fixed: [['water', 5]], nolo: 1 });
    // Hardware store: racks with tools, seeds and the rain book.
    room(19, 35, 11, 8, 'k', true, 2);
    add('rack', 20, 41, { fixed: [['axe', 1], ['rope', 2], ['flashlight', 1]] });
    add('rack', 22, 41, { fixed: [['shovel', 1], ['seed_carrot', 4]] });
    add('rack', 24, 41, { fixed: [['seed_tomato', 4], ['seed_potato', 4]] });
    add('rack', 26, 41, { fixed: [['hammer', 1], ['nails', 20]] });
    add('rack', 28, 41, { fixed: [['book_rain', 1], ['bottle', 4], ['batteries', 4], ['lighter', 2]] });
    for (const x of [21, 22, 26, 27]) add('rack', x, 38, { fixed: [], nolo: 0 });

    // Nature: woods at the edges, a park by the creek, a few trees in yards. Keep doors and walls clear.
    const near = (x, y, ch, d = 1) => { for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if ((t[y + j] || [])[x + i] === ch) return true; return false; };
    const taken = new Set(objs.map(o => o.x + ',' + o.y));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (t[y][x] !== 'g' || near(x, y, '#') || near(x, y, 'd', 2) || near(x, y, 'r') || near(x, y, 'b')) continue;
      const woods = y < 9 || y > 54 || x > 44, park = x >= 30 && x <= 40 && y >= 23 && y <= 30;
      const p = r(), dens = woods ? 0.34 : park ? 0.07 : 0.025;
      let k = null;
      if (p < dens) k = 'tree'; else if (p < dens + (woods || park ? 0.035 : 0.006)) k = 'bush'; else if (p < dens + (woods ? 0.06 : 0.012)) k = 'rock';
      if (k && !taken.has(x + ',' + y)) { add(k, x, y); taken.add(x + ',' + y); }
    }
    // Guaranteed close to home: a bush and a rock pile in the front yard, a tree behind it.
    for (const [k, x, y] of [['bush', 12, 14], ['rock', 13, 17], ['tree', 13, 20], ['tree', 4, 2], ['rock', 7, 5]])
      if (!taken.has(x + ',' + y)) { add(k, x, y); taken.add(x + ',' + y); }
    for (const [x, y] of [[33, 25], [35, 28], [31, 29]]) if (!taken.has(x + ',' + y)) add('bench', x, y, { deco: 1 });
    // Runaway chickens: a few in the park, a couple in back yards.
    for (const [x, y] of [[32, 24], [36, 26], [34, 30], [38, 23], [12, 49], [29, 52]]) if (!taken.has(x + ',' + y)) { add('chicken', x, y); taken.add(x + ',' + y); }

    const tiles = t.map(row => row.join(''));
    // Drop nature objects nobody can reach (boxed in by trees).
    const world = { W, H, tiles, rooms, home };
    const reach = flood(world, objs, home.x + 5, home.y + 1);
    const kept = objs.filter(o => o.deco || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach.has((o.x + dx) + ',' + (o.y + dy))));
    kept.forEach((o, i) => { o.id = i; });
    world.objs = kept;
    return world;
  }
  const walkTile = ch => 'grfkdb'.includes(ch);
  function flood(world, objs, x0, y0) {
    const occ = new Set(objs.filter(o => o.k !== 'door').map(o => o.x + ',' + o.y)), seen = new Set([x0 + ',' + y0]), q = [[x0, y0]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key) || occ.has(key) || !walkTile(world.tiles[ny][nx])) continue;
        seen.add(key); q.push([nx, ny]);
      }
    }
    return seen;
  }

  const LOOT = {
    fridge: [['milk', 1], ['cheese', 1], ['eggs', 1], ['ham', 1], ['yogurt', 2], ['juice', 1], ['apple', 3], ['bread', 1], ['carrot', 2]],
    pantry: [['beans', 2], ['soup', 2], ['tuna', 2], ['crackers', 1], ['peanut', 1], ['soda', 2], ['rice', 2], ['water', 2], ['bottle', 2]],
    shelf: [['beans', 3], ['soup', 3], ['tuna', 3], ['crackers', 2], ['peanut', 2], ['rice', 2], ['soda', 3]],
    cooler: [['milk', 2], ['cheese', 2], ['ham', 2], ['yogurt', 2], ['juice', 2], ['eggs', 2], ['apple', 3], ['bread', 2], ['potato', 3], ['tomato', 2]],
    toolbox: [['nails', 5], ['rope', 1], ['bottle', 1], ['flashlight', 1], ['batteries', 2], ['lighter', 1]],
    bookshelf: [], rack: [['nails', 4], ['rope', 1], ['bottle', 1]], crate: [],
  };
  function fill(o, r) {
    const items = [];
    const put = (id, n, s) => { const d = ITEMS[id]; if (d.charge) for (let i = 0; i < n; i++) items.push({ id, n: 1, u: d.charge }); else items.push(d.rot ? { id, n, s: s || 2 + Math.floor(r() * 7) } : { id, n }); };
    for (const [id, n, s] of o.fixed || []) put(id, n, s);
    const table = LOOT[o.k], picks = o.nolo || !table.length ? 0 : o.fixed && o.fixed.length ? Math.floor(r() * 2) : 1 + Math.floor(r() * 4);
    for (let i = 0; i < picks; i++) { const [id, max] = table[Math.floor(r() * table.length)]; put(id, 1 + Math.floor(r() * max)); }
    return merge(items);
  }
  function merge(items) {
    const out = [];
    for (const it of items) { const m = it.u === undefined && out.find(o => o.id === it.id && o.s === it.s && o.u === undefined); if (m) m.n += it.n; else out.push({ ...it }); }
    return out;
  }

  function newGame(seed) {
    const w = buildWorld(seed), r = rng(seed ^ 0x9e3779b9);
    const objs = w.objs.map(o => {
      const ob = { id: o.id, k: o.k, x: o.x, y: o.y };
      if (o.deco) ob.deco = 1;
      if (CONTAINERS.includes(o.k)) ob.items = fill(o, r);
      return ob;
    });
    const bed = objs.find(o => o.k === 'bed');
    const s = {
      v: 1, seed, t: 8 * 60, x: bed.x, y: bed.y - 1, face: -1,
      hunger: 70, thirst: 60, health: 100, inv: [], xp: { forage: 0, fish: 0, farm: 0, cook: 0, carp: 0 }, books: [],
      objs, waterOff: 6 * DAY + Math.floor(r() * 12) * 60, powerOff: 13 * DAY + Math.floor(r() * 12) * 60,
      flags: {}, dead: false, rev: 0, fog: new Array(W * H).fill(0),
    };
    reveal(s);
    return s;
  }

  // ---------- fog of war ----------
  // You only see what you've explored. Outside: a circle around you, but not into buildings you haven't entered.
  // Inside a building: the whole room (and a little around you).
  const roomAt = (s, x, y) => world(s).rooms.find(r => x > r.x && x < r.x + r.w - 1 && y > r.y && y < r.y + r.h - 1);
  function reveal(s, R = 5) {
    if (!s.fog) s.fog = new Array(W * H).fill(0);
    const here = roomAt(s, s.x, s.y);
    if (here) for (let y = here.y; y < here.y + here.h; y++) for (let x = here.x; x < here.x + here.w; x++) s.fog[y * W + x] = 1;
    const r = here ? 2 : R;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = s.x + dx, y = s.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= H || dx * dx + dy * dy > r * r + 1) continue;
      const rm = roomAt(s, x, y);
      if (rm && rm !== here) continue;
      s.fog[y * W + x] = 1;
    }
  }
  const seen = (s, x, y) => x >= 0 && y >= 0 && x < W && y < H && !!s.fog[y * W + x];

  // ---------- queries ----------
  const level = xp => LV.filter(v => xp >= v).length - 1;
  const lvl = (s, k) => level(s.xp[k]);
  const waterOn = s => s.t < s.waterOff;
  const powerOn = s => s.t < s.powerOff;
  const sputter = s => waterOn(s) && s.t >= s.waterOff - 20 * 60;
  const flicker = s => powerOn(s) && s.t >= s.powerOff - 20 * 60;
  // Rain: a deterministic block of hours on ~a third of the days (never day 1).
  // Weather, one kind per day: clear 40 %, cloudy 25 %, rain 25 %, storm 10 % (day 1 is always clear).
  // Rain and storms fall in one block of hours; storms throw lightning that can set trees on fire.
  function weatherOf(s, d) {
    if (d < 2) return { kind: 'clear' };
    const r = rng(s.seed * 31 + d * 7919), v = r();
    const kind = v < 0.4 ? 'clear' : v < 0.65 ? 'cloudy' : v < 0.9 ? 'rain' : 'storm';
    if (kind === 'clear' || kind === 'cloudy') return { kind };
    return { kind, start: (d - 1) * DAY + Math.floor(r() * 20) * 60, len: (kind === 'storm' ? 2 + Math.floor(r() * 3) : 2 + Math.floor(r() * 5)) * 60 };
  }
  function rainOf(s, d) { const w = weatherOf(s, d); return w.start === undefined ? null : w; }
  const storming = (s, t = s.t) => raining(s, t) && weatherOf(s, dayOf(t)).kind === 'storm';
  // What the sky looks like right now: clear | cloudy | rain | storm.
  function sky(s, t = s.t) { const w = weatherOf(s, dayOf(t)); return raining(s, t) ? w.kind : w.kind === 'cloudy' ? 'cloudy' : w.start !== undefined && t < w.start ? 'cloudy' : 'clear'; }
  function raining(s, t = s.t) { const rn = rainOf(s, dayOf(t)); return !!rn && t >= rn.start && t < rn.start + rn.len; }
  const darkness = t => { // 0 day … 1 deep night
    const m = t % DAY / 60;
    if (m >= 7 && m < 18.5) return 0;
    if (m >= 18.5 && m < 20.5) return (m - 18.5) / 2;
    if (m >= 5 && m < 7) return 1 - (m - 5) / 2;
    return 1;
  };

  // Occupancy, cached per object revision.
  let cache = { s: null, rev: -1, grid: null };
  function occ(s) {
    if (cache.s === s && cache.rev === s.rev) return cache.grid;
    const grid = new Int32Array(W * H).fill(-1);
    for (const o of s.objs) if (o.k !== 'gone') grid[o.y * W + o.x] = o.id;
    cache = { s, rev: s.rev, grid };
    return grid;
  }
  const worldCache = new Map();
  const world = s => { if (!worldCache.has(s.seed)) worldCache.set(s.seed, buildWorld(s.seed)); return worldCache.get(s.seed); };
  const tile = (s, x, y) => x < 0 || y < 0 || x >= W || y >= H ? '#' : world(s).tiles[y][x];
  const objAt = (s, x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return null; const id = occ(s)[y * W + x]; return id < 0 ? null : s.objs[id]; };
  const free = (s, x, y) => walkTile(tile(s, x, y)) && !objAt(s, x, y);
  // Doors (open or closed) don't stop you: you open them as you walk through.
  const passable = (s, x, y) => { const o = objAt(s, x, y); return walkTile(tile(s, x, y)) && (!o || o.k === 'door'); };

  // BFS path (4-dir) from the player to any tile where goal(x, y) holds. Returns steps (start excluded) or null.
  function path(s, goal, from = s) {
    const prev = new Map(), k0 = from.x + ',' + from.y, q = [[from.x, from.y]];
    prev.set(k0, null);
    while (q.length) {
      const [x, y] = q.shift();
      if (goal(x, y)) {
        const out = []; let k = x + ',' + y;
        while (k !== k0) { const [a, b] = k.split(',').map(Number); out.unshift({ x: a, y: b }); k = prev.get(k); }
        return out;
      }
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
        if (prev.has(key) || !passable(s, nx, ny)) continue;
        prev.set(key, x + ',' + y); q.push([nx, ny]);
      }
    }
    return null;
  }
  const adj = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by) === 1;
  // Tap on a tile: an object or water → walk next to it; ground → walk onto it.
  function tapTarget(s, x, y) {
    const o = objAt(s, x, y), ch = tile(s, x, y);
    if (o && !o.deco) return { target: o, path: path(s, (a, b) => adj(a, b, x, y)) };
    if (ch === 'w') return { target: { k: 'water', x, y }, path: path(s, (a, b) => adj(a, b, x, y)) };
    if (free(s, x, y)) return { target: null, path: path(s, (a, b) => a === x && b === y) };
    return { target: null, path: null };
  }

  // ---------- inventory ----------
  // 'veg' and 'game' are wildcards for any vegetable / any trapped animal.
  const match = (id, it) => id === 'veg' ? ITEMS[it.id].veg : id === 'game' ? ITEMS[it.id].game : it.id === id;
  const count = (list, id) => list.filter(i => match(id, i)).reduce((n, i) => n + i.n, 0);
  const spoiled = (s, it) => it.s !== undefined && dayOf(s.t) > it.s;
  // Charged things (flashlight battery, lighter uses) never stack: each keeps its own `u`.
  function give(s, id, n = 1, sp, list = s.inv, max = SLOTS) {
    const d = ITEMS[id], ss = sp !== undefined ? sp : d.rot ? dayOf(s.t) + d.rot : undefined;
    if (d.charge) { if (list.length + n > max) return false; for (let i = 0; i < n; i++) list.push({ id, n: 1, u: d.charge }); return true; }
    const m = list.find(i => i.id === id && i.s === ss);
    if (m) { m.n += n; return true; }
    if (list.length >= max) return false;
    list.push(ss === undefined ? { id, n } : { id, n, s: ss });
    return true;
  }
  function take(s, id, n = 1, list = s.inv) {
    // Oldest (soonest to spoil) first.
    const pool = list.filter(i => match(id, i)).sort((a, b) => (a.s || 1e9) - (b.s || 1e9));
    for (const it of pool) {
      const k = Math.min(n, it.n); it.n -= k; n -= k;
      if (!it.n) list.splice(list.indexOf(it), 1);
      if (!n) break;
    }
  }
  const has = (s, need) => Object.entries(need).every(([id, n]) => count(s.inv, id) >= n);
  const hasTool = (s, id) => count(s.inv, id) > 0;

  // ---------- time ----------
  const msg = (k, p) => ({ k, p });
  const cross = (a, b, x) => a < x && b >= x;
  function tick(s, mins) {
    const out = [];
    while (mins > 0 && !s.dead) {
      const step = Math.min(mins, 10), t0 = s.t; mins -= step; s.t += step;
      const h0 = s.hunger, th0 = s.thirst;
      s.hunger = clamp(s.hunger - step * HUNGER); s.thirst = clamp(s.thirst - step * THIRST);
      if (s.hunger <= 0 || s.thirst <= 0) s.health = clamp(s.health - step * STARVE);
      else if (s.hunger > 25 && s.thirst > 25) s.health = clamp(s.health + step * HEAL);
      if (h0 > 20 && s.hunger <= 20) out.push(msg('hungry'));
      if (th0 > 20 && s.thirst <= 20) out.push(msg('thirsty'));
      if (s.health <= 0) { s.dead = true; out.push(msg('dead')); }
      if (cross(t0, s.t, s.waterOff - 20 * 60)) out.push(msg('sputter'));
      if (cross(t0, s.t, s.waterOff)) out.push(msg('water_off'));
      if (cross(t0, s.t, s.powerOff - 20 * 60)) out.push(msg('flicker'));
      if (cross(t0, s.t, s.powerOff)) {
        out.push(msg('power_off'));
        const last = dayOf(s.powerOff) + 1;
        for (const o of s.objs) if (COLD.includes(o.k)) for (const it of o.items) if (it.s !== undefined) it.s = Math.min(it.s, last);
      }
      const rn = raining(s);
      if (rn && !raining(s, t0)) out.push(msg('rain'));
      if (rn && Math.floor(t0 / 60) !== Math.floor(s.t / 60))
        for (const o of s.objs) { if (o.k === 'barrel') o.w = Math.min(10, (o.w || 0) + 1); if (o.k === 'plot' && o.crop) o.wet = 1; }
      wander(s);
      burn(s, out);
      if (s.light) {
        const fl = s.inv.find(i => i.id === 'flashlight' && i.u > 0);
        if (fl) fl.u = Math.max(0, fl.u - step);
        if (!fl || !fl.u) { s.light = 0; out.push(msg('battery_dead')); }
      }
      if (storming(s)) {
        const r = rng(Math.imul(s.seed, 40503) + s.t * 17);
        if (r() < 0.05) {
          const trees = s.objs.filter(o => o.k === 'tree' && !o.fire);
          const hit = trees[Math.floor(r() * trees.length)];
          if (hit) { ignite(s, hit, []); out.push(msg('lightning', { x: hit.x, y: hit.y })); }
        }
      }
      if (cross(t0, s.t, (dayOf(s.t) - 1) * DAY + 19 * 60)) {
        const k = weatherOf(s, dayOf(s.t) + 1).kind;
        if (k !== 'clear') out.push(msg('forecast', { k }));
      }
      if (Math.floor(t0 / 60) !== Math.floor(s.t / 60)) hourly(s, Math.floor(s.t / 60), out);
      if (dayOf(t0) !== dayOf(s.t)) {
        for (const o of s.objs) if (o.k === 'plot' && o.crop) { if (o.wet) o.g = (o.g || 0) + 1; o.wet = 0; }
        for (const o of s.objs) if (o.k === 'coop' && o.hens) o.eggs = Math.min(12, (o.eggs || 0) + o.hens);
        out.push(msg('new_day', { d: dayOf(s.t) }));
      }
    }
    return out;
  }
  // Once per game hour: traps may catch something (more trees around and bait = better odds).
  function hourly(s, hour, out) {
    for (const o of s.objs) {
      if (o.k !== 'trap' || o.catch) continue;
      const r = rng(s.seed ^ (hour * 131 + o.id * 7919));
      let trees = 0;
      for (const q of s.objs) if ((q.k === 'tree' || q.k === 'bush') && Math.abs(q.x - o.x) <= 2 && Math.abs(q.y - o.y) <= 2) trees++;
      const p = (0.01 + 0.012 * Math.min(5, trees)) * (o.bait ? 2.5 : 1);
      if (r() < p) { o.catch = r() < 0.55 ? 'rabbit' : 'squirrel'; o.bait = 0; out.push(msg('trap_caught')); }
    }
  }
  // Loose chickens peck around: every 10 game minutes each may step to a free grass tile (never onto you).
  function ignite(s, o, out) {
    if (!FLAMMABLE.includes(o.k) || o.fire) return false;
    if (!s.objs.some(q => q.fire)) out.push(msg('fire_start', { k: o.k }));
    o.fire = s.t; return true;
  }
  function burn(s, out) {
    const wet = raining(s), lit = s.objs.filter(o => o.fire || o.k === 'campfire');
    if (!lit.length) return;
    let hot = false;
    for (const o of lit) {
      const r = rng(Math.imul(s.seed, 2654435761) + s.t * 31 + o.id * 977);
      if (o.fire && wet && r() < 0.3) { o.fire = 0; out.push(msg('rain_out')); continue; }
      if (o.k === 'campfire' && wet) continue;
      const p = o.k === 'campfire' ? 0.15 : wet ? 0.05 : 0.2;
      for (const [dx, dy] of AROUND) { const q = objAt(s, o.x + dx, o.y + dy); if (q && r() < p) ignite(s, q, out); }
      if (o.fire && Math.max(Math.abs(o.x - s.x), Math.abs(o.y - s.y)) <= 1) hot = true;
      if (o.fire && s.t - o.fire >= BURN_MINS) {
        o.fire = 0; delete o.items; delete o.hens;
        o.k = o.k === 'tree' ? 'stump' : 'gone'; o.burnt = 1; s.rev++;
      }
    }
    if (hot) { s.health = clamp(s.health - 4); if (!s.flags.hotWarned || s.t - s.flags.hotWarned > 60) { s.flags.hotWarned = s.t; out.push(msg('too_hot')); } }
  }
  function wander(s) {
    for (const o of s.objs) {
      if (o.k !== 'chicken') continue;
      const r = rng(s.seed ^ (s.t * 7 + o.id * 13));
      if (r() > 0.35) continue;
      const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(r() * 4)];
      const x = o.x + dx, y = o.y + dy;
      if (free(s, x, y) && tile(s, x, y) === 'g' && (x !== s.x || y !== s.y)) { o.x = x; o.y = y; s.rev++; }
    }
  }
  function gain(s, k, n, out) {
    const before = lvl(s, k); s.xp[k] += n;
    if (lvl(s, k) > before) out.push(msg('levelup', { skill: k, lv: lvl(s, k) }));
  }
  const growDays = s => lvl(s, 'farm') >= 3 ? 3 : 4;

  // ---------- actions on world things ----------
  // Each: { id, ok, why } — `why` is a message key shown on disabled buttons.
  // Making fire: a lighter (12 uses) or a fire drill (slow, never runs out).
  const lighterOf = s => s.inv.find(i => i.id === 'lighter' && i.u > 0);
  const canSpark = s => !!lighterOf(s) || hasTool(s, 'drill');
  function spark(s, out) {
    const l = lighterOf(s);
    if (l) { l.u--; if (!l.u) { s.inv.splice(s.inv.indexOf(l), 1); out.push(msg('lighter_empty')); } }
    else out.push(...tick(s, 20));
  }
  function actions(s, o) {
    const list = baseActions(s, o);
    if (FLAMMABLE.includes(o.k) && !o.fire && canSpark(s)) list.push({ id: 'burn', ok: true, why: null });
    return list;
  }
  function baseActions(s, o) {
    const A = (id, ok = true, why) => ({ id, ok, why: ok ? null : why });
    const bottles = count(s.inv, 'bottle') > 0;
    if (o.fire) return [A('douse', count(s.inv, 'water') + count(s.inv, 'dirty') > 0, 'no_water_bottle')];
    switch (o.k) {
      case 'water': return [A('drink'), A('fill', bottles, 'no_bottle'), A('fish', hasTool(s, 'rod'), 'no_rod')];
      case 'sink': return [A('drink', waterOn(s), 'no_water'), A('fill', waterOn(s) && bottles, waterOn(s) ? 'no_bottle' : 'no_water')];
      case 'stove': return [A('cook', powerOn(s), 'no_power')];
      case 'campfire': return [A('cook', count(s.inv, 'stick') > 0, 'no_fuel')];
      case 'bed': return [A('sleep')];
      case 'tree': return [A('sticks', s.t >= (o.cd || 0), 'later'), A('chop', hasTool(s, 'axe'), 'no_axe')];
      case 'stump': return [];
      case 'wall': return [A('remove')];
      case 'door': return [A(o.open ? 'close' : 'open_door'), ...(o.built ? [A('remove')] : [])];
      case 'chicken': return [A('catch', adj(o.x, o.y, s.x, s.y), 'too_far')];
      case 'coop': return [A('add_hen', count(s.inv, 'chicken') > 0, 'no_hen'), A('eggs', (o.eggs || 0) > 0, o.hens ? 'no_eggs' : 'no_hens')];
      case 'trap': {
        if (o.catch) return [A('collect')];
        const bait = count(s.inv, 'berries') + count(s.inv, 'carrot') > 0;
        return [o.bait ? A('bait', false, 'baited') : A('bait', bait, 'no_bait'), A('remove')];
      }
      case 'rock': return [A('stone', s.t >= (o.cd || 0), 'later')];
      case 'bush': return [A('pick', s.t >= (o.ready || 0), 'not_ripe')];
      case 'barrel': return [A('drink', (o.w || 0) > 0, 'empty'), A('fill', (o.w || 0) > 0 && bottles, (o.w || 0) > 0 ? 'no_bottle' : 'empty')];
      case 'plot': {
        if (!o.crop) {
          const seeds = s.inv.filter(i => ITEMS[i.id].seed).map(i => A('plant:' + i.id));
          return seeds.length ? seeds : [A('plant', false, 'no_seeds')];
        }
        if ((o.g || 0) >= growDays(s)) return [A('harvest')];
        return [A('water', !o.wet && count(s.inv, 'water') > 0, o.wet ? 'watered' : 'no_water_bottle')];
      }
      default: return CONTAINERS.includes(o.k) ? [A('open')] : [];
    }
  }

  function act(s, o, id, r = Math.random) {
    const out = [], spend = m => out.push(...tick(s, m));
    const ok = actions(s, o).find(a => a.id === id);
    if (!ok || !ok.ok) return [msg(ok ? ok.why : 'cant')];
    const [verb, arg] = id.split(':');
    switch (verb) {
      case 'open': if (!o.seen) { o.seen = 1; spend(5); } break;
      case 'drink': {
        const bad = o.k === 'water';
        if (o.k === 'barrel') o.w--;
        s.thirst = 100; if (bad) s.health = clamp(s.health - 10);
        out.push(msg(bad ? 'drank_dirty' : sputter(s) && o.k === 'sink' ? 'drank_sputter' : 'drank'));
        spend(3); break;
      }
      case 'fill': {
        let n = count(s.inv, 'bottle');
        if (o.k === 'barrel') { n = Math.min(n, o.w); o.w -= n; }
        take(s, 'bottle', n); give(s, o.k === 'water' ? 'dirty' : 'water', n);
        out.push(msg(o.k === 'water' ? 'filled_dirty' : 'filled', { n })); spend(5); break;
      }
      case 'fish': {
        spend(30);
        if (r() < 0.3 + 0.1 * lvl(s, 'fish')) {
          if (!give(s, 'fish', 1)) { out.push(msg('bag_full')); break; }
          out.push(msg('caught')); gain(s, 'fish', 5, out);
        } else { out.push(msg('no_bite')); gain(s, 'fish', 2, out); }
        break;
      }
      case 'sleep': {
        const h = hourOf(s.t), until = h >= 19 || h < 5;
        const mins = until ? ((7 * 60 - s.t % DAY) + DAY) % DAY : 180;
        out.push(msg(until ? 'slept' : 'napped')); spend(mins); break;
      }
      case 'sticks': {
        const n = 1 + (r() < 0.5) + (lvl(s, 'forage') >= 2);
        if (!give(s, 'stick', n)) return [msg('bag_full')];
        o.cd = s.t + 12 * 60; out.push(msg('got', { id: 'stick', n })); gain(s, 'forage', 2, out); spend(15); break;
      }
      case 'chop': {
        if (!give(s, 'log', 2)) return [msg('bag_full')];
        give(s, 'stick', 1); o.k = 'stump'; s.rev++;
        out.push(msg('got', { id: 'log', n: 2 })); gain(s, 'carp', 4, out); spend(60); break;
      }
      case 'stone': {
        const n = 1 + (r() < 0.4);
        if (!give(s, 'stone', n)) return [msg('bag_full')];
        o.cd = s.t + 6 * 60; out.push(msg('got', { id: 'stone', n })); gain(s, 'forage', 1, out); spend(15); break;
      }
      case 'pick': {
        const n = 2 + Math.floor(lvl(s, 'forage') / 2);
        if (!give(s, 'berries', n)) return [msg('bag_full')];
        o.ready = s.t + 3 * DAY; out.push(msg('got', { id: 'berries', n })); gain(s, 'forage', 4, out); spend(10); break;
      }
      case 'plant': {
        o.crop = ITEMS[arg].seed; o.g = 0; o.wet = raining(s) ? 1 : 0; take(s, arg, 1);
        out.push(msg('planted', { id: o.crop })); gain(s, 'farm', 3, out); spend(15); break;
      }
      case 'water': take(s, 'water', 1); give(s, 'bottle', 1); o.wet = 1; out.push(msg('watered_plot')); spend(5); break;
      case 'harvest': {
        const n = 2 + Math.floor(lvl(s, 'farm') / 2), crop = o.crop;
        if (!give(s, crop, n)) return [msg('bag_full')];
        if (r() < 0.6) give(s, 'seed_' + crop, 1);
        o.crop = null; o.g = 0; o.wet = 0;
        out.push(msg('got', { id: crop, n })); gain(s, 'farm', 8, out); spend(15); break;
      }
      case 'remove': {
        for (const [k, n] of Object.entries(REFUND[o.k])) give(s, k, n);
        out.push(msg('removed', { k: o.k })); o.k = 'gone'; s.rev++; spend(10); break;
      }
      case 'burn': spark(s, out); ignite(s, o, out); spend(5); break;
      case 'douse': {
        take(s, count(s.inv, 'dirty') ? 'dirty' : 'water', 1); give(s, 'bottle', 1);
        o.fire = 0; out.push(msg('doused')); spend(5); break;
      }
      case 'open_door': o.open = 1; out.push(msg('door_opened')); break;
      case 'close': o.open = 0; out.push(msg('door_closed')); break;
      case 'bait': take(s, count(s.inv, 'berries') ? 'berries' : 'carrot', 1); o.bait = 1; out.push(msg('baited_trap')); spend(5); break;
      case 'catch': {
        spend(5);
        if (r() < 0.4 + 0.1 * lvl(s, 'forage')) {
          if (!give(s, 'chicken', 1)) return [msg('bag_full')];
          o.k = 'gone'; s.rev++; out.push(msg('caught_hen')); gain(s, 'forage', 4, out);
        } else {
          for (let i = 0; i < 2; i++) { // flap away from you
            const best = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: o.x + dx, y: o.y + dy }))
              .filter(p => free(s, p.x, p.y) && 'gr'.includes(tile(s, p.x, p.y)) && (p.x !== s.x || p.y !== s.y))
              .sort((a, b) => Math.abs(b.x - s.x) + Math.abs(b.y - s.y) - Math.abs(a.x - s.x) - Math.abs(a.y - s.y))[0];
            if (best) { o.x = best.x; o.y = best.y; s.rev++; }
          }
          out.push(msg('hen_fled')); gain(s, 'forage', 1, out);
        }
        break;
      }
      case 'add_hen': { const n = count(s.inv, 'chicken'); take(s, 'chicken', n); o.hens = (o.hens || 0) + n; out.push(msg('hens_in', { n: o.hens })); spend(5); break; }
      case 'eggs': {
        if (!give(s, 'eggs', o.eggs)) return [msg('bag_full')];
        out.push(msg('got', { id: 'eggs', n: o.eggs })); o.eggs = 0; gain(s, 'farm', 2, out); spend(5); break;
      }
      case 'collect': {
        if (!give(s, o.catch, 1)) return [msg('bag_full')];
        out.push(msg('got', { id: o.catch, n: 1 })); o.catch = null; gain(s, 'forage', 5, out); spend(10); break;
      }
      case 'cook': break; // game opens the cook list
    }
    return out;
  }

  // ---------- containers ----------
  // Move a whole stack between a container and the bag.
  function takeFrom(s, o, idx) {
    const it = o.items[idx];
    if (!it) return [msg('cant')];
    if (it.u !== undefined) { if (s.inv.length >= SLOTS) return [msg('bag_full')]; s.inv.push(it); }
    else if (!give(s, it.id, it.n, it.s)) return [msg('bag_full')];
    o.items.splice(idx, 1);
    return [msg('took', { id: it.id, n: it.n })];
  }
  function storeIn(s, o, idx) {
    const it = s.inv[idx];
    if (!it || o.k !== 'crate') return [msg('cant')];
    if (it.u !== undefined) { if (o.items.length >= CRATE_SLOTS) return [msg('crate_full')]; o.items.push(it); }
    else if (!give(s, it.id, it.n, it.s, o.items, CRATE_SLOTS)) return [msg('crate_full')];
    s.inv.splice(idx, 1);
    return [msg('stored', { id: it.id, n: it.n })];
  }

  // ---------- bag ----------
  function itemVerbs(s, it) {
    const d = ITEMS[it.id], v = [];
    if ((d.drink || 0) > (d.food || 0)) v.push('drink');
    else if (d.food) v.push('eat');
    if (d.book) v.push('read');
    if (it.id === 'flashlight') { if (it.u > 0) v.push(s.light ? 'off' : 'on'); if (it.u < d.charge && count(s.inv, 'batteries')) v.push('load'); }
    v.push('drop');
    return v;
  }
  function use(s, idx, verb) {
    const it = s.inv[idx], out = [];
    if (!it) return [msg('cant')];
    const d = ITEMS[it.id];
    if (verb === 'drop') { if (it.id === 'flashlight') s.light = 0; s.inv.splice(idx, 1); return [msg('dropped', { id: it.id })]; }
    if (verb === 'on' && it.u > 0) { s.light = 1; return [msg('light_on')]; }
    if (verb === 'off') { s.light = 0; return [msg('light_off')]; }
    if (verb === 'load' && count(s.inv, 'batteries')) { take(s, 'batteries', 1); it.u = d.charge; return [msg('loaded')]; }
    if (verb === 'read') {
      if (s.books.includes(d.book)) return [msg('know_book')];
      s.books.push(d.book); take(s, it.id, 1);
      out.push(msg('read', { book: d.book })); out.push(...tick(s, 60));
      return out;
    }
    if (verb === 'eat' || verb === 'drink') {
      const bad = spoiled(s, it), boost = d.cooked ? 1 + 0.1 * lvl(s, 'cook') : 1;
      take(s, it.id, 1);
      if (bad) { s.hunger = clamp(s.hunger + 3); s.health = clamp(s.health - 15); out.push(msg('yuck', { id: it.id })); }
      else {
        s.hunger = clamp(s.hunger + Math.round((d.food || 0) * boost)); s.thirst = clamp(s.thirst + (d.drink || 0));
        if (d.hurt) s.health = clamp(s.health - d.hurt);
        out.push(msg(d.hurt ? 'ate_bad' : 'ate', { id: it.id }));
      }
      if (d.empty) give(s, d.empty, 1);
      s.flags.ate = 1;
      out.push(...tick(s, 5));
      return out;
    }
    return [msg('cant')];
  }

  // ---------- crafting & cooking ----------
  function canCraft(s, rid) {
    const R = RECIPES[rid];
    if (R.book && !s.books.includes(R.book)) return { ok: false, why: 'need_book' };
    if (R.carp && lvl(s, 'carp') < R.carp) return { ok: false, why: 'need_carp' };
    if (R.skill && lvl(s, R.skill[0]) < R.skill[1]) return { ok: false, why: 'need_skill' };
    if (!has(s, R.need)) return { ok: false, why: 'need_items' };
    if ((R.tools || []).some(tl => !hasTool(s, tl))) return { ok: false, why: 'need_tool' };
    if (R.spark && !canSpark(s)) return { ok: false, why: 'need_fire' };
    return { ok: true };
  }
  // Placed builds go on a free tile around the player (plots only on grass, never on doors or bridges).
  const AROUND = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  function canPlace(s, rid, x, y) {
    const ch = tile(s, x, y);
    return Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) === 1 && free(s, x, y) && ch !== 'd' && ch !== 'b' && (!GRASS.includes(rid) || ch === 'g');
  }
  const placeSpots = (s, rid) => AROUND.map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy })).filter(p => canPlace(s, rid, p.x, p.y));
  function craft(s, rid, at) {
    const R = RECIPES[rid], c = canCraft(s, rid), out = [];
    if (!c.ok) return [msg(c.why)];
    let spot = null;
    if (R.place) {
      spot = at ? (canPlace(s, rid, at.x, at.y) ? at : null) : placeSpots(s, rid)[0];
      if (!spot) return [msg(GRASS.includes(rid) ? 'need_grass' : 'no_room')];
    }
    else if (s.inv.length >= SLOTS && !count(s.inv, R.give)) return [msg('bag_full')];
    for (const [id, n] of Object.entries(R.need)) take(s, id, n);
    if (R.spark) spark(s, out);
    if (R.place) {
      const ob = { id: s.objs.length, k: R.place, x: spot.x, y: spot.y };
      if (rid === 'crate') ob.items = [];
      if (rid === 'barrel') ob.w = 0;
      if (rid === 'door') ob.built = 1;
      s.objs.push(ob); s.rev++;
    } else give(s, R.give, 1);
    s.flags['built_' + rid] = 1;
    out.push(msg('crafted', { r: rid })); gain(s, 'carp', R.xp, out);
    out.push(...tick(s, R.mins));
    return out;
  }
  function canCook(s, cid) {
    const R = COOK[cid];
    if (R.book && !s.books.includes(R.book)) return { ok: false, why: 'need_book' };
    return has(s, R.need) ? { ok: true } : { ok: false, why: 'need_items' };
  }
  function cook(s, o, cid) {
    const R = COOK[cid], c = canCook(s, cid), out = [];
    if (!c.ok) return [msg(c.why)];
    if (o.k === 'campfire') { if (!count(s.inv, 'stick')) return [msg('no_fuel')]; take(s, 'stick', 1); }
    else if (!powerOn(s)) return [msg('no_power')];
    const n = R.all ? count(s.inv, Object.keys(R.need)[0]) : 1;
    for (const [id, k] of Object.entries(R.need)) take(s, id, k * n);
    const portions = cid === 'stew' && lvl(s, 'cook') >= 3 ? 2 : 1;
    give(s, R.give, n * portions);
    if (R.ret) give(s, R.ret, 1);
    out.push(msg('cooked', { id: R.give, n: n * portions }));
    if (R.xp) gain(s, 'cook', R.xp, out);
    out.push(...tick(s, 20));
    return out;
  }

  // ---------- save ----------
  const save = s => JSON.stringify(s);
  function load(str) {
    let s;
    try { s = JSON.parse(str); } catch (e) { return null; }
    if (!s || s.v !== 1 || !Array.isArray(s.objs) || s.dead) return null;
    if (!s.fog) reveal(s);
    // Saves from before doors existed: hang the town's doors.
    if (!s.objs.some(o => o.k === 'door'))
      for (const o of buildWorld(s.seed).objs) if (o.k === 'door' && !s.objs.some(q => q.k !== 'gone' && q.x === o.x && q.y === o.y)) s.objs.push({ id: s.objs.length, k: 'door', x: o.x, y: o.y });
    return s;
  }

  const Logic = {
    W, H, DAY, ITEMS, SKILLS, RECIPES, PLACED, COOK, CONTAINERS, SLOTS, LV,
    rng, buildWorld, world, newGame, reveal, seen, roomAt, tile, objAt, free, passable, path, tapTarget, walkTile,
    dayOf, hourOf, level, lvl, waterOn, powerOn, sputter, flicker, raining, rainOf, weatherOf, storming, sky, darkness, growDays,
    count, give, take, spoiled, tick, actions, act, takeFrom, storeIn, itemVerbs, use,
    canCraft, craft, canPlace, placeSpots, canSpark, canCook, cook, save, load, ignite, FLAMMABLE,
  };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
