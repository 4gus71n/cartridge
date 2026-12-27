# Hamster Home (ES: Hámster a casa)

A gentle pixel-art maze for little kids: tap anywhere in the maze and the hamster trots there, tile by tile,
through a garden hedge maze until it gets home. No timers, no fail states, no reading needed.

## Controls
- Tap anywhere: the hamster walks the shortest way (BFS) to that path tile. Taps on a hedge go to the nearest path tile.
- Tapping while walking changes the destination. A bouncing arrow shows where to tap until the first tap.

## Rules
- Reach the red-roofed house: confetti, jingle, "Yay!" screen, ▶ for the next maze.
- Sunflower seeds (on dead ends first) are optional collectibles; the total is kept across levels.
- Mazes are seeded per level (backtracker + a few extra openings for loops): 4×5 cells at level 1,
  +1 row per level and +1 column every other level, up to 10×16 cells. The whole maze width is on screen; the camera scrolls vertically with the hamster.
- Home is always the dead end farthest from the start (extra openings never touch it), so it caps a hallway and never blocks a pass.
- Progress (level, seeds) is saved in localStorage (`hamster-maze.level`, `hamster-maze.seeds`).

## Code map
- `web/logic.js`: maze generation, BFS path, tap resolution, stepping (pure, tested).
- `web/game.js`: canvas renderer (sprites, hedge tiles, camera), input, sound/haptics/particles via `_shared/juice.js`.
- `tests/logic.test.js`: determinism, solvability, tap rules, a bot that wins levels 1–20.
- `tools/bot.py`: plays it in headless Chromium with real taps (one tap home, 4 levels, reload, ES, big maze); `--poster` rewrites `poster.png`.

## Test
`tools/run_tests.sh` → GREEN; `tools/build.sh`; `backend/.venv/bin/python tools/web_smoke.py games/hamster-maze/export/web $TMPDIR/hm`;
`backend/.venv/bin/python games/hamster-maze/tools/bot.py $TMPDIR/hm-bot`.

## Content
All code and art original (Cartridge Studio). Sounds are procedural (juice kit).

## Ideas for v2
Background chiptune loop, more themes (snow, cave), hamster outfits bought with seeds, tablet layout.
