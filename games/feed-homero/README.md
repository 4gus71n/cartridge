# Feed Homero

A toddler game (age ~3). Homero, a round seal-point Siamese cat with blue eyes, thinks of a food in a bubble; the child drags (or just taps) the
matching food from the picnic blanket into his mouth. Right food: munch munch, crumbs, happy dance, hearts. Wrong
food: a silly "bleh" face and the food bounces back. No words, no timers, no fail state.

## Play
- **Drag** a food into the mouth (dropping anywhere near the mouth counts), or **tap** it and it flies there itself.
- Each food's whole column of the blanket is its touch target.
- Five stars at the top fill up, one per feed. All five = a party (confetti, longer dance), then they reset.
- After 6 s without a touch, the right food hops gently as a hint.

## Progression (`web/logic.js`)
8 feeds of **colours** (round gumballs, the bubble shows the colour), then 8 of **shapes** (cookies, all one colour),
then **both** forever (coloured jellies; decoys always include one food with the same colour and one with the same
shape). Each stage opens with 3 foods, then 4. Progress is saved (`feed-homero.fed`); a new launch resumes at the
start of the stage reached. `?fed=N` jumps to a stage (smoke tests, poster).

## Code map
- `web/logic.js` (pure rules: stages, rounds, matching), tested by `tests/logic.test.js`.
- `web/game.js` (16-bit console style art drawn in code: 200-px canvas, hue-shifted 8-tone shading in 15-bit colour; cat, foods, bubble, blanket; input; animations; sounds via the
  shared juice kit).
- `tools/build.sh`, `tools/run_tests.sh` (gate), `tools/stage_smoke.py` (web_smoke against `?fed=N`),
  `tools/party_smoke.json` (22 taps that reach the 5-star party), `tools/capture_poster.py` (720×1280 poster).

## Test
```
tools/run_tests.sh && tools/build.sh
~/cartridge/backend/.venv/bin/python ~/cartridge/tools/web_smoke.py export/web $TMPDIR/feed-homero-smoke
~/cartridge/backend/.venv/bin/python tools/stage_smoke.py export/web $TMPDIR/hm-both 16 smoke.json
```

## Content
All art is drawn in code, all original. Sounds come from the shared synth kit. No third-party content.

## Ideas for v2
Voice cues ("red!") recorded by a parent, more food kinds (fruit sprites), a second cat to pick.
