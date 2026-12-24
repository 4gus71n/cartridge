"""Build "Cartridge Pixel", the house bitmap font + pixel icons (original work, CC0).

Single source of truth for the glyphs. Writes:
  games/_shared/cartridge-pixel.woff  (web, loaded by pixel.css)
  games/_shared/cartridge-pixel.ttf   (Godot / native)
  games/_shared/pixel.js              (the same glyph table, between FONT:BEGIN/END, for canvas text)

Glyphs are drawn thin on a 5x7 grid and emboldened to 6x7 (arcade style); accented capitals add
2 rows above the cap height. Icons are 7x7 in the Private Use Area (U+E000...), so a button just
contains a character: <button>&#xE000;</button>.

Run: python3 tools/build_pixel_font.py   (needs `pip install fonttools`; build time only)
"""

import json
import pathlib
import re

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

SHARED = pathlib.Path(__file__).resolve().parent.parent / "games" / "_shared"
PX = 128            # font units per pixel; em = 8 px
CAP = 7             # cap height in pixels

# Thin 5x7 glyphs, top row first.
BASE = {
    "A": ".###.|#...#|#...#|#####|#...#|#...#|#...#",
    "B": "####.|#...#|#...#|####.|#...#|#...#|####.",
    "C": ".###.|#...#|#....|#....|#....|#...#|.###.",
    "D": "###..|#..#.|#...#|#...#|#...#|#..#.|###..",
    "E": "#####|#....|#....|####.|#....|#....|#####",
    "F": "#####|#....|#....|####.|#....|#....|#....",
    "G": ".###.|#...#|#....|#.###|#...#|#...#|.####",
    "H": "#...#|#...#|#...#|#####|#...#|#...#|#...#",
    "I": ".###.|..#..|..#..|..#..|..#..|..#..|.###.",
    "J": "..###|...#.|...#.|...#.|...#.|#..#.|.##..",
    "K": "#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#",
    "L": "#....|#....|#....|#....|#....|#....|#####",
    "M": "#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#",
    "N": "#...#|#...#|##..#|#.#.#|#..##|#...#|#...#",
    "O": ".###.|#...#|#...#|#...#|#...#|#...#|.###.",
    "P": "####.|#...#|#...#|####.|#....|#....|#....",
    "Q": ".###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#",
    "R": "####.|#...#|#...#|####.|#.#..|#..#.|#...#",
    "S": ".####|#....|#....|.###.|....#|....#|####.",
    "T": "#####|..#..|..#..|..#..|..#..|..#..|..#..",
    "U": "#...#|#...#|#...#|#...#|#...#|#...#|.###.",
    "V": "#...#|#...#|#...#|#...#|#...#|.#.#.|..#..",
    "W": "#...#|#...#|#...#|#.#.#|#.#.#|#.#.#|.#.#.",
    "X": "#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#",
    "Y": "#...#|#...#|#...#|.#.#.|..#..|..#..|..#..",
    "Z": "#####|....#|...#.|..#..|.#...|#....|#####",
    "0": ".##..|#..#.|#..#.|#..#.|#..#.|#..#.|.##..",  # narrow, so it never reads as O or 8 when bold
    "1": "..#..|.##..|..#..|..#..|..#..|..#..|.###.",
    "2": ".###.|#...#|....#|...#.|..#..|.#...|#####",
    "3": "#####|...#.|..#..|...#.|....#|#...#|.###.",
    "4": "...#.|..##.|.#.#.|#..#.|#####|...#.|...#.",
    "5": "#####|#....|####.|....#|....#|#...#|.###.",
    "6": "..##.|.#...|#....|####.|#...#|#...#|.###.",
    "7": "#####|....#|...#.|..#..|.#...|.#...|.#...",
    "8": ".###.|#...#|#...#|.###.|#...#|#...#|.###.",
    "9": ".###.|#...#|#...#|.####|....#|...#.|.##..",
    " ": ".....|.....|.....|.....|.....|.....|.....",
    "!": "..#..|..#..|..#..|..#..|..#..|.....|..#..",
    "?": ".###.|#...#|....#|...#.|..#..|.....|..#..",
    ".": ".....|.....|.....|.....|.....|.##..|.##..",
    ",": ".....|.....|.....|.....|.##..|.##..|..#..",
    ":": ".....|.##..|.##..|.....|.##..|.##..|.....",
    ";": ".....|.##..|.##..|.....|.##..|.##..|..#..",
    "-": ".....|.....|.....|#####|.....|.....|.....",
    "+": ".....|..#..|..#..|#####|..#..|..#..|.....",
    "=": ".....|.....|#####|.....|#####|.....|.....",
    "*": ".....|..#..|#.#.#|.###.|#.#.#|..#..|.....",
    "/": ".....|....#|...#.|..#..|.#...|#....|.....",
    "'": "..#..|..#..|.....|.....|.....|.....|.....",
    '"': ".#.#.|.#.#.|.....|.....|.....|.....|.....",
    "(": "...#.|..#..|.#...|.#...|.#...|..#..|...#.",
    ")": ".#...|..#..|...#.|...#.|...#.|..#..|.#...",
    "[": ".###.|.#...|.#...|.#...|.#...|.#...|.###.",
    "]": ".###.|...#.|...#.|...#.|...#.|...#.|.###.",
    "<": "...#.|..#..|.#...|#....|.#...|..#..|...#.",
    ">": ".#...|..#..|...#.|....#|...#.|..#..|.#...",
    "%": "##...|##..#|...#.|..#..|.#...|#..##|...##",
    "&": ".##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#",
    "#": ".#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.",
    "@": ".###.|#...#|....#|.##.#|#.#.#|#.#.#|.###.",
    "_": ".....|.....|.....|.....|.....|.....|#####",
    "·": ".....|.....|.....|..#..|.....|.....|.....",
    "°": ".##..|#..#.|#..#.|.##..|.....|.....|.....",
    "×": ".....|#...#|.#.#.|..#..|.#.#.|#...#|.....",
    "$": "..#..|.####|#.#..|.###.|..#.#|####.|..#..",
}
BASE["¡"] = "|".join(reversed(BASE["!"].split("|")))
BASE["¿"] = "|".join(r[::-1] for r in reversed(BASE["?"].split("|")))

# Accent rows (2, above the cap) + the base letter.
MARKS = {"acute": "...#.|..#..", "grave": ".#...|..#..", "diaeresis": ".....|.#.#.", "tilde": ".##.#|#..#.", "circumflex": "..#..|.#.#."}
ACCENTED = {"Á": ("A", "acute"), "É": ("E", "acute"), "Í": ("I", "acute"), "Ó": ("O", "acute"), "Ú": ("U", "acute"),
            "À": ("A", "grave"), "È": ("E", "grave"), "Ü": ("U", "diaeresis"), "Ï": ("I", "diaeresis"), "Ö": ("O", "diaeresis"),
            "Ä": ("A", "diaeresis"), "Ñ": ("N", "tilde"), "Ç": ("C", None), "Â": ("A", "circumflex"), "Ê": ("E", "circumflex"),
            "Ô": ("O", "circumflex")}

# 7x7 icons, not emboldened. Private Use Area so they never collide with text.
ICONS = {
    "soundOn":  (0xE000, "..#....|.##..#.|###.#.#|###.#.#|###.#.#|.##..#.|..#...."),
    "soundOff": (0xE001, "..#....|.##....|###.#.#|###..#.|###.#.#|.##....|..#...."),
    "undo":     (0xE002, "..#....|.##....|######.|.##...#|..#...#|.....#.|..###.."),
    "restart":  (0xE003, "..###.#|.#...##|#...###|#......|#.....#|.#...#.|..###.."),
    "up":       (0xE004, "...#...|..###..|.#####.|#######|..###..|..###..|..###.."),
    "down":     (0xE005, None),
    "left":     (0xE006, None),
    "right":    (0xE007, None),
    "bomb":     (0xE008, ".....#.|....#..|..###..|.#####.|#.#####|#######|.#####."),
    "pause":    (0xE009, ".......|.##.##.|.##.##.|.##.##.|.##.##.|.##.##.|......."),
    "play":     (0xE00A, ".#.....|.##....|.###...|.####..|.###...|.##....|.#....."),
    "home":     (0xE00B, "...#...|..###..|.#####.|#######|.#...#.|.#.#.#.|.#.#.#."),
    "star":     (0xE00C, "...#...|...#...|#######|.#####.|..###..|.##.##.|#.....#"),
    "heart":    (0xE00D, ".##.##.|#######|#######|.#####.|..###..|...#...|......."),
    "check":    (0xE00E, ".......|......#|.....##|#...##.|##.##..|.###...|..#...."),
    "close":    (0xE00F, "#.....#|.#...#.|..#.#..|...#...|..#.#..|.#...#.|#.....#"),
    "menu":     (0xE010, ".......|#######|.......|#######|.......|#######|......."),
    "flag":     (0xE011, ".##....|.####..|.######|.####..|.#.....|.#.....|###...."),
    "mine":     (0xE012, "...#...|.#.#.#.|..###..|###.###|..###..|.#.#.#.|...#..."),
    "fire":     (0xE013, "...#...|..##...|..###.#|.#####.|##.####|##..###|.#####."),
}


def rows(s):
    return s.split("|")


def rot90(r):  # clockwise
    n = len(r)
    return ["".join(r[n - 1 - j][i] for j in range(n)) for i in range(len(r[0]))]


up = rows(ICONS["up"][1])
ICONS["right"] = (0xE007, "|".join(rot90(up)))
ICONS["down"] = (0xE005, "|".join(rot90(rot90(up))))
ICONS["left"] = (0xE006, "|".join(rot90(rot90(rot90(up)))))


def bold(r):
    """Arcade-style emboldening: every pixel also lights its right neighbour (5 -> 6 wide)."""
    out = []
    for row in r:
        row = row + "."
        out.append("".join("#" if row[x] == "#" or (x > 0 and row[x - 1] == "#") else "." for x in range(len(row))))
    return out


def glyph_table():
    """char -> rows (top first). 7 rows = cap height; 9 rows = 2 accent rows above the cap."""
    table = {ch: bold(rows(s)) for ch, s in BASE.items()}
    for ch, (base, mark) in ACCENTED.items():
        b = bold(rows(BASE[base]))
        if mark is None:  # Ç: cedilla below the C, drawn as a descender row
            table[ch] = b + ["..##..", ]
        else:
            table[ch] = bold(rows(MARKS[mark])) + b
    for name, (cp, s) in ICONS.items():
        table[chr(cp)] = rows(s)
    return table


def draw(pen, r, descend=0):
    """Pixel runs as rectangles; the bottom row of `r` sits `descend` px below the baseline."""
    h = len(r)
    for j, row in enumerate(r):
        y0 = (h - 1 - j - descend) * PX
        x = 0
        while x < len(row):
            if row[x] != "#":
                x += 1
                continue
            s = x
            while x < len(row) and row[x] == "#":
                x += 1
            # 1-unit overlap downwards hides seams between rows when antialiased
            pen.moveTo((s * PX, y0 - 1)); pen.lineTo((s * PX, y0 + PX)); pen.lineTo((x * PX, y0 + PX)); pen.lineTo((x * PX, y0 - 1)); pen.closePath()


def build():
    table = glyph_table()
    names = {ch: f"uni{ord(ch):04X}" for ch in table}
    order = [".notdef"] + list(names.values())
    fb = FontBuilder(8 * PX, isTTF=True)
    fb.setupGlyphOrder(order)
    cmap = {ord(ch): n for ch, n in names.items()}
    for ch, n in names.items():  # lowercase renders as capitals (classic arcade)
        lo = ch.lower()
        if lo != ch and len(lo) == 1:
            cmap[ord(lo)] = n
    fb.setupCharacterMap(cmap)
    glyphs, metrics = {}, {}
    pen = TTGlyphPen(None); glyphs[".notdef"] = pen.glyph(); metrics[".notdef"] = (7 * PX, 0)
    for ch, n in names.items():
        r = table[ch]
        pen = TTGlyphPen(None)
        draw(pen, r, descend=1 if ch == "Ç" else 0)
        glyphs[n] = pen.glyph()
        metrics[n] = ((len(r[0]) + 1) * PX, 0)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=9 * PX, descent=-PX)
    fb.setupNameTable({"familyName": "Cartridge Pixel", "styleName": "Regular",
                       "copyright": "Cartridge Studio, released under CC0 1.0", "licenseDescription": "CC0 1.0 Universal"})
    fb.setupOS2(sTypoAscender=9 * PX, sTypoDescender=-PX, sTypoLineGap=0, usWinAscent=9 * PX, usWinDescent=PX,
                sCapHeight=CAP * PX, sxHeight=CAP * PX)
    fb.setupPost()
    fb.save(SHARED / "cartridge-pixel.ttf")
    fb.font.flavor = "woff"
    fb.save(SHARED / "cartridge-pixel.woff")

    js = SHARED / "pixel.js"
    data = json.dumps({ch: r for ch, r in table.items()}, ensure_ascii=False, separators=(",", ":"))
    icons = json.dumps({name: chr(cp) for name, (cp, _) in ICONS.items()}, ensure_ascii=True)
    block = f"/* FONT:BEGIN generated by tools/build_pixel_font.py, do not edit */\n  const GLYPHS = {data};\n  const ICON = {icons};\n  /* FONT:END */"
    src = re.sub(r"/\* FONT:BEGIN.*?FONT:END \*/", lambda _: block, js.read_text(), flags=re.S)
    js.write_text(src)
    print(f"{len(table)} glyphs ({len(ICONS)} icons) -> cartridge-pixel.ttf/.woff + pixel.js")


if __name__ == "__main__":
    build()
