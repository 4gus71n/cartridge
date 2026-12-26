# Find the Clown (ES: Busca al Payaso)

Seek-and-find for small kids. Pip, our own little clown (cone hat, white face, red nose, ruffle collar),
hides in a busy pixel-art crowd. Tap Pip to win: Pip dances, confetti flies, and the next scene loads.
No fail states, no timers, almost no text.

## Controls
- Tap Pip. Tapping anyone else makes them hop with a happy "pop"; tapping the ground sparkles. No penalty.
- `?` = hint: first tap shows a big glowing ring around Pip's area, second tap a small ring right on Pip.
  The button starts blinking after 20 s without a find.
- Mini Pip in the header always shows who to look for.

## Levels
Endless, seeded by level number (same level + screen size = same scene). Themes cycle park → beach → circus →
city → snow. Crowd grows 8 → 120 people (+9 per level); from level 4 some people wear cone hats like Pip's.
Pip is never covered: nothing drawn in front overlaps Pip's box. Progress: `localStorage['find-the-clown.level']`.

## Code map
- `web/logic.js`: pure rules (scene generation, hit test, hint ring, difficulty). Tested by `tests/logic.test.js`.
- `web/game.js`: sprites (string art + auto ink outline), backdrops, loop, input, overlays, EN/ES strings.
- Look/feel: shared `_shared/pixel.*` and `_shared/juice.js` (copied by `tools/build.sh`).

## Test
- `tools/run_tests.sh` (GREEN), `tools/build.sh`, then
  `backend/.venv/bin/python tools/web_smoke.py games/find-the-clown/export/web $TMPDIR/ftc-smoke`
  (`tools/smoke_es.json` for Spanish). The smoke script wins levels 1 and 2 at the 412×915 smoke viewport.
- `tools/capture.py <out> [level] [locale] [W H]` stages intro/play/hint/win screens and prints Pip's position
  (use it to re-aim `smoke.json` if the scene generator changes). Poster: `capture.py <out> 8 en-US 360 640` → `2-play.png`.

## Content
All art, code and sounds are original (procedural). No third-party assets.

## Ideas for v2
Pinch-zoom for even bigger crowds, more themes (farm, space), a few spoken/voiced cheers, sticker book of found scenes.
