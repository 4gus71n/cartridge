// DOM + feel. Rules live in logic.js; game feel comes from juice.js.
(() => {
  const T = {
    en: { title: 'Orb', howto: 'Tap the orb before it fades.', play: 'Play', again: 'Play again', score: 'Score', best: 'Best', over: 'Game over' },
    es: { title: 'Orbe', howto: 'Toca el orbe antes de que se apague.', play: 'Jugar', again: 'Otra vez', score: 'Puntos', best: 'Récord', over: 'Fin del juego' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });

  const $ = id => document.getElementById(id);
  const orb = $('orb'), field = $('field');
  const BEST_KEY = 'template.best'; // unique per game: every cartridge shares one origin
  let score = 0, streak = 0, shownAt = 0, timer = 0;
  $('best').textContent = localStorage.getItem(BEST_KEY) || 0;
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  function place() {
    const r = field.getBoundingClientRect();
    orb.style.left = (60 + Math.random() * (r.width - 120)) + 'px';
    orb.style.top = (60 + Math.random() * (r.height - 120)) + 'px';
    orb.hidden = false;
    orb.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    shownAt = performance.now();
    clearTimeout(timer);
    timer = setTimeout(end, Logic.roundMs(streak));
  }

  function start() {
    score = 0; streak = 0; $('score').textContent = 0;
    $('over').hidden = true;
    Juice.sfx('whoosh');
    place();
  }

  function end() {
    orb.hidden = true;
    const best = Math.max(score, +localStorage.getItem(BEST_KEY) || 0);
    localStorage.setItem(BEST_KEY, best);
    $('best').textContent = best;
    $('overTitle').textContent = t.over;
    $('overText').textContent = `${t.score}: ${score}`;
    $('play').textContent = t.again;
    $('over').hidden = false;
    Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(document.body, 12);
  }

  orb.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const pts = Logic.scoreFor(performance.now() - shownAt);
    score += pts; streak++;
    $('score').textContent = score;
    Juice.sfx('pop', { pitch: 1 + Math.min(streak, 12) * 0.05 }); // rising pitch rewards streaks
    Juice.haptic('light');
    Juice.burst(e.clientX, e.clientY, { color: ['#ffd166', '#fff6d5', '#ef476f'] });
    Juice.floatText(e.clientX, e.clientY - 40, '+' + pts);
    Juice.punch($('score'));
    place();
  });
  field.addEventListener('pointerdown', () => { if (!orb.hidden) { Juice.sfx('error'); Juice.shake(field, 6); } });
  $('play').onclick = start;
})();
