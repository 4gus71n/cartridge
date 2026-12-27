# Rainbow Train

A colouring toy for toddlers (about 3 years old). A smiling train chugs in with sleepy grey cars. Tap a
paint pot, then tap a car: it fills with colour, splashes and wakes up smiling. When every car has colour
the train cheers (confetti, toot) and chugs away, and a new train arrives. Every third train carries
balloons that show a colour pattern; matching it earns gold stars, but any colour still counts.

## Controls
Single taps only, no text to read, no fail states, no timers.
- Tap a paint pot to pick that colour (default red, so tapping a car works straight away).
- Tap a car to paint it. Tapping a car that already has the picked colour moves to the next colour.
- Tap the engine for a toot. Taps anywhere else make sparkles. Speaker button (top right) mutes.
- After 5 s with no taps, a grey car and the picked pot hop to show what to do next.

## Rules
Rounds 1-2 have 3 cars, later rounds 4. Rounds 3, 6, 9... show a hint pattern (ABAB, rainbow run, or all
one colour). Trains painted and mute are saved through `CartridgeStore`.

## Content
All art is drawn in code (`_draw`), and all sounds are made in code (`scripts/sfx.gd`). No third-party
assets. There is no in-game text, so there are no i18n strings; the title and description in
`cartridge.json` are EN/ES.

## Code map
- `scripts/train_logic.gd` rules (cars, selected pot, hint patterns), no scene dependency.
- `scripts/main.gd` state machine (arrive, wait, party, leave), input, particles, all drawing.
- `scripts/sfx.gd` sounds: toot, splash, chug, one note per pot, cheer, sparkle.
- `scripts/settings.gd` mute + trains count. `scripts/cartridge_store.gd` copied from `_shared`.

## Testing
- `tools/run_tests.sh` → GREEN (`logic_check` 14 rules; `scene_check` boots the real scene, paints a
  train and checks the party, the departure and the next train).
- `web_smoke.py` with `smoke.json` plays 3 trains, including a hint train.
- Poster: `godot --path . --resolution 720x1280 --script tools/capture.gd -- $PWD/poster.png`.

## Ideas for v2
Engine colour choice, a sticker book of finished trains, tablet layout tuning.
