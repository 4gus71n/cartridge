# Echo (ES: Eco)

Memory-sequence game on the "8-bit console" look: four big pixel pads light up with their own tone, you play the
pattern back, and every round adds one step. Each pad has a colour, a C-major chord note (G4 C5 E5 G5, triangle +
quiet square) and a shape (triangle, circle, square, plus), so it plays fine colour-blind or with sound off.

## Controls and rules
- Tap a mode, watch, then tap the pads. A wrong tap ends the run; the right pad blinks with a white frame and its
  name ("IT WAS: YELLOW") while the others dim.
- Score = rounds cleared. Playback speeds up each round (`Logic.timing`: 460 → 200 ms light, 150 → 70 ms gap).
  Every 5 rounds: "STREAK n" banner, fanfare, particles from all pads.
- Modes (all open from the start), each with its own best:
  - **Classic**: repeat the pattern.
  - **Reverse**: repeat it backwards.
  - **Chaos**: before rounds 4, 7, 10, … every pad moves to a new place (animated); follow colour and sound.
  - **Daily**: seeded from the local date (`dailySeed('YYYY-MM-DD')`), same pattern for everyone; best resets daily.
- Header: mode + score, ★ best, home (back to modes, keeps the score as a best), mute (also silences haptics, like
  the juice kit). Each pad has its own vibration pattern (Android).

## Code map
- `web/logic.js`: pure rules (PRNG, sequence, daily seed, input check per mode, chaos layout, timing, bests).
- `web/game.js`: canvas renderer (`Pixel.screen(cv, 104)`), flow, tones (own WebAudio synth), i18n EN/ES.
- Saves: `localStorage` `echo.bests` (`{classic, reverse, chaos, daily: {date, score}}`), `echo.mode`; the app host
  mirrors localStorage to its bridge.
- `window.__echo()` exposes the next correct tap for `tools/bot.py`.

## Test
```
games/echo/tools/run_tests.sh                       # node --test, GREEN
games/echo/tools/build.sh
backend/.venv/bin/python tools/web_smoke.py games/echo/export/web $TMPDIR/echo-smoke
backend/.venv/bin/python tools/web_smoke.py games/echo/export/web $TMPDIR/echo-es games/echo/es-smoke.json
backend/.venv/bin/python games/echo/tools/bot.py $TMPDIR/echo-bot            # plays every mode, win + miss, ES
backend/.venv/bin/python games/echo/tools/bot.py $TMPDIR/echo-bot --poster   # rewrites poster.png
```

## Ideas for v2
- Input time limit per step, unlockable modes, a 6-pad "hard" layout, share the daily score.
