// Ring Rumble rules: world generation, weapons, the shrinking ring, bots and the whole simulation.
// Pure (no DOM), so tests/*.test.js can play full matches in node. game.js only draws and reads input.
(function (root) {
  'use strict';

  const WORLD = 600;        // square island, in art pixels
  const ACTOR_R = 4;
  const SPEED = 38;         // px/s
  const PLAYERS = 12;       // you + 11 bots

  const WEAPONS = {
    pistol:  { tier: 0, dmg: 13, rate: 0.32, spread: 0.07, speed: 230, range: 90,  mag: 12, reload: 1.1, pellets: 1, len: 3 },
    smg:     { tier: 2, dmg: 9,  rate: 0.09, spread: 0.13, speed: 230, range: 80,  mag: 30, reload: 1.6, pellets: 1, len: 5 },
    shotgun: { tier: 2, dmg: 9,  rate: 0.85, spread: 0.32, speed: 210, range: 52,  mag: 5,  reload: 2.0, pellets: 7, len: 6 },
    rifle:   { tier: 3, dmg: 38, rate: 0.95, spread: 0.01, speed: 330, range: 150, mag: 5,  reload: 2.1, pellets: 1, len: 7 },
  };
  const ARMOR_CUT = [0, 0.25, 0.4, 0.55];
  const MEDKIT = { time: 3.0, heal: 60, cap: 100 };
  const BANDAGE = { time: 1.4, heal: 15, cap: 75 };
  // Ring phases: wait, then shrink to radius r; damage per second outside.
  const PHASES = [
    { wait: 35, shrink: 25, r: 210, dps: 2 },
    { wait: 28, shrink: 22, r: 135, dps: 4 },
    { wait: 22, shrink: 18, r: 80, dps: 7 },
    { wait: 18, shrink: 15, r: 40, dps: 11 },
    { wait: 15, shrink: 14, r: 14, dps: 16 },
    { wait: 10, shrink: 14, r: 0, dps: 25 },
  ];

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- geometry
  function pointHit(world, x, y) {
    if (x < 0 || y < 0 || x > world.size || y > world.size) return null;
    for (const o of world.obs) {
      if (o.dead) continue;
      if (o.r) { const dx = x - o.x, dy = y - o.y; if (dx * dx + dy * dy < o.r * o.r) return o; }
      else if (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h) return o;
    }
    return null;
  }

  function clearLine(world, x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 3);
    for (let i = 1; i < n; i++) if (pointHit(world, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false;
    return true;
  }

  // Push a circle out of every obstacle it overlaps and keep it on the island.
  function resolve(world, a) {
    for (let pass = 0; pass < 2; pass++) for (const o of world.obs) {
      if (o.dead) continue;
      let cx, cy, min;
      if (o.r) { cx = o.x; cy = o.y; min = o.r + a.r; }
      else { cx = Math.max(o.x, Math.min(a.x, o.x + o.w)); cy = Math.max(o.y, Math.min(a.y, o.y + o.h)); min = a.r; }
      let dx = a.x - cx, dy = a.y - cy;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < 1e-6) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
      a.x = cx + dx * min; a.y = cy + dy * min;
    }
    a.x = Math.max(a.r, Math.min(world.size - a.r, a.x));
    a.y = Math.max(a.r, Math.min(world.size - a.r, a.y));
  }

  // ---- world
  function genWorld(seed) {
    const r = rng(seed), size = WORLD, obs = [], loot = [], houses = [];
    const free = (x, y, pad) => x > pad && y > pad && x < size - pad && y < size - pad &&
      !obs.some(o => o.r ? Math.hypot(x - o.x, y - o.y) < o.r + pad : x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad) &&
      !houses.some(h => x > h.x - pad && x < h.x + h.w + pad && y > h.y - pad && y < h.y + h.h + pad);
    const lootItem = () => {
      const k = r();
      if (k < 0.42) return { kind: 'gun', id: ['smg', 'shotgun', 'smg', 'shotgun', 'rifle'][r() * 5 | 0] };
      if (k < 0.62) return { kind: 'armor', lvl: 1 + (r() * r() * 3 | 0) };
      if (k < 0.78) return { kind: 'med' };
      return { kind: 'band' };
    };
    // Houses: 4 walls (3 px thick), a door in each of two opposite walls, loot inside.
    for (let tries = 0; houses.length < 10 && tries < 200; tries++) {
      const w = 44 + (r() * 3 | 0) * 8, h = 36 + (r() * 2 | 0) * 8;
      const x = 30 + r() * (size - 60 - w) | 0, y = 30 + r() * (size - 60 - h) | 0;
      if (houses.some(o => x < o.x + o.w + 30 && x + w + 30 > o.x && y < o.y + o.h + 30 && y + h + 30 > o.y)) continue;
      const T = 3, door = 14, dx = x + (w - door >> 1);
      houses.push({ x, y, w, h });
      obs.push({ t: 'wall', x, y, w: dx - x, h: T }, { t: 'wall', x: dx + door, y, w: x + w - dx - door, h: T });
      obs.push({ t: 'wall', x, y: y + h - T, w: dx - x, h: T }, { t: 'wall', x: dx + door, y: y + h - T, w: x + w - dx - door, h: T });
      obs.push({ t: 'wall', x, y: y + T, w: T, h: h - 2 * T }, { t: 'wall', x: x + w - T, y: y + T, w: T, h: h - 2 * T });
      const n = 2 + (r() * 2 | 0);
      for (let i = 0; i < n; i++) loot.push({ ...lootItem(), x: x + 8 + r() * (w - 16) | 0, y: y + 8 + r() * (h - 16) | 0 });
    }
    const place = (n, pad, make) => {
      for (let i = 0, tries = 0; i < n && tries < n * 40; tries++) {
        const x = r() * size | 0, y = r() * size | 0;
        if (free(x, y, pad)) { obs.push(make(x, y)); i++; }
      }
    };
    place(110, 10, (x, y) => ({ t: 'tree', x, y, r: 3 }));
    place(40, 9, (x, y) => ({ t: 'rock', x, y, r: 4 + (r() * 3 | 0) }));
    place(45, 8, (x, y) => ({ t: 'crate', x: x - 4, y: y - 4, w: 8, h: 8, hp: 40 }));
    for (let i = 0, tries = 0; i < 28 && tries < 600; tries++) {
      const x = r() * size | 0, y = r() * size | 0;
      if (free(x, y, 6)) { loot.push({ ...lootItem(), x, y }); i++; }
    }
    return { size, obs, loot, houses, seed };
  }

  function makeZone(seed) {
    const r = rng(seed ^ 0x5eed);
    let cx = WORLD / 2, cy = WORLD / 2, rad = WORLD * 0.72;
    return PHASES.map(p => {
      const room = Math.max(0, rad - p.r), a = r() * 6.283, d = r() * room;
      const from = { cx, cy, r: rad };
      cx = Math.max(p.r, Math.min(WORLD - p.r, cx + Math.cos(a) * d));
      cy = Math.max(p.r, Math.min(WORLD - p.r, cy + Math.sin(a) * d));
      rad = p.r;
      return { ...p, from, to: { cx, cy, r: rad } };
    });
  }

  // Ring at time t: current circle, the next target circle, state and seconds left in this stage.
  function zoneAt(zone, t) {
    let start = 0;
    for (let i = 0; i < zone.length; i++) {
      const p = zone[i];
      if (t < start + p.wait) return { ...p.from, next: p.to, dps: i ? zone[i - 1].dps : 1, shrinking: false, left: start + p.wait - t, phase: i };
      if (t < start + p.wait + p.shrink) {
        const k = (t - start - p.wait) / p.shrink, f = p.from, e = p.to;
        return { cx: f.cx + (e.cx - f.cx) * k, cy: f.cy + (e.cy - f.cy) * k, r: f.r + (e.r - f.r) * k, next: e, dps: p.dps, shrinking: true, left: start + p.wait + p.shrink - t, phase: i };
      }
      start += p.wait + p.shrink;
    }
    const last = zone[zone.length - 1];
    return { ...last.to, next: last.to, dps: last.dps * 2, shrinking: false, left: 0, phase: zone.length };
  }

  const outside = (z, x, y) => Math.hypot(x - z.cx, y - z.cy) > z.r;

  // ---- actors
  const BOT_NAMES = ['ROOK', 'VIPER', 'MOSS', 'DUKE', 'FINCH', 'BRAVO', 'NOVA', 'PIKE', 'ZED', 'JUNO', 'OTTO', 'RUBY', 'SAGE', 'TANK', 'ECHO'];
  function makeActor(id, x, y, bot, name, skill) {
    return { id, x, y, r: ACTOR_R, hp: 100, armor: 0, gun: 'pistol', ammo: WEAPONS.pistol.mag, cool: 0, reloading: 0,
      meds: 0, bands: 0, healing: 0, healKind: null, aim: 0, kills: 0, alive: true, bot, name, skill: skill || 0,
      plan: null, think: 0, stuck: 0, detour: 0, hurt: 0, place: 0 };
  }

  function newGame(seed, opts = {}) {
    const world = genWorld(seed), r = rng(seed ^ 0xa11ce), actors = [];
    const n = opts.players || PLAYERS;
    for (let i = 0, tries = 0; actors.length < n && tries < 5000; tries++) {
      const x = 20 + r() * (WORLD - 40), y = 20 + r() * (WORLD - 40);
      if (pointHit(world, x, y) || world.houses.some(h => x > h.x - 6 && x < h.x + h.w + 6 && y > h.y - 6 && y < h.y + h.h + 6)) continue;
      if (actors.some(a => Math.hypot(a.x - x, a.y - y) < 115 - tries / 50)) continue;
      const bot = opts.allBots || actors.length > 0;
      actors.push(makeActor(i, x, y, bot, bot ? BOT_NAMES[i % BOT_NAMES.length] : 'YOU', 0.35 + r() * 0.6));
      i++;
    }
    const player = opts.allBots ? null : actors[0];
    return { world, zone: makeZone(seed), actors, player, bullets: [], t: 0, events: [], rng: r, over: false, winner: null, nearLoot: null };
  }

  const aliveCount = s => s.actors.reduce((n, a) => n + (a.alive ? 1 : 0), 0);

  function hurt(s, a, dmg, by, armorApplies = true) {
    if (!a.alive) return;
    const cut = armorApplies ? ARMOR_CUT[a.armor] : 0;
    a.hp -= dmg * (1 - cut);
    a.hurt = 0.15;
    if (by) { a.lastHitBy = by; a.hurtAgo = 0; }
    if (a.hp > 0) return;
    a.hp = 0; a.alive = false; a.place = aliveCount(s) + 1;
    if (by && by !== a) by.kills++;
    s.events.push({ type: 'kill', x: a.x, y: a.y, who: a, by });
    // Drop what it carried.
    const drop = [];
    if (a.gun !== 'pistol') drop.push({ kind: 'gun', id: a.gun });
    if (a.armor) drop.push({ kind: 'armor', lvl: a.armor });
    if (a.meds) drop.push({ kind: 'med' });
    if (a.bands) drop.push({ kind: 'band' });
    drop.forEach((d, i) => s.world.loot.push({ ...d, x: a.x + Math.cos(i * 2.1) * 5, y: a.y + Math.sin(i * 2.1) * 5 }));
    const left = s.actors.filter(x => x.alive);
    if (left.length <= 1) { s.over = true; s.winner = left[0] || null; if (left[0]) left[0].place = 1; }
    else if (s.player && a === s.player) s.over = true;
  }

  // Is this loot worth picking up automatically?
  function wants(a, it) {
    if (it.kind === 'gun') return WEAPONS[it.id].tier > WEAPONS[a.gun].tier;
    if (it.kind === 'armor') return it.lvl > a.armor;
    if (it.kind === 'med') return a.meds < 3;
    return a.bands < 6;
  }

  function take(s, a, it) {
    const L = s.world.loot;
    L.splice(L.indexOf(it), 1);
    if (it.kind === 'gun') {
      if (a.gun !== 'pistol') L.push({ kind: 'gun', id: a.gun, x: a.x + 3, y: a.y + 3 });
      a.gun = it.id; a.ammo = WEAPONS[it.id].mag; a.reloading = 0;
    } else if (it.kind === 'armor') {
      if (a.armor) L.push({ kind: 'armor', lvl: a.armor, x: a.x + 3, y: a.y + 3 });
      a.armor = it.lvl;
    } else if (it.kind === 'med') a.meds++;
    else a.bands++;
    s.events.push({ type: 'pickup', x: a.x, y: a.y, who: a, item: it });
  }

  function startHeal(a) {
    if (a.healing > 0) return false;
    if (a.meds && a.hp < MEDKIT.cap) { a.healKind = 'med'; a.healing = MEDKIT.time; return true; }
    if (a.bands && a.hp < BANDAGE.cap) { a.healKind = 'band'; a.healing = BANDAGE.time; return true; }
    return false;
  }

  function fire(s, a) {
    const w = WEAPONS[a.gun];
    if (a.cool > 0 || a.reloading > 0) return false;
    if (a.ammo <= 0) { a.reloading = w.reload; return false; }
    a.ammo--; a.cool = w.rate; a.healing = 0;
    const mx = a.x + Math.cos(a.aim) * (a.r + w.len), my = a.y + Math.sin(a.aim) * (a.r + w.len);
    for (let i = 0; i < w.pellets; i++) {
      const ang = a.aim + (s.rng() - 0.5) * 2 * w.spread;
      s.bullets.push({ x: mx, y: my, vx: Math.cos(ang) * w.speed, vy: Math.sin(ang) * w.speed, life: w.range / w.speed, dmg: w.dmg, owner: a });
    }
    s.events.push({ type: 'shot', x: mx, y: my, who: a, gun: a.gun, ang: a.aim });
    if (a.ammo <= 0) a.reloading = w.reload;
    return true;
  }

  // Closest living enemy a can see within range.
  function spot(s, a, range) {
    let best = null, bd = range;
    for (const b of s.actors) {
      if (b === a || !b.alive) continue;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < bd && clearLine(s.world, a.x, a.y, b.x, b.y)) { best = b; bd = d; }
    }
    return best;
  }

  // ---- bots: re-plan a few times a second, steer around obstacles when stuck.
  function botInput(s, a, dt, z) {
    const inp = { mx: 0, my: 0, fire: false, aim: a.aim };
    a.think -= dt;
    if (a.think <= 0) {
      a.think = 0.2 + s.rng() * 0.15;
      const w = WEAPONS[a.gun];
      // Early on bots loot first and only fight what comes close (or shoots them).
      a.target = s.t < 10 ? null : spot(s, a, Math.min(w.range * 0.95, s.t < 40 ? 40 : 70));
      if (!a.target && a.lastHitBy && a.lastHitBy.alive && a.hurtAgo < 3 && Math.hypot(a.lastHitBy.x - a.x, a.lastHitBy.y - a.y) < 100 &&
        clearLine(s.world, a.x, a.y, a.lastHitBy.x, a.lastHitBy.y)) a.target = a.lastHitBy;
      const zr = z.shrinking ? z.r : z.next.r, zc = z.shrinking ? z : z.next;
      const needZone = Math.hypot(a.x - zc.cx, a.y - zc.cy) > zr * 0.8 && (z.left < 14 || z.shrinking || outside(z, a.x, a.y));
      if (needZone) a.plan = { x: zc.cx, y: zc.cy, why: 'zone' };
      else if (!a.plan || a.plan.why === 'zone' || Math.hypot(a.plan.x - a.x, a.plan.y - a.y) < 4 || (a.plan.item && !s.world.loot.includes(a.plan.item)) || (a.plan.crate && a.plan.crate.dead)) {
        let item = null, idist = 130;
        for (const it of s.world.loot) {
          const d = Math.hypot(it.x - a.x, it.y - a.y);
          if (d < idist && wants(a, it) && !outside(z, it.x, it.y)) { item = it; idist = d; }
        }
        let crate = null;
        if (!item && a.gun === 'pistol') for (const o of s.world.obs) if (o.t === 'crate' && !o.dead && Math.hypot(o.x - a.x, o.y - a.y) < idist) { crate = o; idist = Math.hypot(o.x - a.x, o.y - a.y); }
        if (item) a.plan = { x: item.x, y: item.y, item, why: 'loot' };
        else if (crate) a.plan = { x: crate.x + 4, y: crate.y + 4, crate, why: 'crate' };
        else {
          const ang = s.rng() * 6.283, d = s.rng() * zr * 0.7;
          a.plan = { x: zc.cx + Math.cos(ang) * d, y: zc.cy + Math.sin(ang) * d, why: 'wander' };
        }
      }
      if (!a.target && a.hp < 55 && (a.meds || a.bands) && !outside(z, a.x, a.y)) startHeal(a);
    }
    const t = a.target && a.target.alive ? a.target : null;
    let gx = a.plan ? a.plan.x - a.x : 0, gy = a.plan ? a.plan.y - a.y : 0;
    if (t) {
      const dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy) || 1, want = WEAPONS[a.gun].range * 0.55;
      const lead = 0.8 * (1 - a.skill), err = (s.rng() - 0.5) * lead;
      const goal = Math.atan2(dy, dx) + err;
      let diff = Math.atan2(Math.sin(goal - a.aim), Math.cos(goal - a.aim));
      a.aim += Math.max(-8 * dt, Math.min(8 * dt, diff)); // turn rate
      inp.aim = a.aim;
      // Bursts, not a hose: pause between them (longer for weaker bots).
      a.burst = (a.burst || 0) + dt;
      const on = 0.7 + a.skill * 0.6, off = 0.9 - a.skill * 0.6;
      if (a.burst > on + off) a.burst = 0;
      inp.fire = Math.abs(diff) < 0.25 && a.burst < on;
      const side = (a.id & 1 ? 1 : -1) * (Math.sin(s.t * 1.3 + a.id) > 0 ? 1 : -1);
      if (a.plan && a.plan.why === 'zone') { /* keep running to the zone, shooting on the way */ }
      else { gx = -dy / d * side + (d > want ? dx / d : -dx / d * 0.6); gy = dx / d * side + (d > want ? dy / d : -dy / d * 0.6); }
    } else if (a.plan && a.plan.crate) {
      const c = a.plan.crate, dx = c.x + 4 - a.x, dy = c.y + 4 - a.y;
      if (Math.hypot(dx, dy) < 30) { a.aim = Math.atan2(dy, dx); inp.aim = a.aim; inp.fire = true; gx = gy = 0; }
    } else if (gx || gy) { a.aim = Math.atan2(gy, gx); inp.aim = a.aim; }
    const gl = Math.hypot(gx, gy);
    if (gl > 1) {
      let ang = Math.atan2(gy, gx);
      if (a.detour > 0) { a.detour -= dt; ang += a.detourDir; }
      inp.mx = Math.cos(ang); inp.my = Math.sin(ang);
    }
    return inp;
  }

  // ---- one simulation step. input = { mx, my (stick, length ≤ 1), aim (radians), fire, heal, take }
  function step(s, dt, input = {}) {
    if (s.over) return;
    s.t += dt;
    const z = zoneAt(s.zone, s.t), world = s.world;
    s.nearLoot = null;
    for (const a of s.actors) {
      if (!a.alive) continue;
      const inp = a.bot ? botInput(s, a, dt, z) : input;
      a.cool = Math.max(0, a.cool - dt);
      a.hurt = Math.max(0, a.hurt - dt);
      a.hurtAgo = (a.hurtAgo || 0) + dt;
      if (a.reloading > 0 && (a.reloading -= dt) <= 0) { a.reloading = 0; a.ammo = WEAPONS[a.gun].mag; s.events.push({ type: 'reloaded', who: a }); }
      if (inp.heal) startHeal(a);
      if (a.healing > 0 && (a.healing -= dt) <= 0) {
        const H = a.healKind === 'med' ? MEDKIT : BANDAGE;
        if (a.healKind === 'med') a.meds--; else a.bands--;
        a.hp = Math.max(a.hp, Math.min(H.cap, a.hp + H.heal)); a.healing = 0;
        s.events.push({ type: 'healed', x: a.x, y: a.y, who: a });
      }
      if (typeof inp.aim === 'number') a.aim = inp.aim;
      let mx = inp.mx || 0, my = inp.my || 0;
      const ml = Math.hypot(mx, my);
      if (ml > 1) { mx /= ml; my /= ml; }
      const sp = SPEED * (a.healing > 0 ? 0.5 : 1) * dt, ox = a.x, oy = a.y;
      a.x += mx * sp; a.y += my * sp;
      resolve(world, a);
      if (a.bot && ml > 0.1) { // stuck against something: turn aside for a moment
        if (Math.hypot(a.x - ox, a.y - oy) < sp * 0.3) { if ((a.stuck += dt) > 0.25) { a.detour = 0.6; a.detourDir = (s.rng() < 0.5 ? -1 : 1) * 1.3; a.stuck = 0; } }
        else a.stuck = 0;
      }
      if (inp.fire) fire(s, a);
      // Loot underfoot: auto-pick what's better; the player sees the rest as a TAKE prompt.
      for (const it of world.loot) {
        if (Math.hypot(it.x - a.x, it.y - a.y) > a.r + 3) continue;
        if (wants(a, it)) { take(s, a, it); break; }
        if (!a.bot) { s.nearLoot = it; if (inp.take) { take(s, a, it); s.nearLoot = null; } break; }
      }
      if (outside(z, a.x, a.y)) hurt(s, a, z.dps * dt, null, false);
    }
    // Bullets: short sub-steps so nothing tunnels through a 3 px wall.
    s.bullets = s.bullets.filter(b => {
      const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 2));
      for (let i = 0; i < n; i++) {
        b.x += b.vx * dt / n; b.y += b.vy * dt / n;
        const o = pointHit(world, b.x, b.y);
        if (o) {
          if (o.t === 'crate') { o.hp -= b.dmg; if (o.hp <= 0) breakCrate(s, o); }
          s.events.push({ type: 'impact', x: b.x, y: b.y, obj: o.t });
          return false;
        }
        for (const a of s.actors) {
          if (!a.alive || a === b.owner) continue;
          const dx = a.x - b.x, dy = a.y - b.y;
          if (dx * dx + dy * dy < (a.r + 1) * (a.r + 1)) {
            hurt(s, a, b.dmg, b.owner);
            s.events.push({ type: 'hit', x: b.x, y: b.y, who: a, by: b.owner });
            return false;
          }
        }
      }
      return (b.life -= dt) > 0;
    });
  }

  function breakCrate(s, o) {
    o.dead = true;
    const r = s.rng();
    const it = r < 0.45 ? { kind: 'gun', id: ['smg', 'shotgun', 'rifle'][s.rng() * 3 | 0] } : r < 0.7 ? { kind: 'armor', lvl: 1 + (s.rng() * 2.4 | 0) } : r < 0.85 ? { kind: 'med' } : { kind: 'band' };
    s.world.loot.push({ ...it, x: o.x + 4, y: o.y + 4 });
    s.events.push({ type: 'crate', x: o.x + 4, y: o.y + 4 });
  }

  const Logic = { WORLD, WEAPONS, PHASES, ARMOR_CUT, MEDKIT, BANDAGE, SPEED, rng, genWorld, makeZone, zoneAt, outside, pointHit,
    clearLine, resolve, newGame, step, fire, hurt, take, wants, startHeal, spot, aliveCount };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
