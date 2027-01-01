// Ring Rumble: drawing, input and feel. The simulation lives in logic.js.
(() => {
  const T = {
    en: { title: 'Ring Rumble', howto: 'Drop on the island with 11 rivals. Loot guns and armor, stay inside the ring. Last one standing wins.',
      play: 'Drop in', again: 'Again', alive: 'Alive', kills: 'Kills', ring: 'Ring', shrinking: 'Closing', final: 'Final',
      hintMove: 'Drag: move', hintAim: 'Drag: aim + fire', heal: 'Heal', take: 'Take', won: 'Winner!', lost: 'Eliminated',
      place: (p, n) => `#${p} of ${n}`, stats: (k) => `Kills: ${k}`, record: (w, g, b) => `Wins ${w} / Games ${g} / Best #${b || '-'}`,
      zone: 'the ring', you: 'YOU', closing: 'The ring is closing!', vest: l => `Vest lv ${l}`, reload: 'Reloading',
      gun: { pistol: 'Pistol', smg: 'SMG', shotgun: 'Shotgun', rifle: 'Rifle' }, loot: { med: 'Medkit', band: 'Bandage' } },
    es: { title: 'Ring Rumble', howto: 'Cae en la isla con 11 rivales. Junta armas y chalecos, quédate dentro del anillo. Gana el último en pie.',
      play: 'Saltar', again: 'Otra', alive: 'Vivos', kills: 'Bajas', ring: 'Anillo', shrinking: 'Cierra', final: 'Final',
      hintMove: 'Arrastra: mover', hintAim: 'Arrastra: apuntar + disparar', heal: 'Curar', take: 'Tomar', won: '¡Ganaste!', lost: 'Eliminado',
      place: (p, n) => `#${p} de ${n}`, stats: (k) => `Bajas: ${k}`, record: (w, g, b) => `Victorias ${w} / Partidas ${g} / Mejor #${b || '-'}`,
      zone: 'el anillo', you: 'VOS', closing: '¡El anillo se cierra!', vest: l => `Chaleco nv ${l}`, reload: 'Recargando',
      gun: { pistol: 'Pistola', smg: 'Subfusil', shotgun: 'Escopeta', rifle: 'Rifle' }, loot: { med: 'Botiquín', band: 'Venda' } },
  };
  const lang = (navigator.language || 'en').slice(0, 2) === 'es' ? 'es' : 'en';
  const t = T[lang];
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });

  const $ = id => document.getElementById(id);
  const { C, RAMPS } = Pixel;
  const STATS_KEY = 'ring-rumble.stats'; // every cartridge shares one origin
  const stats = Object.assign({ games: 0, wins: 0, best: 0, kills: 0 }, JSON.parse(localStorage.getItem(STATS_KEY) || '{}'));
  const showRecord = () => { $('record').textContent = t.record(stats.wins, stats.games, stats.best); };
  showRecord();
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  const cv = $('c');
  const px = Pixel.screen(cv, 120);
  const g = px.g;
  const fx = Pixel.particles();

  // ---- prerendered art
  const MARGIN = 90, W = Logic.WORLD;
  const ACTOR_RAMPS = ['gold', 'red', 'blue', 'green', 'purple', 'pink', 'cyan', 'orange', 'gray', 'brown', 'red', 'blue'].map(k => RAMPS[k]);
  const bodies = ACTOR_RAMPS.map(r => Pixel.sphere(4, r, 3));
  const flash = Pixel.sphere(4, [C.white, C.white, C.white, C.white]);
  const canopy = Pixel.sphere(9, RAMPS.green, 2, 1);
  const canopySeeThrough = (() => { // dithered copy for when someone stands under the tree
    const c = document.createElement('canvas'); c.width = c.height = canopy.width;
    const k = c.getContext('2d'); k.drawImage(canopy, 0, 0);
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if ((x + y) & 1) k.clearRect(x, y, 1, 1);
    return c;
  })();
  const rocks = {};
  const rockArt = r => rocks[r] || (rocks[r] = Pixel.sphere(r + 1, RAMPS.gray, 2, r));
  const zonePattern = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    const k = c.getContext('2d'); k.fillStyle = '#a81000'; k.fillRect(0, 0, 1, 1); k.fillRect(1, 1, 1, 1);
    return g.createPattern(c, 'repeat');
  })();
  const LOOT_ART = {
    pistol: ['......', '.####.', '.##...', '.#....'],
    smg: ['.......', '######.', '.##.#..', '.#.....'],
    shotgun: ['.......', '#######', '.##....', '.#.....'],
    rifle: ['........', '########', '..##....', '..#.....'],
    armor: ['#.##.#', '######', '.####.', '.####.', '.####.'],
    med: ['######', '##ww##', '#wwww#', '##ww##', '######'],
    band: ['.......', '#######', '#.#.#.#', '#######'],
  };
  const lootColors = it => it.kind === 'gun' ? { '#': C.silver } : it.kind === 'armor' ? { '#': [C.ice, C.sky, C.blue][it.lvl - 1] } :
    it.kind === 'med' ? { '#': C.red, w: C.white } : { '#': C.cream };

  let ground = null;
  function buildGround(world) {
    const c = document.createElement('canvas'), S = W + MARGIN * 2;
    c.width = c.height = S;
    const k = c.getContext('2d');
    const img = k.createImageData(S, S), data = img.data;
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const cache = {};
    const noise = (x, y) => Math.sin(x * 0.05 + world.seed) * Math.cos(y * 0.043) + Math.sin((x + y) * 0.021 + world.seed * 3) * 0.6;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const wx = x - MARGIN, wy = y - MARGIN, d = Pixel.dither(x, y);
      const edge = Math.min(wx, wy, W - wx, W - wy);
      let col;
      if (edge < 0) col = edge > -5 ? (d > 0.2 ? C.sky : C.blue) : (((x >> 2) + (y >> 1)) % 11 === 0 && d > 0.3 ? C.blue : null);
      else if (edge < 6 + d * 3) col = d > 0.3 ? C.peach : C.cream;
      else { const n = noise(wx, wy) + d * 0.5; col = n > 1.1 && d > 0 ? C.lime : n < -0.55 ? (d > 0.35 ? C.green : C.forest) : (d > 0.47 && (x * 7 + y * 3) % 5 === 0 ? C.lime : null); if (!col) col = C.green; }
      const v = cache[col || C.navy] || (cache[col || C.navy] = rgb(col || C.navy)), o = (y * S + x) * 4;
      data[o] = v[0]; data[o + 1] = v[1]; data[o + 2] = v[2]; data[o + 3] = 255;
    }
    k.putImageData(img, 0, 0);
    for (const h of world.houses) { // wooden floors
      for (let y = 0; y < h.h; y++) { k.fillStyle = y % 4 === 3 ? C.brown : (y >> 2) % 2 ? C.tan : '#8c6400'; k.fillRect(MARGIN + h.x, MARGIN + h.y + y, h.w, 1); }
    }
    for (const o of world.obs) {
      if (o.t === 'wall') {
        k.fillStyle = C.silver; k.fillRect(MARGIN + o.x, MARGIN + o.y, o.w, o.h);
        k.fillStyle = C.white; k.fillRect(MARGIN + o.x, MARGIN + o.y, o.w, 1);
        k.fillStyle = C.gray; k.fillRect(MARGIN + o.x, MARGIN + o.y + o.h - 1, o.w, 1);
      } else if (o.t === 'rock') {
        const a = rockArt(o.r);
        k.fillStyle = C.forest; k.fillRect(MARGIN + o.x - o.r + 1, MARGIN + o.y + o.r, o.r * 2, 1);
        k.drawImage(a, MARGIN + o.x - (a.width >> 1), MARGIN + o.y - (a.height >> 1));
      } else if (o.t === 'tree') {
        k.fillStyle = C.brown; k.fillRect(MARGIN + o.x - 2, MARGIN + o.y - 2, 4, 4);
      }
    }
    return c;
  }

  // ---- game state
  let s = null, mode = 'menu', cam = { x: W / 2, y: W / 2 }, follow = null, overAt = 0, lastRing = null, feed = [];
  const flashes = [];
  function start(attract) {
    s = Logic.newGame((Math.random() * 1e9) | 0, { allBots: attract });
    ground = buildGround(s.world);
    follow = attract ? s.actors[0] : s.player;
    cam = { x: follow.x, y: follow.y };
    feed = []; lastRing = null; flashes.length = 0;
    renderFeed();
    if (!attract) {
      mode = 'play';
      $('menu').hidden = true; $('over').hidden = true; $('bottom').hidden = false; $('hint').hidden = false;
      setTimeout(() => { $('hint').hidden = true; }, 4500);
      Juice.sfx('whoosh'); Juice.haptic('medium');
      fx.burst(follow.x, follow.y, [C.white, C.cream, C.silver], 24, 40, 0);
    }
  }

  // ---- input: left half = move stick, right half = aim stick (fires while held)
  const sticks = {};
  const input = { mx: 0, my: 0, aim: 0, fire: false, heal: false, take: false };
  function stickEl(kind) { return kind === 'move' ? $('stickMove') : $('stickAim'); }
  cv.addEventListener('pointerdown', e => {
    if (mode !== 'play') return;
    const kind = e.clientX < innerWidth / 2 ? 'move' : 'aim';
    if (Object.values(sticks).some(st => st.kind === kind)) return;
    sticks[e.pointerId] = { kind, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    const el = stickEl(kind);
    el.hidden = false; el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px'; el.firstChild.style.transform = '';
    cv.setPointerCapture(e.pointerId);
    $('hint').hidden = true;
  });
  cv.addEventListener('pointermove', e => {
    const st = sticks[e.pointerId];
    if (!st) return;
    st.x = e.clientX; st.y = e.clientY;
    const dx = st.x - st.ox, dy = st.y - st.oy, d = Math.hypot(dx, dy), k = d > 40 ? 40 / d : 1;
    stickEl(st.kind).firstChild.style.transform = `translate(${Math.round(dx * k)}px,${Math.round(dy * k)}px)`;
  });
  const lift = e => { const st = sticks[e.pointerId]; if (!st) return; stickEl(st.kind).hidden = true; delete sticks[e.pointerId]; };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  const keys = {};
  addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  $('heal').onclick = () => { if (s && s.player && Logic.startHeal(s.player)) { Juice.sfx('tap'); Juice.haptic('light'); } else Juice.sfx('error'); };
  $('take').onclick = () => { input.take = true; };
  $('play').onclick = () => start(false);
  $('again').onclick = () => start(false);
  $('home').onclick = () => { $('over').hidden = true; $('menu').hidden = false; showRecord(); mode = 'menu'; start(true); };

  function readInput() {
    const p = s.player;
    input.mx = input.my = 0; input.fire = false;
    for (const st of Object.values(sticks)) {
      const dx = st.x - st.ox, dy = st.y - st.oy, d = Math.hypot(dx, dy);
      if (st.kind === 'move') { if (d > 6) { input.mx = dx / Math.max(d, 40); input.my = dy / Math.max(d, 40); } }
      else {
        input.fire = true;
        let ang = d > 10 ? Math.atan2(dy, dx) : null;
        // Aim assist: snap to a visible enemy near the stick direction (or the nearest one on a plain tap).
        const range = Logic.WEAPONS[p.gun].range;
        let best = null, bestScore = Infinity;
        for (const b of s.actors) {
          if (b === p || !b.alive) continue;
          const bd = Math.hypot(b.x - p.x, b.y - p.y);
          if (bd > range) continue;
          const ba = Math.atan2(b.y - p.y, b.x - p.x);
          const off = ang === null ? 0 : Math.abs(Math.atan2(Math.sin(ba - ang), Math.cos(ba - ang)));
          if (off > 0.35) continue;
          const sc = off * 100 + bd;
          if (sc < bestScore && Logic.clearLine(s.world, p.x, p.y, b.x, b.y)) { best = ba; bestScore = sc; }
        }
        if (best !== null) ang = best;
        if (ang !== null) input.aim = ang;
      }
    }
    const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    if (kx || ky) { input.mx = kx; input.my = ky; }
    if (!input.fire && (input.mx || input.my)) input.aim = Math.atan2(input.my, input.mx);
  }

  // ---- events → feel
  const near = (x, y, d = 80) => Math.hypot(x - cam.x, y - cam.y) < d;
  const GUN_PITCH = { pistol: 1.4, smg: 1.7, shotgun: 0.8, rifle: 0.6 };
  function handleEvents() {
    const p = s.player;
    for (const e of s.events) {
      if (e.type === 'shot') {
        flashes.push({ x: e.x, y: e.y, ang: e.ang, life: 0.06 });
        if (near(e.x, e.y)) Juice.sfx('hit', { volume: e.who === follow ? 0.5 : 0.25, pitch: GUN_PITCH[e.gun] * (0.9 + Math.random() * 0.2) });
        if (e.who === p && e.gun === 'shotgun') { Juice.shake(cv, 3); Juice.haptic('light'); }
      } else if (e.type === 'impact') {
        fx.burst(e.x, e.y, e.obj === 'crate' ? [C.tan, C.peach] : e.obj === 'tree' ? [C.brown, C.tan] : [C.silver, C.white], 4, 30, 0);
      } else if (e.type === 'hit') {
        fx.burst(e.x, e.y, [C.red, C.maroon], 6, 35, 0);
        if (e.who === p) { Juice.haptic('medium'); Juice.shake(cv, 4); }
        else if (e.by === p) { Juice.sfx('pop', { volume: 0.4, pitch: 0.7 }); Juice.haptic('light'); }
      } else if (e.type === 'crate') {
        fx.burst(e.x, e.y, [C.tan, C.peach, C.brown], 18, 50, 0);
        if (near(e.x, e.y)) Juice.sfx('hit', { volume: 0.5, pitch: 0.5 });
      } else if (e.type === 'kill') {
        fx.burst(e.x, e.y, [C.red, C.maroon, C.white], 26, 55, 0);
        addFeed(e.by ? e.by.name : t.zone, e.who.name, e.by === p || e.who === p);
        if (e.by === p) { Juice.sfx('coin'); Juice.haptic('success'); Juice.floatText(innerWidth / 2, innerHeight * 0.4, '+1'); Juice.punch($('kills')); }
      } else if (e.type === 'pickup' && e.who === p) {
        Juice.sfx('coin', { pitch: 0.8 }); Juice.haptic('light');
        const it = e.item, label = it.kind === 'gun' ? t.gun[it.id] : it.kind === 'armor' ? t.vest(it.lvl) : t.loot[it.kind];
        const sx = innerWidth / 2, sy = innerHeight / 2 - 40;
        Juice.floatText(sx, sy, label);
      } else if (e.type === 'reloaded' && e.who === p) Juice.sfx('key');
      else if (e.type === 'healed' && e.who === p) { Juice.sfx('beep'); Juice.haptic('success'); fx.burst(p.x, p.y, [C.lime, C.mint, C.white], 14, 30, -20); }
    }
    s.events.length = 0;
  }

  function addFeed(a, b, me) {
    feed.unshift({ text: `${a === 'YOU' ? t.you : a} ${Pixel.ICON.right} ${b === 'YOU' ? t.you : b}`, me, at: performance.now() });
    feed.length = Math.min(feed.length, 4);
    renderFeed();
  }
  function renderFeed() {
    $('feed').replaceChildren(...feed.map(f => { const d = document.createElement('div'); d.textContent = f.text; if (f.me) d.className = 'me'; return d; }));
  }

  function endGame() {
    const p = s.player, won = s.winner === p;
    stats.games++; stats.kills += p.kills; if (won) stats.wins++;
    stats.best = stats.best ? Math.min(stats.best, p.place) : p.place;
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    mode = 'over'; overAt = performance.now();
    for (const k of Object.keys(sticks)) { stickEl(sticks[k].kind).hidden = true; delete sticks[k]; }
    setTimeout(() => {
      $('overTitle').textContent = won ? t.won : t.lost;
      $('overPlace').textContent = t.place(p.place, s.actors.length);
      $('overText').textContent = t.stats(p.kills);
      $('over').hidden = false; $('bottom').hidden = true;
      Juice.punch($('overPlace'));
    }, won ? 600 : 1200);
    if (won) { Juice.sfx('win'); Juice.haptic('success'); fx.burst(p.x, p.y, [C.gold, C.white, C.cream, C.orange], 40, 70, 30); }
    else { Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(cv, 10); }
  }

  // ---- HUD (DOM, refreshed a few times a second)
  let hudAt = 0;
  function hud(now, z) {
    if (now - hudAt < 90) return;
    hudAt = now;
    $('alive').textContent = Logic.aliveCount(s);
    const p = s.player || follow;
    $('kills').textContent = p.kills;
    const secs = Math.ceil(z.left), label = z.phase >= Logic.PHASES.length ? t.final : z.shrinking ? t.shrinking : t.ring;
    $('ringLabel').textContent = label;
    $('ringTime').textContent = z.phase >= Logic.PHASES.length ? '--' : `${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}`;
    $('ringTime').classList.toggle('warn', z.shrinking || Logic.outside(z, p.x, p.y));
    if (!s.player) return;
    const w = Logic.WEAPONS[p.gun];
    $('gun').innerHTML = '';
    $('gun').append(t.gun[p.gun] + ' ', Object.assign(document.createElement('span'), { textContent: p.reloading > 0 ? t.reload : `${p.ammo}/${w.mag}` }));
    $('hp').style.width = Math.max(0, p.hp) + '%';
    $('hp').classList.toggle('low', p.hp < 35);
    $('heal-bar').style.width = p.healing > 0 ? (100 * (1 - p.healing / (p.healKind === 'med' ? Logic.MEDKIT.time : Logic.BANDAGE.time))) + '%' : '0';
    $('armor').textContent = p.armor ? t.vest(p.armor) : '';
    $('heal').textContent = `${Pixel.ICON.heart} ${p.meds}/${p.bands}`;
    $('heal').disabled = !(p.meds || p.bands);
    const it = s.nearLoot;
    $('take').hidden = !it;
    if (it) $('take').textContent = `${t.take} ${it.kind === 'gun' ? t.gun[it.id] : it.kind === 'armor' ? t.vest(it.lvl) : t.loot[it.kind]}`;
  }

  // ---- drawing
  function drawZone(z, ox, oy) {
    g.fillStyle = zonePattern;
    const r2 = z.r * z.r;
    for (let y = 0; y < px.h; y++) {
      const wy = y + oy - z.cy, inside = r2 - wy * wy;
      if (inside <= 0) { g.fillRect(0, y, px.w, 1); continue; }
      const h = Math.sqrt(inside), l = Math.round(z.cx - h - ox), r = Math.round(z.cx + h - ox);
      if (l > 0) g.fillRect(0, y, Math.min(l, px.w), 1);
      if (r < px.w) g.fillRect(Math.max(r, 0), y, px.w - Math.max(r, 0), 1);
    }
    const ring = (cx, cy, rad, col, dash) => {
      if (rad <= 0) return;
      const n = Math.ceil(rad * 6.283);
      g.fillStyle = col;
      for (let i = 0; i < n; i++) {
        if (dash && (i >> 2) % 2) continue;
        const a = i / rad, x = Math.round(cx + Math.cos(a) * rad - ox), y = Math.round(cy + Math.sin(a) * rad - oy);
        if (x >= 0 && y >= 0 && x < px.w && y < px.h) g.fillRect(x, y, 1, 1);
      }
    };
    ring(z.cx, z.cy, z.r, C.red, false);
    if (z.next.r < z.r - 1) ring(z.next.cx, z.next.cy, z.next.r, C.white, true);
  }

  function drawActor(a, i, ox, oy, now) {
    const x = Math.round(a.x - ox), y = Math.round(a.y - oy);
    if (x < -12 || y < -12 || x > px.w + 12 || y > px.h + 12) return;
    const w = Logic.WEAPONS[a.gun], ca = Math.cos(a.aim), sa = Math.sin(a.aim);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 3, y + 4, 7, 1); // drop shadow
    g.fillStyle = C.ink;
    for (let k = a.r - 1; k <= a.r + w.len; k++) g.fillRect(Math.round(x + ca * k), Math.round(y + sa * k), 2, 2);
    const body = a.hurt > 0.08 ? flash : bodies[i % bodies.length];
    g.drawImage(body, x - 4, y - 4);
    g.fillStyle = C.peach; // hands on the gun
    g.fillRect(Math.round(x + ca * 5 - sa * 2) - 1, Math.round(y + sa * 5 + ca * 2) - 1, 2, 2);
    g.fillRect(Math.round(x + ca * 3 + sa * 3) - 1, Math.round(y + sa * 3 - ca * 3) - 1, 2, 2);
    if (a.armor) { g.fillStyle = [C.ice, C.sky, C.blue][a.armor - 1]; g.fillRect(x - 1, y - 1, 3, 3); }
    if (a.healing > 0) { g.fillStyle = C.lime; g.fillRect(x - 4, y - 8, Math.round(9 * (1 - a.healing / (a.healKind === 'med' ? 3 : 1.4))), 1); }
    if (a === s.player && (now / 400 | 0) % 2) { g.fillStyle = C.white; g.fillRect(x, y - 7, 1, 1); g.fillRect(x - 1, y - 8, 3, 1); }
  }

  function drawMinimap(z) {
    const S = 30, mx = px.w - S - 2, my = 24, k = S / W;
    g.fillStyle = C.black; g.fillRect(mx - 1, my - 1, S + 2, S + 2);
    g.fillStyle = C.forest; g.fillRect(mx, my, S, S);
    const dot = (cx, cy, r, col) => {
      g.fillStyle = col;
      for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283, x = Math.round(mx + (cx + Math.cos(a) * r) * k), y = Math.round(my + (cy + Math.sin(a) * r) * k); if (x >= mx && y >= my && x < mx + S && y < my + S) g.fillRect(x, y, 1, 1); }
    };
    dot(z.cx, z.cy, z.r, C.red);
    dot(z.next.cx, z.next.cy, z.next.r, C.white);
    const p = follow;
    g.fillStyle = C.gold; g.fillRect(Math.round(mx + p.x * k) - 1, Math.round(my + p.y * k) - 1, 2, 2);
  }

  let last = performance.now(), frozen = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!s) return;
    if (frozen) { /* poster capture: draw the staged frame, no simulation */ }
    else if (mode === 'play') { readInput(); Logic.step(s, dt, input); input.take = false; }
    else Logic.step(s, dt, {});
    if (mode === 'menu' && (s.over || !follow.alive)) {
      if (s.over) start(true); else follow = s.actors.find(a => a.alive) || follow;
    }
    const z = Logic.zoneAt(s.zone, s.t);
    handleEvents();
    if (mode === 'play' && s.over && !frozen) endGame();
    if (mode === 'play' && lastRing !== null && z.shrinking && !lastRing) { Juice.sfx('beep'); setTimeout(() => Juice.sfx('beep'), 180); Juice.floatText(innerWidth / 2, innerHeight * 0.3, t.closing); }
    lastRing = z.shrinking;
    fx.step(dt);
    for (const f of flashes) f.life -= dt;
    while (flashes.length && flashes[0].life <= 0) flashes.shift();

    cam.x += (follow.x - cam.x) * Math.min(1, dt * 8); cam.y += (follow.y - cam.y) * Math.min(1, dt * 8);
    const ox = Math.round(cam.x - px.w / 2), oy = Math.round(cam.y - px.h / 2);
    g.fillStyle = C.navy; g.fillRect(0, 0, px.w, px.h);
    g.drawImage(ground, ox + MARGIN, oy + MARGIN, px.w, px.h, 0, 0, px.w, px.h);
    for (const o of s.world.obs) if (o.t === 'crate' && !o.dead) {
      const x = Math.round(o.x - ox), y = Math.round(o.y - oy);
      if (x < -8 || y < -8 || x > px.w || y > px.h) continue;
      g.fillStyle = C.brown; g.fillRect(x, y, 8, 8);
      g.fillStyle = o.hp > 20 ? C.tan : '#8c6400'; g.fillRect(x + 1, y + 1, 6, 6);
      g.fillStyle = C.brown; g.fillRect(x + 1, y + 1, 1, 1); g.fillRect(x + 2, y + 2, 4, 4); g.fillRect(x + 6, y + 6, 1, 1);
      g.fillStyle = C.peach; g.fillRect(x + 3, y + 3, 2, 2); g.fillRect(x + 1, y, 6, 1);
    }
    for (const it of s.world.loot) {
      const x = Math.round(it.x - ox), y = Math.round(it.y - oy) + ((now / 300 | 0) % 2);
      if (x < -8 || y < -8 || x > px.w + 8 || y > px.h + 8) continue;
      g.fillStyle = C.black; g.fillRect(x - 5, y - 4, 11, 9);
      g.fillStyle = (now / 500 | 0) % 2 ? C.white : C.gray;
      g.fillRect(x - 5, y - 4, 11, 1); g.fillRect(x - 5, y + 4, 11, 1); g.fillRect(x - 5, y - 4, 1, 9); g.fillRect(x + 5, y - 4, 1, 9);
      Pixel.sprite(g, LOOT_ART[it.kind === 'gun' ? it.id : it.kind], x, y, lootColors(it));
    }
    s.actors.forEach((a, i) => { if (!a.alive) { const x = Math.round(a.x - ox), y = Math.round(a.y - oy); g.fillStyle = C.maroon; g.fillRect(x - 2, y - 1, 5, 3); } });
    s.actors.forEach((a, i) => { if (a.alive) drawActor(a, i, ox, oy, now); });
    for (const b of s.bullets) {
      const x = Math.round(b.x - ox), y = Math.round(b.y - oy);
      g.fillStyle = C.gold;
      for (let k = 1; k <= 3; k++) g.fillRect(Math.round(b.x - b.vx * 0.006 * k - ox), Math.round(b.y - b.vy * 0.006 * k - oy), 1, 1);
      g.fillStyle = C.white; g.fillRect(x, y, 1, 1);
    }
    for (const f of flashes) {
      const x = Math.round(f.x - ox), y = Math.round(f.y - oy);
      g.fillStyle = C.cream; g.fillRect(x - 1, y - 1, 3, 3);
      g.fillStyle = C.gold; g.fillRect(Math.round(x + Math.cos(f.ang) * 3), Math.round(y + Math.sin(f.ang) * 3), 2, 2);
    }
    g.save(); g.translate(-ox, -oy); fx.draw(g); g.restore();
    for (const o of s.world.obs) if (o.t === 'tree') { // canopies above everyone, see-through when someone is under them
      const x = Math.round(o.x - ox), y = Math.round(o.y - oy);
      if (x < -12 || y < -12 || x > px.w + 12 || y > px.h + 12) continue;
      const under = s.actors.some(a => a.alive && Math.hypot(a.x - o.x, a.y - o.y) < 10);
      g.drawImage(under ? canopySeeThrough : canopy, x - 9, y - 11);
    }
    drawZone(z, ox, oy);
    drawMinimap(z);
    hud(now, z);
  }

  // #poster: hermetic capture for the feed poster. A bot drives "you" until a fight is on screen.
  if (location.hash === '#poster') {
    for (let tries = 0, ok = false; !ok && tries < 20; tries++) {
      start(false);
      s.player.bot = true;
      for (let i = 0; i < 30 * 200 && !s.over; i++) {
        Logic.step(s, 1 / 30, {}); s.events.length = 0;
        const p = s.player, q = p.target;
        if (s.t > 30 && q && q.alive && p.hp > 30 && Math.hypot(q.x - p.x, q.y - p.y) < 45 && s.bullets.length > 1) { ok = true; break; }
      }
    }
    $('hint').hidden = true;
    cam = { x: s.player.x, y: s.player.y };
    frozen = true;
  } else start(true);
  requestAnimationFrame(frame);
})();
