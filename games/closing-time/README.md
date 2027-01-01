# Closing Time (ES: Hora de Cierre)

A short point-and-click graphic adventure in the old verb-bar style. You fell asleep in a massage chair at the
Galleria mall and wake up after closing time, locked in. Explore five rooms (Relaxorama, the atrium, the food court,
the Pixel Palace arcade and the security office), talk to Rosa the night janitor, pick up junk, combine it, and
get Bernie the sleeping guard's keycard to escape through the loading dock. About 15–30 minutes the first time.

## Controls
- Pick a verb (LOOK AT, PICK UP, USE, TALK TO, GIVE), then tap something in the scene. No verb: tapping an
  object looks at it, tapping an exit or the floor walks there.
- Tap an inventory item to hold it (USE … WITH), then tap a scene object or another item (combine). GIVE + item + person.
- Tap the message box to skip a line. HINT gives a nudge for the next unsolved step. Keypad: 4 digits.
- Autosaves to localStorage `closing-time.save`; Continue on the title screen. `?lang=es` forces Spanish.

## Puzzle chain (spoilers)
Quarter in the chair, free magnet bracelet → unplug Rosa's boombox so she hears you → ask her about the way out,
Bernie and the arcade (she wants her earring from the fountain) → quarter → token at the change machine → claw
machine → yo-yo → combine with the bracelet → fish the earring out → Rosa gives the breaker key → arcade power →
Galaxy Goose high score BRN 2741 → keypad → pretzel from the food court discard tray → give it to sleeping
Bernie, who drops the keycard → loading dock. Ending sting: the phone is still in the massage chair.

## Code map
- `web/logic.js`: rooms, hotspots (rects in the 128×112 scene), verbs × objects rules, Rosa's dialog tree,
  combinations, keypad, hints, save. Every line is bilingual (`{who, en, es}`). Pure, node-tested.
- `web/game.js`: all pixel art in code (rooms cached per state, sprites as string art), walking, verb/inventory UI,
  message queue, dialog, keypad, title/ending exterior, juice.
- `tests/logic.test.js`: full walkthrough, locks and gating, dialog unlock order, hints, every verb × hotspot × item
  in every room returns EN+ES text, hotspot bounds, save round-trip.
- `tools/bot.py`: plays the whole game with real taps in headless Chromium (EN or `es`) and screenshots each room.

## Test
`tools/run_tests.sh` (GREEN) · `tools/build.sh` · `backend/.venv/bin/python tools/web_smoke.py games/closing-time/export/web $TMPDIR/ct` ·
`backend/.venv/bin/python games/closing-time/tools/bot.py games/closing-time/export/web $TMPDIR/ct-bot [es]`.

## Content
All code, art, text and sounds are original (Cartridge pixel kit + juice synth). No third-party assets.

## Ideas for v2
A second act (the phone!), more rooms (cinema, department store), music, speech text above heads, more Rosa jokes.
