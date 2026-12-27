# Salvador's Bubbles (ES: Las burbujas de Salvador)

A toddler game (age ~3) made for Salvador. Bubbles with numbers 1-6 (or colours) float in the sky. At the bottom
is a bubble machine, and next to it Salvador (brown hair, black dino t-shirt, orange shorts) pulls a lever each time
it fires. The machine fires dice balls (1-6 dots), or in colour levels balls with a paint brush. A ball pops only
the bubble whose number matches its dots (or whose colour matches the brush). A different bubble just wobbles and
lets the ball through. No words, no timers, no fail state.

## Play
- **Tap a bubble**: the machine aims at it and fires. **Tap down by the machine or Salvador** (the lever) and it
  fires at a matching bubble on its own. Press and drag shows the aim line, and the ball fires when you let go.
- The loaded ball (in the machine's window) always matches a bubble still on screen, and the barrel already points
  at one.
- After 4 s without a shot, the matching bubbles hop and blink and the ball in the window bobs.
- Pop: sound, pixel burst, the number drifts up, Salvador cheers. Clear all bubbles: fanfare, confetti, three big
  stars, then the next level grows in.

## Progression (`web/logic.js` `SPECS`)
1: numbers 1-3, 3 bubbles · 2: 1-3, 4 · 3: colours (3), 4 · 4: 1-4, 5 · 5: 1-5, 6 · 6: colours (4), 6 ·
7: 1-6, 7 · 8: 1-6, 8 · 9: colours (6), 8 · then 9 bubbles, every third level colours. Level saved in
`salvador-bubbles.level`. `?level=N` jumps to a level (smoke tests, poster).

## Code map
- `web/logic.js`: pure rules (level specs, honeycomb slots, ball pick, tap-to-aim, ball flight + collisions).
- `web/game.js`: pixel canvas (~104 px across): Salvador sprite + code-drawn arms and lever, machine, soap
  bubbles, dice/brush balls, effects; input; sounds and haptics from `_shared/juice.js`.
- `tools/build.sh`, `tools/run_tests.sh` (gate), `tools/capture_poster.py` (720×1280 poster from the real build).

## Test
```
tools/run_tests.sh && tools/build.sh
~/cartridge/backend/.venv/bin/python ~/cartridge/tools/web_smoke.py export/web $TMPDIR/sb-smoke
```
`smoke.json` boots level 1, fires three lever shots (clears it, party), checks level 2, a tap on empty sky, and the idle hint.

## Content
All art drawn in code, all original. Sounds from the shared synth kit. No third-party content.

## Ideas for v2
Parent-recorded voice ("three!"), counting the dots out loud, shapes levels, a dino friend in the sky.
