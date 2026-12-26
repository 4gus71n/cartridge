# Patchwork (ES: Retazos)

Daily pixel-art jigsaw. Every picture is generated in code (our own art: 7 scene kinds × random seeds, palette
`Pixel.C` + Bayer dither) and cut into real jigsaw pieces with round knobs.

## Controls and rules
- Drag pieces from the pile onto the board; a piece snaps in within 4 art px of its spot (coin + particles).
- Hold PEEK to see a ghost of the picture on the board. SPREAD lays out the loose pieces again (edge pieces on top).
- **Daily**: 20 pieces (4×5), scene and cut from the date seed; finishing records streak and best time.
- **Practice**: Easy 12 (3×4), Normal 20 (4×5), Hard 48 (6×8), random scene; each size resumes its unfinished board.
- Finish: a shine sweeps the picture, then time / best / streak.

## Content
`web/scenes.js`: mountain lake, night city, palm beach, green valley, ringed planet, desert, coral reef. 96×120 px,
time of day / colours / layout vary by seed. No external assets.

## Code map
- `web/logic.js`: cut (knob directions), piece masks, home positions, scatter, snapping. Tests prove the pieces tile
  the picture with no gaps or overlaps for every size.
- `web/scenes.js`: picture generators. `web/game.js`: sprites (bevelled loose / flat placed / shadow), render, drag,
  timer, juice, saves, i18n.
- Saves: `patchwork.daily` `{date, kind, seed, size, pos, elapsed}`, `patchwork.practice`, `patchwork.stats`.
  Hook `window.__patch()`.

## Test
```
games/patchwork/tools/run_tests.sh && games/patchwork/tools/build.sh
backend/.venv/bin/python tools/web_smoke.py games/patchwork/export/web $TMPDIR/patch-smoke
backend/.venv/bin/python games/patchwork/tools/bot.py $TMPDIR/patch-bot [--poster]   # solve daily + hard, reload, ES
```

## Ideas for v2
Rotate-pieces mode, more scene kinds, connect loose pieces to each other before they reach the board.
