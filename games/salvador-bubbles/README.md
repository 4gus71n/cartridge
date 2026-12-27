# Salvador's Bubbles (ES: Las burbujas de Salvador)

A toddler game (age ~3) made for Salvador. Bubbles with numbers 1-6 (or colours) float in the sky. At the bottom
is a bubble machine, and next to it Salvador (brown hair, black dino t-shirt, orange shorts) pulls a lever each time
it fires. The machine fires dice balls (1-6 dots), or in colour levels balls with a paint brush. A ball pops only
the bubble whose number matches its dots (or whose colour matches the brush). A different bubble just wobbles and
lets the ball through. No words, no timers, no fail state.

## Play
- **Steering wheel** (bottom left): drag left/right to turn it; the barrel turns with it and a dotted line shows
  where the ball will go (bouncing off the walls). No auto-aim: the child aims.
- **Lever** (next to Salvador): pull it down to fire. A plain tap on the lever pulls it too. Wheel and lever
  work with two fingers at once. Taps on the sky do nothing.
- The loaded ball (in the machine's window) always matches a bubble still on screen.
- After 4 s without a shot, the matching bubbles hop and blink, the wheel and lever knob glow.
- Pop: sound, pixel burst, the number drifts up, Salvador cheers. Clear all bubbles: fanfare, confetti, three big
  stars, then the next level grows in.

## Progression (`web/logic.js` `SPECS`)
1: numbers 1-3, 3 bubbles · 2: 1-3, 4 · 3: colours (3), 4 · 4: 1-4, 5 · 5: 1-5, 6 · 6: colours (4), 6 ·
7: 1-6, 7 · 8: 1-6, 8 · 9: colours (6), 8 · then 9 bubbles, every third level colours. Level saved in
`salvador-bubbles.level`. `?level=N` jumps to a level (smoke tests, poster).

## Code map
- `web/logic.js`: pure rules (level specs, honeycomb slots, ball pick, aim clamp, ball flight + collisions).
- `web/game.js`: 16-bit (SNES-style) pixel canvas, ~200 px across, free colours with 5-step ramps, dark outlines,
  dusk sky gradient + parallax clouds + hills. Salvador sprite (20×33) with code-drawn arms, wheel, lever,
  machine, rainbow soap bubbles, dice/brush balls, effects; input; sounds and haptics from `_shared/juice.js`.
  This game deliberately leaves the 8-bit `Pixel.C` palette of games/DESIGN.md (product owner's request).
- `tools/build.sh`, `tools/run_tests.sh` (gate), `tools/play.py <out> [--level N] [--poster]` (plays real levels through the wheel + lever, screenshots, party check; `--poster` writes poster.png). `window.__sb()` exposes read-only state for it.

## Test
```
tools/run_tests.sh && tools/build.sh
~/cartridge/backend/.venv/bin/python ~/cartridge/tools/web_smoke.py export/web $TMPDIR/sb-smoke
```
`smoke.json`: steer right/left, lever tap, lever pull, a sky tap (nothing), idle hint. `tools/play.py` clears a level and checks the party + next level.

## Content
All art drawn in code, all original. Sounds from the shared synth kit. No third-party content.

## Ideas for v2
Parent-recorded voice ("three!"), counting the dots out loud, shapes levels, a dino friend in the sky.
