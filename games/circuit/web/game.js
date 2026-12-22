(() => {
  const T = {
    en: { title: 'Circuit', level: 'Level', solved: 'All lit!', next: 'Next level', moves: 'Turns' },
    es: { title: 'Circuito', level: 'Nivel', solved: '¡Todo encendido!', next: 'Siguiente nivel', moves: 'Giros' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const $ = id => document.getElementById(id);
  const grid = $('grid');
  const ENDS = [[50, 0], [100, 50], [50, 100], [0, 50]];

  let level = +localStorage.getItem('circuit.level') || 1;
  let p, turns = 0, lit = new Set(), spin = []; // spin = cumulative quarter turns so CSS never animates backwards
  try { p = JSON.parse(localStorage.getItem('circuit.puzzle')); turns = +localStorage.getItem('circuit.turns') || 0; } catch (_) { p = null; }
  if (!p || !p.tiles) newLevel(); else build();

  function save() {
    localStorage.setItem('circuit.level', level);
    localStorage.setItem('circuit.puzzle', JSON.stringify(p));
    localStorage.setItem('circuit.turns', turns);
  }
  function newLevel() { p = Logic.generate(level); turns = 0; save(); build(); }

  function svgFor(i) {
    const m = p.tiles[i].m, deg = Logic.degree(m);
    let s = '<svg viewBox="0 0 100 100">';
    for (let b = 0; b < 4; b++) if (m & (1 << b)) s += `<line x1="50" y1="50" x2="${ENDS[b][0]}" y2="${ENDS[b][1]}"/>`;
    if (i === p.src) s += '<rect x="26" y="26" width="48" height="48" rx="12"/>';
    else if (deg === 1) s += '<circle cx="50" cy="50" r="22"/>';
    return s + '</svg>';
  }

  function build() {
    $('level').textContent = `${t.level} ${level}`;
    const s = Math.floor(Math.min((Math.min(innerWidth, 560) - 24) / p.w, (innerHeight - 140) / p.h)) - 3;
    grid.style.setProperty('--s', s + 'px');
    grid.style.gridTemplateColumns = `repeat(${p.w}, var(--s))`;
    grid.innerHTML = '';
    spin = p.tiles.map(tile => tile.r);
    p.tiles.forEach((tile, i) => {
      const el = document.createElement('div');
      el.className = 'tile' + (i !== p.src && Logic.degree(tile.m) === 1 ? ' lamp' : '');
      el.dataset.i = i;
      el.innerHTML = svgFor(i);
      el.firstChild.style.transform = `rotate(${spin[i] * 90}deg)`;
      grid.appendChild(el);
    });
    lit = Logic.powered(p);
    paint(false);
  }

  function paint(feedback) {
    const now = Logic.powered(p), lamps = new Set(Logic.lamps(p));
    let newLamps = 0;
    grid.childNodes.forEach((el, i) => {
      el.classList.toggle('on', now.has(i));
      if (feedback && now.has(i) && !lit.has(i) && lamps.has(i)) {
        newLamps++;
        Juice.punch(el.firstChild, 1.25);
        const r = el.getBoundingClientRect();
        Juice.burst(r.left + r.width / 2, r.top + r.height / 2, { color: ['#ffe066', '#fff6c2'], count: 10, speed: 200, life: 450 });
      }
    });
    if (newLamps) { Juice.sfx('coin', { pitch: 1 + Math.min(newLamps, 5) * 0.08 }); Juice.haptic('medium'); }
    lit = now;
  }

  grid.addEventListener('pointerdown', e => {
    const el = e.target.closest('.tile');
    if (!el || !$('win').hidden) return;
    const i = +el.dataset.i;
    p.tiles[i].r = (p.tiles[i].r + 1) & 3;
    spin[i]++;
    el.firstChild.style.transform = `rotate(${spin[i] * 90}deg)`;
    turns++;
    Juice.sfx('tap', { pitch: 0.9 + Math.random() * 0.2 }); Juice.haptic('light');
    paint(true);
    save();
    if (Logic.isSolved(p)) setTimeout(win, 300);
  });

  function win() {
    Juice.sfx('win'); Juice.haptic('success');
    Logic.lamps(p).forEach((i, k) => setTimeout(() => {
      const r = grid.childNodes[i].getBoundingClientRect();
      Juice.burst(r.left + r.width / 2, r.top + r.height / 2, { color: ['#ffe066', '#b388ff', '#fff'], count: 16 });
    }, k * 40));
    $('moves').textContent = `${t.moves}: ${turns}`;
    level++; p = Logic.generate(level); turns = 0; save();
    setTimeout(() => { $('win').hidden = false; }, 500);
  }

  $('next').onclick = () => { $('win').hidden = true; Juice.sfx('whoosh'); build(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? '🔇' : '🔊'; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('resize', build);
})();
