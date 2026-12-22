# HTML cartridge template

Copy this folder to `games/<slug>/` to start a new plain HTML/JS game, then:

1. Set `slug`, titles, descriptions, accents in `cartridge.json`; rename `template.best` in `web/game.js` to `<slug>.…`.
2. Rules go in `web/logic.js` (pure, tested by `tests/*.test.js` with `node --test`); DOM and feel in `web/game.js`.
3. Game feel comes from `games/_shared/juice.js` (sfx, haptics, particles, float text, shake, punch, tween) and
   `juice.css` (dark theme, buttons). `tools/build.sh` copies them into the export, don't fork them.
4. `tools/run_tests.sh` → GREEN, `tools/build.sh`, then
   `backend/.venv/bin/python tools/web_smoke.py games/<slug>/export/web $TMPDIR/<slug>-smoke`.
5. `poster.png` (720×1280) = a real mid-game screenshot.

The demo is "Orb": tap the orb before it fades; faster taps score more and the rounds speed up.
