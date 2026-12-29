# Hide & Sneak (ES: Ladrón Escondido)

A robber is hiding somewhere in an 80s pixel-art house, and only his eyes peek out of the furniture. You are the cop:
tap anywhere and the cop walks there. Stand next to the robber's hiding spot and he jumps out ("FOUND!") and runs off
to hide somewhere else, as far from you as he can. There is no ending, the Found counter just keeps going.

## Controls and rules
- Tap the floor to walk there, or tap a piece of furniture to walk next to it.
- Robber's spot touched (even just walking past) → he jumps out, Found +1, he runs to a new spot ≥ 7 steps from the cop.
- Empty furniture wiggles and shows "?".
- Hidden for 10 s → his spot rustles and he giggles every 6 s (a hint).
- The eyes blink and look toward the cop. Found is saved in localStorage (`hide-and-sneak.found`).

## House
Laid out after the user's reference map (rotated to portrait): living room (sofa, TV, green rug), kitchen with dining
table, fridge, stove and counter, big hall with a red rug, bathroom, office, entry hall. 16×30 tiles of 8 px, all art
drawn in code (`web/game.js`, `FURN_ART`); furniture positions in `web/logic.js` (`FURNITURE`).

## Code map
- `web/logic.js`: map, BFS paths, tap targets, hiding-spot choice, escape route (pure, node-tested).
- `web/game.js`: art, cop/robber state machines, input, juice.
- `tests/logic.test.js`: map connectivity, furniture placement, tap paths, 300 random flee rounds.
- `tools/bot.py`: real taps in headless Chromium: 5 flushes, an empty search, save after reload, ES screenshot.

## Test
`tools/run_tests.sh` (GREEN) · `tools/build.sh` · `backend/.venv/bin/python tools/web_smoke.py games/hide-and-sneak/export/web $TMPDIR/hs` ·
`backend/.venv/bin/python games/hide-and-sneak/tools/bot.py games/hide-and-sneak/export/web $TMPDIR/hs-bot`.
`?lang=es` forces Spanish.

## Ideas for v2
Footstep sounds that get louder near him, a timer/best time, more rooms or a second floor.
