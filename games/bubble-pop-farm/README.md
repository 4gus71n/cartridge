# Bubble Pop Farm (ES: Granja de Burbujas)

A tap toy for toddlers (about 3 years old). Colourful bubbles float up over a sunny farm, each carrying an animal.
Tap a bubble and it pops: the animal says its sound, drops onto the grass, hops happily with hearts, then trots
off. No reading, no menus, no score, no timer, no way to fail, so every tap does something nice.

## Controls
- Tap a bubble: pop. The hit area is 1.3× the bubble (about 40% of the screen width), multi-touch works.
- Tap an animal on the grass: it hops and says its sound again.
- Tap anywhere else: a sparkle and a soft chime.
- Every 10 pops: a rainbow, confetti, a jingle, and every animal on the grass hops.

## Content
- 9 animals (cow, pig, sheep, horse, duck, chicken, dog, cat, frog): original pixel art in `web/sprites.js`.
- Animal voices are synthesised live with WebAudio (`VOICES` in `web/game.js`, original). No audio files.
- There's no text in the game, so EN and ES are identical. Only the catalog title and description are translated.
- There's no mute button on purpose (a toddler would find it); the device volume is the control.

## Code map
- `web/logic.js`: pure rules. Bubble spawning and spacing, the shuffled animal bag, the fall → happy → trot states, generous hit tests, the celebration every 10 pops.
- `web/sprites.js`: animal art. Fill rows plus two leg frames; the outline is added at runtime.
- `web/game.js`: canvas (`Pixel.screen`, ~100 art px across), background, bubbles, voices, input, loop.
- `tools/capture.py`: stages the poster (720×1280, pops the bubble nearest the middle).

## Test
- `tools/run_tests.sh` → GREEN (node tests for logic and sprites).
- `tools/build.sh`, then `backend/.venv/bin/python tools/web_smoke.py games/bubble-pop-farm/export/web $TMPDIR/bpf-smoke`.

## Ideas for v2
- More animals (goat, donkey, owl), day and night skies, a big "golden bubble" with a parade.
- A spoken animal name after the sound (needs recorded or licensed voices).
