(() => {
  const T = {
    en: { title: 'Tubes', level: 'Level', solved: 'Sorted!', next: 'Next level' },
    es: { title: 'Tubos', level: 'Nivel', solved: '¡Ordenado!', next: 'Siguiente nivel' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5', '#f78c3b', '#f15bb5', '#e9ecef', '#3a86ff'];
  const $ = id => document.getElementById(id);
  const board = $('board');

  // Save after every move: players close the app without warning.
  let level = +localStorage.getItem('tubes.level') || 1;
  let state, history, sel = -1;
  try { state = JSON.parse(localStorage.getItem('tubes.state')); history = JSON.parse(localStorage.getItem('tubes.history')) || []; } catch (_) { state = null; }
  if (!Array.isArray(state)) newLevel(); else render();

  function save() {
    localStorage.setItem('tubes.level', level);
    localStorage.setItem('tubes.state', JSON.stringify(state));
    localStorage.setItem('tubes.history', JSON.stringify(history.slice(-200)));
  }
  function newLevel() { state = Logic.generate(level); history = []; sel = -1; save(); render(); }

  function layout() {
    const n = state.length, perRow = n > 6 ? Math.ceil(n / 2) : n;
    const w = Math.min(board.clientWidth || innerWidth, 520) - 24;
    const tw = Math.min(76, Math.floor(w / perRow * 0.72));
    const gap = Math.floor((w - tw * perRow) / Math.max(1, perRow - 1));
    board.style.setProperty('--tw', tw + 'px');
    board.style.setProperty('--gap', Math.min(gap, 40) + 'px');
    board.style.setProperty('--ball', (tw - 10) + 'px');
    board.style.setProperty('--lift', (tw * 1.1) + 'px');
    return perRow;
  }

  function render() {
    $('level').textContent = `${t.level} ${level}`;
    $('undo').disabled = !history.length;
    const perRow = layout();
    board.innerHTML = '';
    let row;
    state.forEach((tube, i) => {
      if (i % perRow === 0) { row = document.createElement('div'); row.className = 'row'; board.appendChild(row); }
      const el = document.createElement('div');
      el.className = 'tube' + (Logic.tubeDone(tube) ? ' done' : '') + (i === sel ? ' sel' : '');
      el.dataset.i = i;
      tube.forEach((c, j) => {
        const b = document.createElement('div');
        b.className = 'ball' + (i === sel && j === tube.length - 1 ? ' up' : '');
        b.style.background = COLORS[c];
        el.appendChild(b);
      });
      row.appendChild(el);
    });
  }

  function center(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.2]; }

  board.addEventListener('pointerdown', e => {
    const el = e.target.closest('.tube');
    if (!el) return;
    const i = +el.dataset.i;
    if (sel < 0) {
      if (!state[i].length || Logic.tubeDone(state[i])) { Juice.sfx('error'); Juice.shake(el, 5); return; }
      sel = i; Juice.sfx('tap', { pitch: 1.2 }); Juice.haptic('light'); render(); return;
    }
    if (i === sel) { sel = -1; Juice.sfx('tap', { pitch: 0.8 }); render(); return; }
    if (!Logic.canMove(state, sel, i)) {
      Juice.sfx('error'); Juice.haptic('error'); Juice.shake(el, 6);
      return;
    }
    history.push(state);
    state = Logic.move(state, sel, i);
    sel = -1;
    save(); render();
    const tubeEl = board.querySelector(`.tube[data-i="${i}"]`);
    const ball = tubeEl.lastElementChild;
    ball.animate([{ transform: 'translateY(-60px)' }, { transform: 'translateY(0)' }], { duration: 180, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    Juice.sfx('pop', { pitch: 0.8 + state[i].length * 0.12 }); Juice.haptic('light');
    if (Logic.tubeDone(state[i])) {
      const [x, y] = center(tubeEl);
      Juice.sfx('coin'); Juice.haptic('success'); Juice.punch(tubeEl, 1.08);
      Juice.burst(x, y, { color: COLORS[state[i][0]], count: 24 });
    }
    if (Logic.isSolved(state)) setTimeout(win, 350);
  });

  function win() {
    Juice.sfx('win'); Juice.haptic('success');
    for (let k = 0; k < 4; k++) setTimeout(() => Juice.burst(innerWidth * (0.2 + 0.2 * k), innerHeight * 0.35, { color: COLORS, count: 30, speed: 420 }), k * 120);
    level++; history = []; state = Logic.generate(level); save();
    $('win').hidden = false;
    Juice.punch($('win').querySelector('h2'), 1.3, 400);
  }

  $('next').onclick = () => { $('win').hidden = true; Juice.sfx('whoosh'); render(); };
  $('undo').onclick = () => { if (!history.length) return; state = history.pop(); sel = -1; save(); render(); Juice.sfx('tap', { pitch: 0.7 }); };
  $('restart').onclick = () => { if (!history.length) return; state = history[0]; history = []; sel = -1; save(); render(); Juice.sfx('whoosh'); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? '🔇' : '🔊'; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('resize', render);
})();
