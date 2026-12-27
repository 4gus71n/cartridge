# Dress the Hamster (ES: Viste al hámster)

Open-ended dress-up for a 3-year-old. A big pixel hamster stands in the middle; six huge picture buttons
put on hats, glasses, scarves, boots and capes, or change the place (beach, snow, space, farm). Every tap
makes a sound and the hamster reacts (wiggle, giggle, wave, hop). Tapping the hamster makes it dance.
The camera button flashes, the hamster says cheese and a polaroid flies into the gallery (top-right).
No text, no goals, no fail states.

## Controls
- Slot buttons: each tap puts on the item shown on the button (cycles through 4 items + none; the "none"
  step shows the current item with a red ✕). The place button cycles 4 backgrounds.
- Tap the hamster: dance. Tap the sky/ground: sparkles.
- Camera: take a photo (one per 0.7 s). Gallery: tap a photo to see it big, tap again to go back.

## Save
One key, `dress-the-hamster.state` in localStorage (mirrored by the Cartridge save bridge): current outfit
plus up to 12 photos (newest first, the oldest drops off; there is no delete button a toddler could hit).
Photos are stored as outfits and re-rendered, so they are tiny. `Logic.parse` never throws on junk.

## Code map
- `web/logic.js`: slots, cycling, gallery cap, save parsing (pure, `tests/logic.test.js`).
- `web/art.js`: procedural pixel art: 4 backgrounds, hamster with poses, every outfit piece, button icons.
- `web/game.js`: reactions/animation loop, buttons, camera + gallery, sounds (`_shared/juice.js` presets).
- `tools/poster.py`: captures `poster.png` from the real build with a staged save.

## Test
`tools/run_tests.sh` (GREEN), `tools/build.sh`, then
`backend/.venv/bin/python tools/web_smoke.py games/dress-the-hamster/export/web $TMPDIR/dth-smoke`.

## Content
All art and code original (procedural pixel art, synth sounds). No third-party assets.

## Ideas for v2
More items (shoes, bow ties, wands), a pet friend, sticker stamps on photos, voice giggles.
