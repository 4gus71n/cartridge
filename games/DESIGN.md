# Cartridge design standard: "8-bit console" (v1.1, 2026-12-24)

Every HTML cartridge looks like it runs on the same imaginary 8-bit console. The kit does the
work: `_shared/pixel.js` + `_shared/pixel.css` (look) and `_shared/juice.js` (sound, haptics, shake).
Reference games: `orbital`, `tubes`, `fuse`, `circuit`, `fizz`.

## Screen
- Draw the game on a **low-res canvas** (~104–110 px across: chunky, ~4 CSS px per pixel on a phone) scaled up with `image-rendering: pixelated`:
  `Pixel.screen(canvas, 110)`, or a fixed board scaled to fit (Fuse 9×11 tiles of 12 px, Circuit 18-px tiles, Fizz 13-px bubbles).
- Black background. Integer coordinates only (`Math.round`), no anti-aliasing, no gradients, no blur, no shadows.

## Colour
- Only `Pixel.C` colours (a 24-colour NES-style palette). Shading uses a 4-step ramp from `Pixel.RAMPS`
  (shadow, dark, mid, light), mixed with 4×4 Bayer dithering (`Pixel.dither`, `Pixel.sphere`).
- One **accent** per game (`--accent` in CSS, used by button shadows): Orbital sky, Tubes pink, Fuse red, Circuit gold, Fizz green, Minefield lilac.

## Shapes and sprites
- Sprites are string art (`'..ww..'` rows + a colour map) drawn with `Pixel.sprite`. Characters 10×10 to 10×11,
  tiles 12×12, icons 6×6. Two-frame animations at ~6 fps (`(now / 160 | 0) % 2`).
- Light comes from the top-left: light edge top/left, dark edge bottom/right, drop shadow below.
- Round things (planets, balls) come from `Pixel.sphere(radius, ramp, look)`, prerendered and cached.

## Text
- One typeface everywhere: **Cartridge Pixel**, our own arcade font (6×7 bold capitals, Spanish accents, ¡¿).
  Source of truth: `tools/build_pixel_font.py` → `_shared/cartridge-pixel.woff` (web), `.ttf` (Godot), and the
  glyph table inside `_shared/pixel.js`. Lowercase renders as capitals. Edit glyphs there, then rerun the script.
- In the canvas: `Pixel.text(g, str, x, y, scale, colour)` (scale 1 for labels and "+100", 2 for a big score).
- DOM UI: `pixel.css` loads the font. Font sizes in multiples of 8 px (16 body/buttons, 24 HUD values, 32 titles).

## Icons
- **No emoji.** Icons are glyphs in the same font (Private Use Area), so they're crisp and match the type:
  `Pixel.ICON.soundOn/soundOff/undo/restart/up/down/left/right/bomb/fire/pause/play/home/star/heart/check/close/menu/flag/mine`.
- DOM: `<button class="btn ghost icon">&#xE000;</button>` (code points in the script), or set
  `textContent = Pixel.ICON.soundOff`. Canvas: `Pixel.text(g, Pixel.ICON.bomb, ...)`.

## UI chrome
- Buttons are square: `.btn` (white fill) or `.btn.ghost` (black, white border), 4–5 px hard offset shadow in the
  accent colour, press = shift into the shadow. No rounded corners anywhere.
- End/level screens: `.overlay` with an `h2` in the accent colour, one `p`, one `.btn`.
- Blinking prompts use `.blink` (1 s, stepped).
- Touch targets ≥ 48 CSS px; on-screen pads/buttons for action games (Fuse).

## Motion and feedback ("juice")
- Every meaningful event gets sound + haptic + a visual: `Juice.sfx`, `Juice.haptic`, pixel particles
  (`Pixel.particles`, 1–2 px squares), floating bitmap text, `Juice.shake` for impacts.
- Movement is snappy: short tweens (≤ 250 ms), stepped blinks, bobbing selections (±1–2 px).

## Difficulty
- Level 1 teaches with a tiny version of the puzzle; level 2 must feel like a real step up (Tubes: 3 → 7 colours).

---

# Second house style: "Vector arcade" (v1, 2026-12-24)

Glowing line art on black, like an early-80s vector monitor. Use it for action games where motion, speed and
crisp shapes matter more than sprites. Kit: `_shared/vector.js` + `_shared/vector.css` (with `juice.js` for feel).
Reference game: `drop-shift` (3D wireframe city).

## Screen
- **Full resolution**, not pixelated: `Vector.screen(canvas, onResize)` sizes the canvas to CSS px × devicePixelRatio
  and pre-scales the context, so draw in CSS px. Pick a world width (Drop Shift: 380 units) and scale by `W / worldW`.
- Black background. Each frame: `Vector.clear(g, w, h, 0.82)` (keeps a faint phosphor trail), then
  `g.globalCompositeOperation = 'lighter'` (overlapping glow adds up) and `g.globalAlpha = Vector.flicker(now)`.
- Hidden-line removal: fill solid objects with black (`source-over`) before stroking them, so distant layers don't
  show through.

## 3D wireframe
- The look of early-80s 3D vector arcades: everything is edges in perspective. `Vector.cam3` (position, yaw, pitch,
  focal) + `lines3` (flat segment lists, clipped at the near plane) + `box3`; `face3` gives clipped polygons.
- Hidden lines: sort solids far to near and fill each one's camera-facing faces black (`source-over`) before stroking.
- Depth cue: fade far objects (alpha by distance), draw a dashed drop line to the ground under the player.
- Performance: cull objects outside the view, skip the glow halo (`halo = false`) on dim layers, keep `butt` caps
  (the kit default; round caps cost ~50 % more), and lower `v.maxDpr` + `v.fit()` if frames run long.

## Strokes and colour
- Everything is a stroke, no filled sprites. `Vector.glow` strokes each path twice: a wide translucent halo plus a
  thin bright core. Helpers: `line`, `poly`, `rect`, `circle` (arcs too), `shape` (local points, rotated/scaled, several
  polylines at once). Batch many small shapes into one path (or a `Path2D`) and glow it once.
- Only `Vector.C` neon colours (green, cyan, magenta, yellow, orange, red, blue, white…); dim layers via
  `Vector.rgba(c, a)`. One colour per meaning: in Drop Shift green = buildings, cyan = drone/info, yellow = money and
  depots, magenta = the target and birds, red = danger.
- Line widths 1–2.6 CSS px; glow halo is 4.5× the core.

## Text
- In the canvas: the stroke font, `Vector.text(g, str, x, y, size, color, {align})` (A–Z, 0–9, `. , : ! ? - + / ' % ( ) = $ < >`,
  size = cap height). All caps; Spanish accents and ¡¿ fold to base glyphs. Fit long strings to the screen width.
- DOM buttons: `vector.css` `.btn` = neon outline with a glow, uppercase monospace. Icons as inline SVG strokes.

## Motion and feedback
- Particles are short line sparks along their velocity: `Vector.sparks()` (`draw(g, width, map)` takes a world→screen map).
- Same juice rules as the pixel style: every meaningful event gets sound + haptic + a visual; `Juice.shake(canvas)` for impacts.
- Blink with `(now / ms | 0) % 2`, pulse with `sin(now / 150)`; dashed lines (`setLineDash`) for zones and guides.

## Godot games
Reference: `minefield` (v3). Same rules, translated:
- **Font:** copy `_shared/cartridge-pixel.ttf` into the game, load it as a `FontFile` and set `antialiasing = NONE`,
  `hinting = NONE`, `subpixel_positioning = DISABLED`, `generate_mipmaps = false`; make it the theme's `default_font`.
  The 720-wide base viewport is ~2× CSS px on a phone, so double the CSS sizes: 32 labels/buttons, 48 HUD values,
  64 titles (multiples of 8). Icons are the same PUA glyphs (`"\uE011"` flag, `"\uE012"` mine…).
- **Pixels:** set `rendering/textures/canvas_textures/default_texture_filter=0` (nearest) and draw boards with
  `draw_rect` on an integer art-pixel grid (4–6 base px per art pixel), glyphs at font size `8 × pixel`.
  Black clear colour and boot splash.
- **Palette:** one `class_name Pal` file with the `Pixel.C` hex values as `const Color`s (`minefield/scripts/palette.gd`).
- **Chrome:** a scripted `StyleBox` (`minefield/scripts/pixel_box.gd`) draws the square face, border and hard offset
  shadow; pressed = face shifted into the shadow. Overlays: full-rect `ColorRect` black at 0.72 alpha, accent title.
- **Juice:** sfx as `AudioStreamWAV` rendered in code from square/noise notes (`minefield/scripts/sfx.gd`), mute saved
  in settings; particles are an array of 1-art-pixel squares updated in `_process`; tweens ≤ 250 ms.

