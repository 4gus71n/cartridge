# Cartridge design standard: "8-bit console" (v1.1, 2026-12-24)

Every HTML cartridge looks like it runs on the same imaginary 8-bit console. The kit does the
work: `_shared/pixel.js` + `_shared/pixel.css` (look) and `_shared/juice.js` (sound, haptics, shake).
Reference games: `orbital`, `tubes`, `fuse`, `circuit`, `fizz`.

## Screen
- Draw the game on a **low-res canvas** (~104–110 px across: chunky, ~4 CSS px per pixel on a phone) scaled up with `image-rendering: pixelated`:
  `Pixel.screen(canvas, 110)`, or a fixed board scaled to fit (Fuse 9×11 tiles of 12 px, Circuit 14-px tiles, Fizz 13-px bubbles).
- Black background. Integer coordinates only (`Math.round`), no anti-aliasing, no gradients, no blur, no shadows.

## Colour
- Only `Pixel.C` colours (a 24-colour NES-style palette). Shading uses a 4-step ramp from `Pixel.RAMPS`
  (shadow, dark, mid, light), mixed with 4×4 Bayer dithering (`Pixel.dither`, `Pixel.sphere`).
- One **accent** per game (`--accent` in CSS, used by button shadows): Orbital sky, Tubes pink, Fuse red, Circuit gold, Fizz green.

## Shapes and sprites
- Sprites are string art (`'..ww..'` rows + a colour map) drawn with `Pixel.sprite`. Characters 10×10 to 10×11,
  tiles 12×12, icons 6×6. Two-frame animations at ~6 fps (`(now / 160 | 0) % 2`).
- Light comes from the top-left: light edge top/left, dark edge bottom/right, drop shadow below.
- Round things (planets, balls) come from `Pixel.sphere(radius, ramp, look)`, prerendered and cached.

## Text
- In the canvas: the 3×5 bitmap font, `Pixel.text` (scale 1 for labels and floating "+100", 3 for a big score).
  Accents fold to plain letters (Spanish works).
- DOM UI (HUD, buttons, overlays): `pixel.css` = bold monospace, UPPERCASE, letter-spaced.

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
