# Quiet Town (ES: Pueblo Callado)

You wake up and the town is empty. The tap still runs and the fridge still hums, but the water shuts off around
day 7 and the power around day 14 (the tap sputters and the lights flicker the day before). Eat the fridge
food before it spoils, scavenge the houses, the supermarket and the hardware store, read books to learn recipes, and
build a little base: a campfire to boil creek water and cook, a fishing rod, garden plots, a rain barrel, crates.
No zombies, no enemies: just you, the clock and your stomach.

## Controls and rules
- Tap the ground to walk; tap a thing (fridge, tree, creek, bush…) to walk to it and get its actions.
- BAG: eat, drink, read, drop (16 slots). BUILD: recipes (locked ones say why). SKILLS: levels and books read.
- 1 game day = 10 real minutes; the clock stops while a panel is open. Actions take game time.
- Food / water drain; at 0 health drains until you die (≈ 3–4 days without water). Death restarts the run.
- Perishables show "good until day N"; eating spoiled food hurts. When the power dies, fridge/cooler food lasts 1 more day.
- Creek water is dirty (hurts) until boiled at a campfire (1 stick of fuel) or on the stove while power lasts.
- Skills rise by doing (Foraging, Fishing, Farming, Cooking, Carpentry, levels 0–5): more berries, better catch odds,
  faster crops, bigger meals. Books unlock recipes (rod, plot, crate, rain barrel, stew); Carpentry gates the axe, crate, barrel.
- Rain (~1/3 of days) fills barrels and waters plots. Plots need water every day; 4 days to grow (3 at Farming 3).
- Build mode: BUILD → Make on a placeable → tap a yellow tile around you. Log walls keep placing while you have logs;
  walls, doors and traps can be taken down for part of their materials.
- Snare traps (Foraging 1, on grass): more trees around and bait (berries/carrot) = better odds; catches rabbits or squirrels → roast meat.
- Chickens wander the park and yards; grab one (it may flap away), build a coop (Carpentry 1, hammer), put hens in: 1 egg per hen a day.
- Doors on every house and shop: closed doors open as you walk through; tap to open/close; build your own doors.
- Fire: a campfire next to wood (trees, walls, doors, crates, coop, furniture) can set it alight; fire spreads to
  neighbours, burns things down (trees → black stumps, contents lost), hurts you up close. Douse with a water bottle; rain puts it out.
- Weather per day: clear, cloudy, rain, storm (lightning can set a tree on fire). Forecast for tomorrow at 19:00.
- Lighter (12 uses; one at home) needed to light a campfire or set wood on fire; fire drill (Foraging 2) is the slow
  fallback. Flashlight: beam in your walking direction at night, battery drains, swap in batteries.
- Fog of war: you see only what you've explored; buildings stay dark until you step inside.
- Autosaves to localStorage `quiet-town.save` every 5 s and on every action. `?lang=es` forces Spanish.

## Map
48×60 tiles of 8 px: your house + 8 houses, supermarket, hardware store, park, a creek on the east side with two
bridges, woods along the edges. Built in code (`buildWorld` in `web/logic.js`); all art drawn in code (`web/game.js`).

## Code map
- `web/logic.js`: world gen, items, recipes, cooking, stats/time tick, services, rain, farming, skills, save (pure, node-tested).
- `web/game.js`: tiles/sprites, camera, night lighting, rain, tap-to-walk, panels, EN/ES text, juice.
- `tests/logic.test.js`: reachability of every object, service cut order, spoilage, death, crafting gates, fishing,
  farming cycle, rain barrels, containers, sleep, save round-trip.
- `tools/bot.py`: real taps in headless Chromium (fridge → take all → eat → stones/sticks → build campfire → skills),
  then jumps to day 7 / day 14 night / death, and shoots the poster.

## Test
`tools/run_tests.sh` (GREEN) · `tools/build.sh` · `backend/.venv/bin/python tools/web_smoke.py games/quiet-town/export/web $TMPDIR/qt` ·
`backend/.venv/bin/python games/quiet-town/tools/bot.py games/quiet-town/export/web $TMPDIR/qt-bot [es]`.

## Ideas for v2
Winter and cold (temperature, clothes, firewood stock), illness, more books/recipes (water filter, smoker, traps),
sounds of rain and fire, a bigger map with a second neighbourhood, a map screen.
