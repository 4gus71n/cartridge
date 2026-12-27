# Rainbow Train

A colouring toy for toddlers (about 3 years old), in the 8-bit pixel style (`games/DESIGN.md`). A little
steam train puffs into a starry night station with sleepy grey wagons. Tap a paint pot, then tap a wagon:
if the pot fits, the wagon fills with colour and wakes up smiling. When every wagon is painted there's
confetti and a tune, the train toots and leaves, and the next one arrives.

## Train kinds (cycle balloon → number → letter)
- **Balloon**: each wagon carries a coloured balloon; paint it with the same colour (6 pots).
- **Number**: wagons and pots show numbers; paint each wagon with the pot showing its number.
- **Letter**: the same with letters.
Trains 1-3 have 3 wagons, then 4. Numbers start at 1-5 and letters at A-F, and the full sets (1-9, A-Z
without Q) open up from train 7. Number and letter trains have up to 2 decoy pots.

## Toddler rules
Single taps, big targets (the whole pot cell counts, and so does a wagon's balloon), no fail state, no timer.
- A wrong pot only makes the wagon wiggle and stay grey, and the right pot blinks.
- Tapping a wagon before any pot "arms" it, and the next pot tap paints it.
- After 5 s idle, the right pot hops, then the wagon it fits.
- Tap the engine for a toot. Every 5 trains, a bigger confetti party. Mute button top right.
- Progress (train number) is saved in localStorage (`rainbow-train.n`).

## Code map
- `web/logic.js` pure rules: `makeTrain(n)` (deterministic per train number), `paint`, `complete`, `hint`.
- `web/game.js` pixel renderer + state (`in → idle → party → out → newTrain`), input, sounds (Juice).
  `window.__rt()` exposes state and tap coordinates for the bot.
- `tools/build.sh` fills `export/web/` with `web/` plus the shared juice/pixel kit.

## Testing
- `tools/run_tests.sh` → GREEN (`node --test tests/*.test.js` + shared kit tests).
- `tools/web_smoke.py games/rainbow-train/export/web <out>` uses `smoke.json`.
- `tools/bot.py <out> [--poster]` (Playwright): a wrong tap, then solves balloon, number and letter
  trains, plus 4-wagon trains of each kind. `--poster` rewrites `poster.png` (720×1280).

## Content
All art is drawn in code, and sounds come from the shared Juice synth. No third-party assets. No words
in game (numbers and letters are the content); title/description in `cartridge.json` are EN/ES.

## Ideas for v2
Colour names spoken aloud, shapes trains, a sticker book of finished trains.
