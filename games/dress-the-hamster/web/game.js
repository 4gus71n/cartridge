// DOM, animation and feel. Rules in logic.js, drawing in art.js. No text on screen: it's for a 3-year-old.
(() => {
  const $ = id => document.getElementById(id);
  const es = (navigator.language || '').startsWith('es');
  if (es) for (const [sel, l] of [['#scene', 'Hámster'], ['#galleryBtn', 'Fotos'], ['[data-slot=hat]', 'Sombrero'], ['[data-slot=glasses]', 'Gafas'],
    ['[data-slot=scarf]', 'Bufanda'], ['[data-slot=boots]', 'Botas'], ['[data-slot=cape]', 'Capa'], ['[data-slot=bg]', 'Lugar'], ['#camera', 'Foto'], ['#closeGallery', 'Cerrar']])
    document.querySelector(sel).setAttribute('aria-label', l);

  let state = Logic.parse(localStorage.getItem(Logic.KEY));
  const save = () => localStorage.setItem(Logic.KEY, JSON.stringify(state));

  const px = Pixel.screen($('scene'), 88);
  const fx = Pixel.particles();
  const floaters = []; // {rows, c, x, y, vx, vy, life}
  let react = null, lastKind = '';
  const t0 = performance.now();

  // ---- reactions: pose as a function of time since start ----
  const KINDS = {
    wiggle: { ms: 700, pose: s => ({ dx: Math.round(Math.sin(s * 28) * 3 * (1 - s / 0.7)), k: 1 + 0.07 * Math.sin(s * 28), eyes: 'happy' }) },
    giggle: { ms: 900, pose: s => ({ dy: -Math.round(Math.abs(Math.sin(s * 30)) * 1.5), eyes: 'happy', mouth: 'open', armL: [-6, -3], armR: [6, -3] }) },
    wave: { ms: 1000, pose: s => ({ eyes: (s * 4 | 0) % 2 ? 'happy' : 'open', armR: [20, -9 + Math.round(Math.sin(s * 18) * 3)] }) },
    hop: { ms: 600, pose: s => { const f = s / 0.6; return { dy: -Math.round(Math.sin(Math.PI * f) * 10), k: f > 0.85 ? 1.1 : f < 0.15 ? 1.08 : 0.94, eyes: 'happy', mouth: 'open' }; } },
    dance: { ms: 2600, pose: s => { const b = Math.sin(s * 8); return { dx: Math.round(b * 5), dy: -Math.round(Math.abs(Math.sin(s * 8)) * 5), k: 1 + 0.05 * Math.cos(s * 16),
      eyes: 'happy', mouth: 'open', armL: b > 0 ? [-19, -12] : [-12, 3], armR: b > 0 ? [12, 3] : [19, -12] }; } },
    cheese: { ms: 1100, pose: () => ({ eyes: 'happy', armR: [20, -10], mouth: 'open' }) },
  };
  const blink = now => ((now - t0) % 3300 < 130 ? { eyes: 'closed' } : {});
  function poseAt(now) {
    if (react) {
      const s = (now - react.at) / 1000;
      if (s * 1000 < KINDS[react.kind].ms) return KINDS[react.kind].pose(s);
      react = null;
    }
    return { dy: ((now - t0) / 900 | 0) % 2 ? 0 : 1, ...blink(now) }; // idle breathing
  }
  const play = (notes, gap) => notes.forEach((p, i) => setTimeout(() => Juice.sfx(p[0], { pitch: p[1], volume: p[2] || 1 }), i * gap));
  function startReaction(kind) {
    react = { kind, at: performance.now() };
    lastKind = kind;
    const a = Art.anchor(px.w, px.h);
    if (kind === 'giggle') play([['pop', 1.7], ['pop', 1.9], ['pop', 2.1], ['pop', 2.4]], 90);
    if (kind === 'wiggle') play([['tap', 1.2], ['tap', 1.5], ['tap', 1.2]], 110);
    if (kind === 'wave') play([['coin', 0.8]], 0);
    if (kind === 'hop') play([['pop', 0.7], ['tap', 1.4]], 300);
    if (kind === 'dance') {
      play([1, 1.26, 1.5, 2, 1.5, 1.26, 1.5, 2, 2.52, 2].map(p => ['tap', p, 1.2]), 230);
      for (let i = 0; i < 8; i++) setTimeout(() => float(Art.sprites.NOTE, [Pixel.C.gold, Pixel.C.pink, Pixel.C.sky, Pixel.C.lime][i % 4], a.x + (i % 2 ? 20 : -20), a.y - 20), i * 300);
    }
    if (kind === 'giggle') for (let i = 0; i < 3; i++) setTimeout(() => float(Art.sprites.HEART, Pixel.C.pink, a.x + (i - 1) * 14, a.y - 30), i * 150);
  }
  function float(rows, c, x, y) { floaters.push({ rows, c, x, y, vx: (Math.random() - 0.5) * 10, vy: -16 - Math.random() * 8, life: 1.4 }); }
  const reactRandom = () => { const ks = ['wiggle', 'giggle', 'wave', 'hop'].filter(k => k !== lastKind); startReaction(ks[Math.random() * ks.length | 0]); };

  // ---- drawing loop ----
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const g = px.g;
    Art.scene(g, px.w, px.h, state.outfit, (now - t0) / 1000, poseAt(now));
    fx.step(dt); fx.draw(g);
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]; f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
      if (f.life <= 0) { floaters.splice(i, 1); continue; }
      if (f.life > 0.25 || ((now / 60 | 0) % 2)) Art.icon(g, f.rows, Math.round(f.x), Math.round(f.y), f.c);
    }
    requestAnimationFrame(frame);
  }

  // ---- buttons ----
  const SFX = { hat: ['pop', 1.1], glasses: ['coin', 1], scarf: ['whoosh', 1], boots: ['hit', 1.4], cape: ['whoosh', 0.8], bg: ['win', 1] };
  const SPOT = { hat: -40, glasses: -15, scarf: 0, boots: 28, cape: 14, bg: -10 }; // burst height relative to the hamster
  const COLORS = { hat: ['#f8b800', '#f878f8', '#fcfcfc'], glasses: ['#fcfcfc', '#3cbcfc', '#f8b800'], scarf: ['#f83800', '#3cbcfc', '#58d854'],
    boots: ['#fcfcfc', '#bcbcbc'], cape: ['#9878f8', '#f83800', '#3cbcfc'], bg: ['#f8b800', '#f878f8', '#3cbcfc', '#58d854', '#fcfcfc'] };
  function paintIcons() {
    document.querySelectorAll('[data-slot]').forEach(b => {
      const s = b.dataset.slot;
      Art.slotIcon(b.firstElementChild.getContext('2d'), s, Logic.nextOption(state.outfit, s), state.outfit[s]);
    });
    const gc = $('galleryBtn').firstElementChild, gg = gc.getContext('2d');
    if (state.photos.length) Art.scene(gg, 84, 104, state.photos[0], 1, KINDS.cheese.pose());
    else { gg.fillStyle = '#000'; gg.fillRect(0, 0, 84, 104); Art.cameraIcon(gg); gg.drawImage(gc, 0, 0, 24, 17, 18, 38, 48, 34); gg.clearRect(0, 0, 24, 17); gg.fillStyle = '#000'; gg.fillRect(0, 0, 24, 17); }
  }
  document.querySelectorAll('[data-slot]').forEach(b => b.addEventListener('pointerdown', () => {
    const s = b.dataset.slot;
    state.outfit = Logic.cycle(state.outfit, s);
    save(); paintIcons();
    const [name, pitch] = SFX[s];
    Juice.sfx(name, { pitch: pitch * (0.9 + Math.random() * 0.3) });
    Juice.haptic('light'); Juice.punch(b, 1.08);
    const a = Art.anchor(px.w, px.h);
    if (s === 'bg') { fx.burst(px.w / 2, px.h / 2, COLORS.bg, 60, 70, 30); startReaction('hop'); }
    else { fx.burst(a.x, a.y + SPOT[s], COLORS[s], 26, 45); reactRandom(); }
  }));
  Art.cameraIcon($('camera').firstElementChild.getContext('2d'));

  $('scene').addEventListener('pointerdown', e => {
    const r = $('scene').getBoundingClientRect(), x = (e.clientX - r.left) / px.P, y = (e.clientY - r.top) / px.P;
    const a = Art.anchor(px.w, px.h);
    if (Math.abs(x - a.x) < 30 && y > a.y - 46 && y < a.y + 36) { // generous: anywhere on the hamster or its hat
      if (!react || react.kind !== 'dance') { startReaction('dance'); Juice.haptic('medium'); }
      fx.burst(x, y, COLORS.hat, 12, 40);
    } else {
      fx.burst(x, y, ['#fcfcfc', '#f8b800', '#a4e4fc'], 14, 40, 10);
      Juice.sfx('tap', { pitch: 1 + Math.random() });
    }
  });

  // ---- camera + gallery ----
  function photoCanvas(outfit) {
    const c = document.createElement('canvas'); c.width = 84; c.height = 104;
    Art.scene(c.getContext('2d'), 84, 104, outfit, 1, KINDS.cheese.pose());
    return c;
  }
  let lastShot = 0;
  $('camera').addEventListener('pointerdown', () => {
    const now = performance.now();
    if (now - lastShot < 700) return; // a toddler hammering the button still gets one photo per flash
    lastShot = now;
    Juice.sfx('key'); setTimeout(() => Juice.sfx('whoosh', { pitch: 1.6 }), 40); setTimeout(() => Juice.sfx('coin', { pitch: 1.2 }), 300);
    Juice.haptic('medium'); Juice.punch($('camera'), 1.05);
    $('flash').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
    startReaction('cheese');
    state.photos = Logic.addPhoto(state.photos, state.outfit);
    save();
    // polaroid flies from the hamster to the gallery button
    const f = document.createElement('div'); f.className = 'fly'; f.appendChild(photoCanvas(state.outfit));
    const s = $('stage').getBoundingClientRect(), gb = $('galleryBtn').getBoundingClientRect(), w = Math.min(200, s.width * 0.5);
    Object.assign(f.style, { width: w + 'px', left: (s.left + s.width / 2 - w / 2) + 'px', top: (s.top + s.height * 0.15) + 'px' });
    document.body.appendChild(f);
    const dx = gb.left + gb.width / 2 - (s.left + s.width / 2), dy = gb.top + gb.height / 2 - (s.top + s.height * 0.15 + w * 0.65);
    f.animate([{ transform: 'rotate(-6deg) scale(1)' }, { transform: 'rotate(4deg) scale(1.05)', offset: 0.4 },
      { transform: `translate(${dx}px, ${dy}px) rotate(0) scale(${gb.width / w})` }], { duration: 900, easing: 'ease-in' })
      .onfinish = () => { f.remove(); paintIcons(); Juice.punch($('galleryBtn'), 1.2); Juice.sfx('pop', { pitch: 1.5 }); };
  });

  function openGallery() {
    const box = $('photos'); box.textContent = '';
    for (const o of state.photos) {
      const b = document.createElement('button'); b.className = 'photo'; b.appendChild(photoCanvas(o));
      b.addEventListener('pointerdown', () => showBig(o)); box.appendChild(b);
    }
    for (let i = state.photos.length; i < 3; i++) { const d = document.createElement('div'); d.className = 'photo empty'; box.appendChild(d); }
    $('gallery').hidden = false; Juice.sfx('whoosh');
  }
  function showBig(o) {
    const b = document.createElement('div'); b.className = 'photo'; b.appendChild(photoCanvas(o));
    $('big').textContent = ''; $('big').appendChild(b); $('big').hidden = false;
    Juice.sfx('pop', { pitch: 1.3 }); Juice.punch(b, 1.04);
  }
  $('big').addEventListener('pointerdown', () => { $('big').hidden = true; Juice.sfx('tap'); });
  $('galleryBtn').addEventListener('pointerdown', openGallery);
  $('closeGallery').addEventListener('pointerdown', () => { $('gallery').hidden = true; Juice.sfx('tap'); });

  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').addEventListener('pointerdown', () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); });
  addEventListener('contextmenu', e => e.preventDefault());

  paintIcons();
  startReaction('wave');
  requestAnimationFrame(frame);
})();
