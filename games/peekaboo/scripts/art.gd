class_name Art
## Every picture in Peekaboo, drawn in code: animals, hiding spots, scenes.

const INK := Color("3b2a40")
const CHEEK := Color(1, 0.45, 0.6, 0.45)
## main colour, light colour (muzzle / inner ear)
const ANIMAL := {
	"cat": [Color("f6a04d"), Color("ffe0bd")],
	"dog": [Color("c98b5a"), Color("f6e2cb")],
	"bunny": [Color("f4f0f7"), Color("ffbfd4")],
	"duck": [Color("ffd84a"), Color("ff9a3c")],
	"bear": [Color("a0704a"), Color("e8c9a4")],
	"frog": [Color("7fd36b"), Color("dcf7b0")],
	"pig": [Color("ffb8c8"), Color("ff8fab")],
	"mouse": [Color("bdbacd"), Color("ffc9d9")],
}


static func ellipse(c: Vector2, rx: float, ry: float, n := 36) -> PackedVector2Array:
	var p := PackedVector2Array()
	for i in n:
		var a := TAU * i / n
		p.append(c + Vector2(cos(a) * rx, sin(a) * ry))
	return p


## Filled shape with a soft dark outline.
static func shape(ci: CanvasItem, pts: PackedVector2Array, col: Color, w := 5.0) -> void:
	ci.draw_colored_polygon(pts, col)
	var loop := pts.duplicate()
	loop.append(pts[0])
	ci.draw_polyline(loop, INK, w, true)


static func oval(ci: CanvasItem, c: Vector2, rx: float, ry: float, col: Color, w := 5.0) -> void:
	shape(ci, ellipse(c, rx, ry), col, w)


static func disc(ci: CanvasItem, c: Vector2, r: float, col: Color, w := 5.0) -> void:
	ci.draw_circle(c, r + w * 0.5, INK)
	ci.draw_circle(c, r - w * 0.5, col)


# --- animals -----------------------------------------------------------------

## Head centred on `c` with radius `r`; `body` draws a round tummy below.
static func animal(ci: CanvasItem, kind: String, c: Vector2, r: float, happy: bool, blink: bool, body := false) -> void:
	var main: Color = ANIMAL[kind][0]
	var light: Color = ANIMAL[kind][1]
	if body:
		oval(ci, c + Vector2(0, r * 1.25), r * 0.8, r * 0.65, main)
		oval(ci, c + Vector2(0, r * 1.35), r * 0.45, r * 0.4, light.lerp(Color.WHITE, 0.4), 0)
	# ears / things behind the head
	match kind:
		"cat", "pig":
			for sx: int in [-1, 1]:
				var tri := PackedVector2Array([c + Vector2(sx * 0.95 * r, -0.2 * r),
					c + Vector2(sx * 0.8 * r, -1.25 * r), c + Vector2(sx * 0.15 * r, -0.85 * r)])
				shape(ci, tri, main)
				var inner := PackedVector2Array([c + Vector2(sx * 0.78 * r, -0.35 * r),
					c + Vector2(sx * 0.72 * r, -1.0 * r), c + Vector2(sx * 0.35 * r, -0.78 * r)])
				ci.draw_colored_polygon(inner, light)
		"bunny":
			for sx: int in [-1, 1]:
				oval(ci, c + Vector2(sx * 0.42 * r, -1.35 * r), 0.27 * r, 0.75 * r, main)
				ci.draw_colored_polygon(ellipse(c + Vector2(sx * 0.42 * r, -1.3 * r), 0.13 * r, 0.55 * r), light)
		"bear":
			for sx: int in [-1, 1]:
				disc(ci, c + Vector2(sx * 0.72 * r, -0.72 * r), 0.32 * r, main)
				ci.draw_circle(c + Vector2(sx * 0.72 * r, -0.72 * r), 0.16 * r, light)
		"mouse":
			for sx: int in [-1, 1]:
				disc(ci, c + Vector2(sx * 0.85 * r, -0.7 * r), 0.5 * r, main)
				ci.draw_circle(c + Vector2(sx * 0.85 * r, -0.7 * r), 0.32 * r, light)
		"frog":
			for sx: int in [-1, 1]:
				disc(ci, c + Vector2(sx * 0.48 * r, -0.78 * r), 0.36 * r, main)
		"duck":
			for k in 3:
				oval(ci, c + Vector2((k - 1) * 0.16 * r, -1.0 * r), 0.09 * r, 0.22 * r, main, 4)
	# head
	if kind == "frog":
		oval(ci, c, r * 1.1, r * 0.85, main)
	else:
		disc(ci, c, r, main)
	# dog ears flop in front
	if kind == "dog":
		for sx: int in [-1, 1]:
			oval(ci, c + Vector2(sx * 0.92 * r, 0.05 * r), 0.28 * r, 0.6 * r, main.darkened(0.3))
	# eyes
	var eye_y := -0.12 * r
	var eye_x := 0.38 * r
	if kind == "frog":
		eye_y = -0.8 * r
		eye_x = 0.48 * r
		for sx: int in [-1, 1]:
			ci.draw_circle(c + Vector2(sx * eye_x, eye_y), 0.22 * r, Color.WHITE)
	for sx: int in [-1, 1]:
		var e := c + Vector2(sx * eye_x, eye_y)
		if blink or happy:
			ci.draw_arc(e + Vector2(0, 0.05 * r), 0.11 * r, PI * 1.1, PI * 1.9, 10, INK, 5.0, true)
		else:
			ci.draw_circle(e, 0.13 * r, INK)
			ci.draw_circle(e + Vector2(-0.04 * r, -0.05 * r), 0.045 * r, Color.WHITE)
	# cheeks
	for sx: int in [-1, 1]:
		ci.draw_circle(c + Vector2(sx * 0.62 * r, 0.25 * r), 0.14 * r, CHEEK)
	# snout / beak / nose
	match kind:
		"dog", "bear", "cat":
			ci.draw_colored_polygon(ellipse(c + Vector2(0, 0.34 * r), 0.4 * r, 0.28 * r), light)
			ci.draw_colored_polygon(ellipse(c + Vector2(0, 0.2 * r), 0.12 * r, 0.08 * r), INK)
		"pig":
			oval(ci, c + Vector2(0, 0.3 * r), 0.32 * r, 0.22 * r, light, 4)
			for sx: int in [-1, 1]:
				ci.draw_circle(c + Vector2(sx * 0.11 * r, 0.3 * r), 0.06 * r, INK)
		"bunny", "mouse":
			ci.draw_colored_polygon(ellipse(c + Vector2(0, 0.2 * r), 0.09 * r, 0.07 * r), Color("ff7aa0"))
		"duck":
			oval(ci, c + Vector2(0, 0.32 * r), 0.42 * r, 0.16 * r, light, 4)
			if happy:
				oval(ci, c + Vector2(0, 0.5 * r), 0.3 * r, 0.12 * r, light.darkened(0.15), 4)
	if kind in ["cat", "mouse"]:
		for sx: int in [-1, 1]:
			for k in 2:
				ci.draw_line(c + Vector2(sx * 0.35 * r, (0.28 + k * 0.1) * r),
					c + Vector2(sx * 0.85 * r, (0.22 + k * 0.2) * r), INK, 3.0, true)
	# mouth
	if kind == "duck":
		return
	var m := c + Vector2(0, (0.42 if kind != "frog" else 0.15) * r)
	var mw := (0.55 if kind == "frog" else 0.22) * r
	if happy:
		var pts := PackedVector2Array()
		for i in 13:
			var a := PI * i / 12.0
			pts.append(m + Vector2(cos(a) * mw, sin(a) * mw * 0.9))
		shape(ci, pts, Color("b8324f"), 4)
		ci.draw_colored_polygon(ellipse(m + Vector2(0, mw * 0.6), mw * 0.5, mw * 0.25), Color("ff8fa8"))
	else:
		ci.draw_arc(m + Vector2(-mw * 0.5, 0), mw * 0.5, 0.2, PI - 0.2, 8, INK, 4.0, true)
		ci.draw_arc(m + Vector2(mw * 0.5, 0), mw * 0.5, 0.2, PI - 0.2, 8, INK, 4.0, true)


static func paw(ci: CanvasItem, kind: String, c: Vector2, r: float) -> void:
	var col: Color = ANIMAL[kind][0]
	if kind == "duck":
		col = ANIMAL[kind][1]
	oval(ci, c, r, r * 0.8, col, 4)
	for k: int in [-1, 0, 1]:
		ci.draw_line(c + Vector2(k * r * 0.4, -r * 0.1), c + Vector2(k * r * 0.4, r * 0.5), INK, 3.0, true)


# --- hiding spots (s = side of the square spot, origin top-left) -------------

## Where the animal's head sits for this cover, t = 0 (hidden) .. 1 (peeking).
static func animal_pos(cover: String, s: float, t: float) -> Vector2:
	match cover:
		"tree":
			return Vector2(s * lerpf(0.5, 0.8, t), s * 0.66)
		"door":
			return Vector2(s * 0.5, s * 0.52)
		"curtain":
			return Vector2(s * 0.5, s * 0.5)
	return Vector2(s * 0.5, s * lerpf(0.74, 0.34, t))


static func animal_radius(cover: String, s: float) -> float:
	return s * {"tree": 0.16, "door": 0.18, "curtain": 0.19}.get(cover, 0.22)


static func cover_back(ci: CanvasItem, cover: String, s: float, t: float) -> void:
	ci.draw_colored_polygon(ellipse(Vector2(s * 0.5, s * 0.96), s * 0.42, s * 0.05), Color(0, 0, 0, 0.18))
	match cover:
		"door":
			shape(ci, _rect(s * 0.14, s * 0.04, s * 0.72, s * 0.94), Color("8a5a3c"))
			ci.draw_rect(Rect2(s * 0.2, s * 0.1, s * 0.6, s * 0.88), Color("3d2c4a"))
			ci.draw_rect(Rect2(s * 0.2, s * 0.86, s * 0.6, s * 0.12), Color("5a4466"))
		"curtain":
			shape(ci, _rect(s * 0.08, s * 0.08, s * 0.84, s * 0.8), Color("fff6e8"))
			ci.draw_rect(Rect2(s * 0.13, s * 0.13, s * 0.74, s * 0.7), Color("bfe6ff"))
			ci.draw_colored_polygon(ellipse(Vector2(s * 0.3, s * 0.25), s * 0.08, s * 0.035), Color.WHITE)
			ci.draw_colored_polygon(ellipse(Vector2(s * 0.7, s * 0.3), s * 0.06, s * 0.03), Color.WHITE)
		"box":
			if t > 0.01:
				for sx: int in [-1, 1]:
					var hx := s * (0.5 - sx * 0.36)
					var tip := s * 0.24 * t
					shape(ci, PackedVector2Array([Vector2(hx, s * 0.46), Vector2(s * 0.5, s * 0.46),
						Vector2(s * 0.5 - sx * s * 0.06 * t, s * 0.46 - tip),
						Vector2(hx - sx * s * 0.1 * t, s * 0.46 - tip)]), Color("c98b4f"))


static func cover_front(ci: CanvasItem, cover: String, s: float, t: float) -> void:
	match cover:
		"bush":
			var blobs := [[0.24, 0.74, 0.2], [0.76, 0.74, 0.2], [0.5, 0.64, 0.22],
				[0.36, 0.84, 0.18], [0.64, 0.84, 0.18], [0.5, 0.86, 0.17]]
			for b in blobs:
				ci.draw_circle(Vector2(b[0], b[1]) * s, b[2] * s + 3.5, INK)
			for b in blobs:
				ci.draw_circle(Vector2(b[0], b[1]) * s, b[2] * s - 2.0, Color("4fb350"))
			for b in blobs.slice(0, 3):
				ci.draw_circle(Vector2(b[0] - 0.05, b[1] - 0.06) * s, b[2] * s * 0.35, Color("7fd36b"))
			for f in [[0.3, 0.7], [0.62, 0.6], [0.72, 0.84], [0.42, 0.88], [0.18, 0.82]]:
				_flower(ci, Vector2(f[0], f[1]) * s, s * 0.035)
		"rock":
			oval(ci, Vector2(s * 0.5, s * 0.73), s * 0.42, s * 0.26, Color("a4adb8"))
			ci.draw_colored_polygon(ellipse(Vector2(s * 0.38, s * 0.62), s * 0.14, s * 0.06), Color("c9d0d8"))
			ci.draw_colored_polygon(ellipse(Vector2(s * 0.68, s * 0.86), s * 0.1, s * 0.04), Color("8790a0"))
			ci.draw_colored_polygon(ellipse(Vector2(s * 0.7, s * 0.52), s * 0.09, s * 0.035), Color("7fc46a"))
		"box":
			shape(ci, _rect(s * 0.14, s * 0.46, s * 0.72, s * 0.5), Color("e0a96d"))
			ci.draw_rect(Rect2(s * 0.44, s * 0.46, s * 0.12, s * 0.5), Color("f3d9a8"))
			ci.draw_line(Vector2(s * 0.14, s * 0.56), Vector2(s * 0.86, s * 0.56), Color("b97c45"), 4.0)
			_heart(ci, Vector2(s * 0.3, s * 0.76), s * 0.06, Color("ff7aa0"))
			_star(ci, Vector2(s * 0.7, s * 0.76), s * 0.07, Color("ffd84a"))
		"tree":
			var blobs := [[0.28, 0.3, 0.2], [0.72, 0.3, 0.2], [0.5, 0.2, 0.24], [0.5, 0.38, 0.2]]
			shape(ci, PackedVector2Array([Vector2(s * 0.32, s * 0.4), Vector2(s * 0.68, s * 0.4),
				Vector2(s * 0.7, s * 0.92), Vector2(s * 0.8, s * 0.97), Vector2(s * 0.2, s * 0.97),
				Vector2(s * 0.3, s * 0.92)]), Color("a0683f"))
			for k in 3:
				ci.draw_arc(Vector2(s * (0.42 + k * 0.08), s * (0.6 + k * 0.1)), s * 0.04, 0.3, PI - 0.3, 8, Color("74462a"), 4.0, true)
			for b in blobs:
				ci.draw_circle(Vector2(b[0], b[1]) * s, b[2] * s + 3.5, INK)
			for b in blobs:
				ci.draw_circle(Vector2(b[0], b[1]) * s, b[2] * s - 2.0, Color("3f9e4a"))
			for b in blobs.slice(0, 3):
				ci.draw_circle(Vector2(b[0] - 0.05, b[1] - 0.05) * s, b[2] * s * 0.35, Color("62c25a"))
			for a in [[0.3, 0.36], [0.62, 0.16], [0.7, 0.36]]:
				disc(ci, Vector2(a[0], a[1]) * s, s * 0.03, Color("ff5e5e"), 3)
		"door":
			var w := s * 0.6 * (1.0 - 0.85 * t)
			var col := Color("ef6a5a")
			shape(ci, _rect(s * 0.2, s * 0.1, w, s * 0.88), col)
			if w > s * 0.2:
				var k := w / (s * 0.6)
				for row in 2:
					ci.draw_rect(Rect2(s * 0.2 + w * 0.15, s * (0.2 + row * 0.38), w * 0.7, s * 0.3), col.lightened(0.18))
				disc(ci, Vector2(s * 0.2 + w * 0.86, s * 0.58), s * 0.03 * k + 2, Color("ffd84a"), 3)
		"curtain":
			ci.draw_line(Vector2(s * 0.04, s * 0.08), Vector2(s * 0.96, s * 0.08), INK, 9.0)
			var w := s * 0.42 * (1.0 - 0.78 * t)
			for sx: int in [-1, 1]:
				var x0 := s * 0.08 if sx < 0 else s * 0.92 - w
				var pts := PackedVector2Array([Vector2(x0, s * 0.08), Vector2(x0 + w, s * 0.08)])
				for i in 7:
					var fx := x0 + w - w * i / 6.0
					pts.append(Vector2(fx, s * (0.9 + 0.025 * (i % 2))))
				shape(ci, pts, Color("9b6bd6"))
				for i in range(1, 4):
					var fx := x0 + w * i / 4.0
					ci.draw_line(Vector2(fx, s * 0.12), Vector2(fx, s * 0.86), Color("7f4fbe"), 4.0)
			shape(ci, _rect(s * 0.04, s * 0.86, s * 0.92, s * 0.06), Color("fff6e8"))


## Little hands that grab the edge of the hiding spot while peeking.
static func paws(ci: CanvasItem, cover: String, kind: String, s: float, t: float) -> void:
	if t < 0.6:
		return
	var r := s * 0.055
	match cover:
		"bush":
			for sx: int in [-1, 1]:
				paw(ci, kind, Vector2(s * (0.5 + sx * 0.15), s * 0.46), r)
		"rock":
			for sx: int in [-1, 1]:
				paw(ci, kind, Vector2(s * (0.5 + sx * 0.16), s * 0.49), r)
		"box":
			for sx: int in [-1, 1]:
				paw(ci, kind, Vector2(s * (0.5 + sx * 0.18), s * 0.47), r)
		"tree":
			paw(ci, kind, Vector2(s * 0.69, s * 0.74), r)


static func _rect(x: float, y: float, w: float, h: float) -> PackedVector2Array:
	return PackedVector2Array([Vector2(x, y), Vector2(x + w, y), Vector2(x + w, y + h), Vector2(x, y + h)])


static func _flower(ci: CanvasItem, c: Vector2, r: float) -> void:
	for k in 5:
		ci.draw_circle(c + Vector2.from_angle(TAU * k / 5.0) * r, r * 0.7, Color("fff3f8"))
	ci.draw_circle(c, r * 0.55, Color("ffc93c"))


static func _heart(ci: CanvasItem, c: Vector2, r: float, col: Color) -> void:
	ci.draw_circle(c + Vector2(-r * 0.5, 0), r * 0.55, col)
	ci.draw_circle(c + Vector2(r * 0.5, 0), r * 0.55, col)
	ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-r * 1.02, r * 0.15),
		c + Vector2(r * 1.02, r * 0.15), c + Vector2(0, r * 1.2)]), col)


static func _star(ci: CanvasItem, c: Vector2, r: float, col: Color) -> void:
	var p := PackedVector2Array()
	for k in 10:
		p.append(c + Vector2.from_angle(-PI / 2 + PI * k / 5.0) * (r if k % 2 == 0 else r * 0.45))
	ci.draw_colored_polygon(p, col)


# --- scenes -------------------------------------------------------------------

static func scene(ci: CanvasItem, kind: String, size: Vector2) -> void:
	var w := size.x
	var h := size.y
	var rng := RandomNumberGenerator.new()
	rng.seed = kind.hash()
	match kind:
		"garden":
			ci.draw_rect(Rect2(0, 0, w, h), Color("9fd8ff"))
			_sun(ci, Vector2(w * 0.86, 90), 52)
			_cloud(ci, Vector2(w * 0.2, 110), 1.0)
			ci.draw_rect(Rect2(0, h * 0.22, w, h), Color("8fd16a"))
			for x in range(0, int(w) + 40, 70):
				shape(ci, _rect(x + 10, h * 0.17, 34, h * 0.07), Color("fff3e0"), 4)
			ci.draw_rect(Rect2(0, h * 0.195, w, 10), Color("fff3e0"))
			for i in 40:
				_flower(ci, Vector2(rng.randf() * w, h * (0.25 + rng.randf() * 0.75)), 7)
		"house":
			ci.draw_rect(Rect2(0, 0, w, h), Color("ffe3c4"))
			for x in range(0, int(w) + 60, 60):
				ci.draw_rect(Rect2(x, 0, 24, h), Color("ffd8b0"))
			ci.draw_rect(Rect2(0, h * 0.9, w, h), Color("c98d5a"))
			for x in range(0, int(w), 120):
				ci.draw_line(Vector2(x, h * 0.9), Vector2(x, h), Color("a8703f"), 3)
			ci.draw_rect(Rect2(0, h * 0.9 - 14, w, 14), Color("fff6e8"))
			for i in 8:
				_heart(ci, Vector2(rng.randf() * w, h * (0.25 + rng.randf() * 0.6)), 12, Color(1, 0.6, 0.6, 0.35))
		"forest":
			ci.draw_rect(Rect2(0, 0, w, h), Color("c4ecd9"))
			_sun(ci, Vector2(w * 0.14, 90), 44)
			for x in range(-40, int(w) + 80, 80):
				var th := 160.0 + (x * 37 % 90)
				ci.draw_colored_polygon(PackedVector2Array([Vector2(x, h * 0.24), Vector2(x + 50, h * 0.24 - th),
					Vector2(x + 100, h * 0.24)]), Color("6fb88a"))
			ci.draw_rect(Rect2(0, h * 0.235, w, h), Color("5aa860"))
			for i in 14:
				var p := Vector2(rng.randf() * w, h * (0.27 + rng.randf() * 0.7))
				ci.draw_rect(Rect2(p.x - 5, p.y, 10, 16), Color("fff3e0"))
				ci.draw_colored_polygon(ellipse(p, 16, 11), Color("ff6b6b"))
				ci.draw_circle(p + Vector2(-5, -3), 3, Color.WHITE)
		"pond":
			ci.draw_rect(Rect2(0, 0, w, h), Color("aee3ff"))
			_cloud(ci, Vector2(w * 0.75, 100), 0.9)
			ci.draw_rect(Rect2(0, h * 0.2, w, h), Color("9ad66f"))
			shape(ci, ellipse(Vector2(w * 0.5, h * 0.6), w * 0.46, h * 0.34, 48), Color("6cc3ea"), 6)
			for i in 6:
				ci.draw_arc(Vector2(w * (0.3 + rng.randf() * 0.4), h * (0.4 + rng.randf() * 0.4)),
					30 + rng.randf() * 30, 0.4, PI - 0.4, 12, Color("a7e0f7"), 4, true)
			for i in 8:
				var p := Vector2(w * (0.12 + rng.randf() * 0.76), h * (0.32 + rng.randf() * 0.56))
				ci.draw_colored_polygon(ellipse(p, 26, 14), Color("5fb04a"))
			for x in [30, 70, w - 60, w - 25]:
				ci.draw_line(Vector2(x, h * 0.98), Vector2(x + 6, h * 0.82), Color("4f9a3c"), 6)
				ci.draw_colored_polygon(ellipse(Vector2(x + 6, h * 0.82), 7, 22), Color("8a5a3c"))


static func _sun(ci: CanvasItem, c: Vector2, r: float) -> void:
	for k in 10:
		var d := Vector2.from_angle(TAU * k / 10.0)
		ci.draw_line(c + d * r * 1.25, c + d * r * 1.6, Color("ffd84a"), 8, true)
	disc(ci, c, r, Color("ffe066"), 5)
	ci.draw_arc(c + Vector2(0, r * 0.1), r * 0.4, 0.4, PI - 0.4, 10, INK, 5, true)
	ci.draw_circle(c + Vector2(-r * 0.3, -r * 0.2), r * 0.08, INK)
	ci.draw_circle(c + Vector2(r * 0.3, -r * 0.2), r * 0.08, INK)


static func _cloud(ci: CanvasItem, c: Vector2, k: float) -> void:
	for b in [[-50, 10, 34], [0, -10, 46], [50, 8, 36]]:
		ci.draw_circle(c + Vector2(b[0], b[1]) * k, b[2] * k, Color.WHITE)
