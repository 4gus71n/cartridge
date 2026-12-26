# Wrenfield House (La casa Wrenfield)

Survival horror in a fixed-camera 3D mansion, in the spirit of early-90s horror
adventures: flat-shaded low-poly characters, a chunky low-res render (240 px wide,
upscaled with nearest filtering), hard camera cuts, tank controls, paper documents
and a small inventory. On top of that, a **mood system**: four moods change how
Iris moves, how loud she is, and what the action button does. Original story,
characters, rooms, models and sounds; no third-party assets. EN + ES.

## Story
Vermont, 1926. Insurance adjuster Iris Calder comes to appraise the house of the
vanished clockmaker Ambrose Wren. The door shuts behind her; every clock reads
11:59. After his daughter Elsie died, Wren stopped all the clocks so she couldn't
leave, and now nothing in the house can die: rats, a wax hound, a brass maid.
Iris has to find the crank of the tower's great clock and set its hands to the
hour Elsie was born (4:15) so the house can let everyone go. One ending.

## Moods
| mood | movement | noise (how far creatures hear footsteps) | action |
|---|---|---|---|
| Normal | walk | 3.2 m | SEARCH: examine, read, take, talk, unlock |
| Sporty | run (1.8x) | 6.5 m | JUMP: 2.8 m leap (crosses the rotten floor) |
| Aggressive | walk, guard up | 3.6 m | KICK: hurts creatures, breaks jammed doors and crates |
| Discreet | tiptoe (0.5x) | 0.9 m | LISTEN: clue about what's behind a door / in the room |

Standing still is silent in every mood, so you can sneak up in Discreet, switch to
Normal and search without waking anything.

## Walkthrough (7 rooms)
1. Hall: cabinet → oil lamp. Housekeeper's letter (hints at all three creatures).
2. Library: the wax hound sleeps next to the desk. Discreet to get close, Normal
   (standing still) to search → brass key + Wren's journal. Walking in Normal wakes
   it (then it can be kicked to death, 3 kicks). Margin note in the treatise hints this.
3. Dining room: 2 gnawers (kick them). Sideboard → tonic. The cellar door is
   jammed: Aggressive kick.
4. Cellar (needs the lamp): 2 gnawers, crate nailed shut → kick → iron crank.
   Shelf → tonic. Workshop notes (hints the crate and the gap).
5. Upper hall: the brass maid patrols and listens; she can't be hurt (2 damage
   per hit). Discreet past her, Normal to unlock the nursery standing still. The
   rotten floor in front of the tower door: Sporty JUMP from the edge.
6. Nursery: Elsie's ghost (Normal: talk) tells the hour: a quarter past four.
7. Clock tower: Normal at the mechanism with the crank → set the hands to 4:15.
   A wrong time hurts (1 HP). Wren's wax body holds his last page.

Death (HP 0, or a short jump into the gap) → retry from the last room entered.

## Controls
Stick (left): up forward, down back, left/right turn (tank controls, arcs allowed).
Mood tabs, action button, BAG (items, Use for the tonic, documents to re-read), MENU
(language, sound, how to play, credits, save and quit). Multi-touch: hold the stick
and press action/moods at the same time. Desktop: arrows/WASD, Space, 1-4, I.

## Saves
`CartridgeStore` (`user://wrenfield_save.cfg`): saved on every room entry, item,
document and tonic. Continue from the title. Settings in `user://settings.cfg`.

## Code map
- `scripts/game.gd` `WrenGame`: all rules, pure (movement/collision, moods, noise,
  enemies, puzzles, inventory, save dict). Events out for the view.
- `scripts/rooms.gd` `WrenRooms`: room data (blocks, gaps, doors, spots, enemies,
  camera zones, lights).
- `scripts/view.gd` `WrenView`: builds the room in 3D (procedural 64 px textures,
  cut-away walls on the camera side), syncs and animates actors, camera cuts.
- `scripts/models.gd`: faceted low-poly models from primitives (Iris, hound,
  gnawer, maid, Elsie, Wren). Iris's scarf shows the current mood colour.
- `scripts/controls.gd`: multi-touch pad drawn in code. `scripts/main.gd`: screens + panels.
- `scripts/text.gd`: every string, EN + ES. `scripts/sfx.gd`: generated sounds + drone.

## Tests
- `tools/run_tests.sh` → GREEN. `tests/game_check.gd` (78 checks): a bot plays the
  whole game with real stick input (sneak, fights, kicks, jump, clock), plus hound /
  maid hearing, gates, falling, death + retry, save roundtrip, corrupt save, text
  completeness (EN + ES). `tests/scene_check.gd` boots the real scene and opens every panel.
- `smoke.json` / `smoke_es.json` for `tools/web_smoke.py`.
- Dev tools (need a display): `tools/capture.gd` (staged screenshots; first one is
  `poster.png`), `tools/camshots.gd` (contact sheet of every camera, for framing).

## Open points / v2 ideas
- Only verified on the Android emulator; test feel on a real phone (stick dead
  zones in `WrenControls.axes`, camera framing on very tall screens).
- Cellar is very dark on purpose; check readability on a real phone.
- No music, only a drone + effects. No hiding spots (Discreet is only quiet + listen).
- Rooms reset enemies to their spawn on re-entry (killed ones stay dead).
- More rooms/endings: the house has an attic and kitchen in the story to expand into.
