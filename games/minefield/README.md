# Minefield

No-guess minesweeper: the board is generated after your first tap so that every
cell can be cleared with pure logic. Godot 4.7.2, web export (no threads).

## Controls
Tap = dig · long-press (or right-click) = flag · tap a number = clear around it ·
DIG/FLAG button switches tap to flagging. Sound toggle in the menu and the game bar.

## Look (v3, 8-bit console standard, see `../DESIGN.md` "Godot games")
Cartridge Pixel font (`cartridge-pixel.ttf`, copy of `_shared`) for all text and icons,
palette in `scripts/palette.gd`, accent lilac. Board drawn as pixel art on an art-pixel
grid (4–6 screen px per pixel by difficulty), bevelled raised tiles, flat dark open tiles.
Pixel particles on cascades, flags, win and the exploded mine; square-wave/noise sfx
generated in code (`scripts/sfx.gd`).

## Code map
- `scripts/board.gd` rules + generator, `scripts/solver.gd` no-guess solver
- `scripts/board_view.gd` drawing, input, particles
- `scripts/main.gd` menu, HUD, overlay, theme (`PixelBox` = square button with hard shadow)
- `scripts/settings.gd` language, mute, best times (`user://settings.cfg` via `CartridgeStore`)

## Test
`tools/run_tests.sh` (GREEN), then web export + `tools/web_smoke.py games/minefield/export/web <out>`.

## Ideas
Resume an in-progress board; tablet screenshots.
