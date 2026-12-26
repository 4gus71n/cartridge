class_name WrenView
extends Node3D
## Draws the current room of a WrenGame: textured low-poly set, fixed cameras
## (hard cuts), flat-shaded actors animated from the game state.

const B := preload("res://scripts/models.gd")
const WALL_H := 3.0
const MOOD_COLORS := [Color(0.92, 0.88, 0.8), Color(0.35, 0.8, 0.4), Color(0.9, 0.25, 0.2), Color(0.45, 0.45, 0.95)]
const WALLS := {
	"green": Color(0.24, 0.34, 0.26), "red": Color(0.42, 0.16, 0.14), "blue": Color(0.2, 0.25, 0.38),
	"pink": Color(0.55, 0.38, 0.4), "brown": Color(0.36, 0.27, 0.18), "stone": Color(0.33, 0.32, 0.3),
}

var cam := Camera3D.new()
var env := Environment.new()
var room_node := Node3D.new()
var player: Node3D
var lamp := OmniLight3D.new()
var actors := {}           # enemy id -> Node3D
var cam_i := -1
var room_id := ""
var _phase := {}
static var _tex := {}


func _ready() -> void:
	add_child(room_node)
	cam.fov = 58.0
	cam.keep_aspect = Camera3D.KEEP_WIDTH
	cam.near = 0.1
	cam.far = 40.0
	add_child(cam)
	var we := WorldEnvironment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0, 0, 0)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.fog_enabled = true
	env.fog_light_color = Color(0.02, 0.02, 0.04)
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation = Vector3(-1.0, 0.6, 0)
	sun.light_energy = 0.25
	sun.light_color = Color(0.6, 0.65, 0.9)
	add_child(sun)
	player = B.iris()
	player.scale = Vector3.ONE * 1.15
	add_child(player)
	lamp.omni_range = 6.5
	lamp.light_energy = 2.6
	lamp.light_color = Color(1.0, 0.75, 0.45)
	lamp.position = Vector3(0.25, 1.1, 0.25)
	player.add_child(lamp)


# --- building -------------------------------------------------------------------

func build(g: WrenGame) -> void:
	for c in room_node.get_children():
		c.queue_free()
	actors.clear()
	_phase.clear()
	room_id = g.room
	cam_i = -1
	var r := g.R()
	var size: Vector2 = r.size
	var dark: bool = r.get("dark", false)
	env.ambient_light_color = Color(0.28, 0.29, 0.4) if not dark else Color(0.1, 0.1, 0.15)
	env.ambient_light_energy = 1.3 if not dark else 0.9
	env.fog_density = 0.025 if not dark else 0.07
	lamp.visible = dark
	# floor (with holes for gaps), walls, wainscot
	var fl := _surface(r.floor)
	_slab(Vector3(size.x / 2, -0.05, size.y / 2), Vector3(size.x, 0.1, size.y), fl)
	for gp in r.get("gaps", []):
		_slab(Vector3((gp[0] + gp[2]) / 2, 0.006, (gp[1] + gp[3]) / 2), Vector3(gp[2] - gp[0], 0.02, gp[3] - gp[1]), B.mat(Color(0, 0, 0)))
		for k in 7:
			var z: float = gp[1] + (gp[3] - gp[1]) * (k + 0.5) / 7.0
			B.box(room_node, Vector3(0.25 + 0.35 * fmod(k * 0.37, 1.0), 0.05, 0.16), Color(0.3, 0.2, 0.12), Vector3(gp[0] + 0.1, 0.0, z), Vector3(0, k * 0.3, 0.2))
			B.box(room_node, Vector3(0.2 + 0.3 * fmod(k * 0.61, 1.0), 0.05, 0.16), Color(0.3, 0.2, 0.12), Vector3(gp[2] - 0.1, 0.0, z), Vector3(0, -k * 0.4, -0.2))
	var wm := _wall_mat(r.wall)
	var panel := _surface("panel")
	# [centre, size, inward normal]
	for w in [[Vector3(size.x / 2, 0, -0.1), Vector3(size.x + 0.4, 1, 0.2), Vector3(0, 0, 1)],
			[Vector3(size.x / 2, 0, size.y + 0.1), Vector3(size.x + 0.4, 1, 0.2), Vector3(0, 0, -1)],
			[Vector3(-0.1, 0, size.y / 2), Vector3(0.2, 1, size.y), Vector3(1, 0, 0)],
			[Vector3(size.x + 0.1, 0, size.y / 2), Vector3(0.2, 1, size.y), Vector3(-1, 0, 0)]]:
		var p: Vector3 = w[0]
		var s: Vector3 = w[1]
		var inward: Vector3 = w[2] * 0.03
		if _cut(r, w[2], size):
			B.box(room_node, Vector3(s.x, 0.18, s.z), Color(0.2, 0.13, 0.08), Vector3(p.x, 0.09, p.z))
			continue
		_slab(Vector3(p.x, WALL_H / 2, p.z), Vector3(s.x, WALL_H, s.z), wm)
		_slab(Vector3(p.x, 0.5, p.z) + inward, Vector3(s.x, 1.0, s.z), panel)
		B.box(room_node, Vector3(s.x, 0.08, s.z) + Vector3(0.06, 0, 0.06), Color(0.2, 0.13, 0.08), Vector3(p.x, 1.02, p.z) + inward * 2.0)
	for d in r.doors:
		if not d.get("stairs", false) and not _cut(r, _inward(d.at, size), size):
			_door(d.at, size, g.door_open(d) or d.need == "")
		_threshold(d.at, size)
	for b in r.blocks:
		_furniture(b)
	if g.room == "foyer":
		_rug(Vector2(5, 5.2), Vector2(3.2, 2.4), Color(0.4, 0.12, 0.1))
	elif g.room == "library":
		_rug(Vector2(5.5, 5.2), Vector2(3.6, 2.8), Color(0.18, 0.22, 0.38))
		_painting(Vector3(2.2, 1.9, 0.02), 0.0, Color(0.5, 0.4, 0.25))
	elif g.room == "dining":
		_painting(Vector3(2.5, 1.9, 0.02), 0.0, Color(0.3, 0.35, 0.25))
		_painting(Vector3(9.5, 1.9, 0.02), 0.0, Color(0.45, 0.3, 0.3))
	elif g.room == "upper_hall":
		_rug(Vector2(4.6, 2.5), Vector2(8.6, 1.4), Color(0.35, 0.1, 0.1))
		_painting(Vector3(2.5, 1.8, 0.02), 0.0, Color(0.55, 0.45, 0.3), Vector2(0.8, 1.1))
	elif g.room == "nursery":
		_rug(Vector2(3.5, 4.5), Vector2(2.6, 2.0), Color(0.5, 0.45, 0.65))
		_window(Vector3(3.6, 1.7, 0.02))
		var el := B.elsie()
		el.position = Vector3(3.6, 0, 2.2)
		el.name = "elsie"
		room_node.add_child(el)
		actors["elsie"] = el
	elif g.room == "clock_room":
		var w := B.wren()
		w.position = Vector3(1.15, 0, 1.15)
		w.rotation.y = -PI / 4
		room_node.add_child(w)
		_window(Vector3(7.98, 1.9, 4.2), PI / 2)
	for lp in r.get("lights", []):
		var l := OmniLight3D.new()
		l.position = lp
		l.omni_range = 11.0
		l.light_energy = 2.1
		l.light_color = Color(1.0, 0.78, 0.5)
		room_node.add_child(l)
		B.ball(room_node, 0.1, Color(1, 0.85, 0.6), lp + Vector3(0, 0.25, 0), 5).material_override = B.mat(Color(1, 0.8, 0.5), 2.0)
	for e in g.enemies:
		var n: Node3D
		match e.kind:
			"hound": n = B.hound()
			"gnawer": n = B.gnawer()
			_: n = B.maid()
		n.scale *= 1.15
		room_node.add_child(n)
		actors[e.id] = n
	sync(g, 0.0)


func _slab(center: Vector3, size: Vector3, m: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = m
	mi.position = center
	room_node.add_child(mi)
	return mi


## True when a camera sits outside the room behind this wall (AitD-style cutaway).
static func _cut(r: Dictionary, inward: Vector3, size: Vector2) -> bool:
	for c in r.cams:
		var p: Vector3 = c.pos
		if (inward.z > 0 and p.z < 0) or (inward.z < 0 and p.z > size.y) or (inward.x > 0 and p.x < 0) or (inward.x < 0 and p.x > size.x):
			return true
	return false


static func _inward(at: Vector2, size: Vector2) -> Vector3:
	if at.y <= 0.01:
		return Vector3(0, 0, 1)
	if at.y >= size.y - 0.01:
		return Vector3(0, 0, -1)
	return Vector3(1, 0, 0) if at.x <= 0.01 else Vector3(-1, 0, 0)


## Worn floor patch in front of each exit so doors read even on cut-away walls.
func _threshold(at: Vector2, size: Vector2) -> void:
	var p := Vector3(clampf(at.x, 0.5, size.x - 0.5), 0.012, clampf(at.y, 0.5, size.y - 0.5))
	var horiz := at.y <= 0.01 or at.y >= size.y - 0.01
	B.box(room_node, Vector3(1.2 if horiz else 0.9, 0.02, 0.9 if horiz else 1.2), Color(0.12, 0.08, 0.05), p)


func _door(at: Vector2, size: Vector2, open: bool) -> void:
	var rot := 0.0
	var p := Vector3(at.x, 1.15, at.y)
	if at.x <= 0.01 or at.x >= size.x - 0.01:
		rot = PI / 2
	var n := Node3D.new()
	n.position = p
	n.rotation.y = rot
	room_node.add_child(n)
	B.box(n, Vector3(1.36, 2.5, 0.26), Color(0.22, 0.14, 0.08), Vector3(0, 0.05, 0))
	B.box(n, Vector3(1.1, 2.28, 0.3), Color(0.05, 0.03, 0.02) if open else Color(0.34, 0.2, 0.11), Vector3.ZERO)
	if not open:
		B.box(n, Vector3(0.8, 0.8, 0.32), Color(0.28, 0.16, 0.09), Vector3(0, 0.5, 0))
		B.box(n, Vector3(0.8, 0.8, 0.32), Color(0.28, 0.16, 0.09), Vector3(0, -0.5, 0))
		B.box(n, Vector3(0.1, 0.1, 0.36), Color(0.85, 0.65, 0.3), Vector3(0.4, -0.05, 0))


func _rug(c: Vector2, s: Vector2, col: Color) -> void:
	B.box(room_node, Vector3(s.x, 0.02, s.y), col.darkened(0.3), Vector3(c.x, 0.01, c.y))
	B.box(room_node, Vector3(s.x - 0.3, 0.025, s.y - 0.3), col, Vector3(c.x, 0.012, c.y))


func _painting(p: Vector3, rot: float, col: Color, s := Vector2(1.1, 0.8)) -> void:
	var n := Node3D.new()
	n.position = p
	n.rotation.y = rot
	room_node.add_child(n)
	B.box(n, Vector3(s.x + 0.14, s.y + 0.14, 0.05), Color(0.55, 0.42, 0.18), Vector3(0, 0, 0.02))
	B.box(n, Vector3(s.x, s.y, 0.06), col, Vector3(0, 0, 0.03))
	B.box(n, Vector3(s.x * 0.3, s.y * 0.45, 0.07), col.darkened(0.45), Vector3(0, -0.05, 0.03))


func _window(p: Vector3, rot := 0.0) -> void:
	var n := Node3D.new()
	n.position = p
	n.rotation.y = rot
	room_node.add_child(n)
	B.box(n, Vector3(1.0, 1.3, 0.06), Color(0.2, 0.14, 0.1), Vector3(0, 0, 0.02))
	B.box(n, Vector3(0.84, 1.14, 0.07), Color(0.25, 0.32, 0.5), Vector3(0, 0, 0.02)).material_override = B.mat(Color(0.25, 0.32, 0.5), 0.6)
	B.box(n, Vector3(0.05, 1.14, 0.08), Color(0.2, 0.14, 0.1), Vector3(0, 0, 0.02))
	B.box(n, Vector3(0.84, 0.05, 0.08), Color(0.2, 0.14, 0.1), Vector3(0, 0.1, 0.02))


func _furniture(b: Array) -> void:
	var x0: float = b[0]
	var z0: float = b[1]
	var x1: float = b[2]
	var z1: float = b[3]
	var h: float = b[4]
	var w := x1 - x0
	var d := z1 - z0
	var c := Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2)
	var wood := Color(0.32, 0.19, 0.1)
	match b[5]:
		"stairs":
			var steps := 7
			var north := z0 < 0.01
			for k in steps:
				var t := float(k) / steps
				var sd := d / steps
				var zc := (z1 - sd * (k + 0.5)) if north else (z0 + sd * (k + 0.5))
				B.box(room_node, Vector3(w, h * (t + 1.0 / steps), sd), Color(0.3, 0.2, 0.12), Vector3(c.x, h * (t + 1.0 / steps) / 2, zc))
				B.box(room_node, Vector3(w * 0.5, 0.02, sd * 0.95), Color(0.45, 0.1, 0.1), Vector3(c.x, h * (t + 1.0 / steps) + 0.01, zc))
			for side in [x0 + 0.05, x1 - 0.05]:
				B.box(room_node, Vector3(0.08, 0.9, d), wood, Vector3(side, h * 0.6 + 0.45, c.z), Vector3(atan2(h, d) * (1 if north else -1), 0, 0))
		"cabinet", "wardrobe":
			_slab(c + Vector3(0, h / 2, 0), Vector3(w, h, d), _surface("darkwood"))
			B.box(room_node, Vector3(w + 0.08, 0.1, d + 0.08), wood.darkened(0.3), c + Vector3(0, h, 0))
			B.box(room_node, Vector3(0.04, 0.12, 0.04), Color(0.85, 0.65, 0.3), c + Vector3(0.05, h * 0.55, d / 2 + 0.02))
		"table_small", "desk", "table", "bench":
			var top := Color(0.36, 0.22, 0.12) if b[5] != "bench" else Color(0.4, 0.32, 0.2)
			_slab(c + Vector3(0, h - 0.04, 0), Vector3(w, 0.08, d), _surface("wood"))
			for lx in [x0 + 0.08, x1 - 0.08]:
				for lz in [z0 + 0.08, z1 - 0.08]:
					B.box(room_node, Vector3(0.08, h, 0.08), top.darkened(0.3), Vector3(lx, h / 2, lz))
			if b[5] == "desk":
				B.box(room_node, Vector3(w * 0.4, h - 0.1, d - 0.1), top.darkened(0.2), Vector3(x0 + w * 0.22, (h - 0.1) / 2, c.z))
				B.box(room_node, Vector3(w * 0.7, 0.01, d * 0.6), Color(0.15, 0.3, 0.2), c + Vector3(0, h + 0.005, 0))
				B.box(room_node, Vector3(0.3, 0.04, 0.22), Color(0.85, 0.8, 0.65), c + Vector3(0.2, h + 0.02, 0.1))
				B.cyl(room_node, 0.08, 0.1, 0.3, 6, Color(0.2, 0.4, 0.25), c + Vector3(-0.5, h + 0.15, -0.1))
			elif b[5] == "table":
				B.box(room_node, Vector3(w - 0.4, 0.02, d + 0.1), Color(0.86, 0.84, 0.78), c + Vector3(0, h + 0.005, 0))
				for k in 4:
					var px := x0 + 0.8 + k * (w - 1.6) / 3.0
					for pz in [z0 + 0.35, z1 - 0.35]:
						B.cyl(room_node, 0.14, 0.12, 0.03, 8, Color(0.92, 0.92, 0.9), Vector3(px, h + 0.03, pz))
				for px in [c.x - 1.0, c.x + 1.0]:
					B.cyl(room_node, 0.03, 0.06, 0.35, 5, Color(0.8, 0.65, 0.3), Vector3(px, h + 0.18, c.z))
				for k in 6:
					var px := x0 + 0.6 + k * (w - 1.2) / 5.0
					for pz in [z0 - 0.35, z1 + 0.35]:
						B.box(room_node, Vector3(0.4, 0.45, 0.4), wood, Vector3(px, 0.225, pz))
						B.box(room_node, Vector3(0.4, 0.6, 0.06), wood, Vector3(px, 0.75, pz + (-0.18 if pz < c.z else 0.18)))
			elif b[5] == "table_small":
				B.cyl(room_node, 0.06, 0.1, 0.3, 6, Color(0.6, 0.3, 0.3), c + Vector3(0, h + 0.15, 0))
				B.box(room_node, Vector3(0.25, 0.02, 0.18), Color(0.9, 0.86, 0.7), c + Vector3(0.2, h + 0.01, 0.05))
		"gclock":
			_slab(c + Vector3(0, h * 0.45, 0), Vector3(w, h * 0.9, d), _surface("darkwood"))
			B.box(room_node, Vector3(w + 0.1, 0.5, d + 0.1), wood.darkened(0.2), c + Vector3(0, h * 0.9 + 0.1, 0))
			B.cyl(room_node, 0.2, 0.2, 0.04, 10, Color(0.9, 0.86, 0.75), c + Vector3(-w / 2 - 0.02, h * 0.78, 0), Vector3(0, 0, PI / 2))
			B.box(room_node, Vector3(0.02, 0.16, 0.03), Color.BLACK, c + Vector3(-w / 2 - 0.05, h * 0.78 + 0.07, 0))
			B.box(room_node, Vector3(0.02, 0.12, 0.03), Color.BLACK, c + Vector3(-w / 2 - 0.05, h * 0.78 + 0.05, -0.02), Vector3(-0.1, 0, 0))
		"pillar":
			B.cyl(room_node, w / 2, w / 2 + 0.03, h, 8, Color(0.75, 0.72, 0.68), c + Vector3(0, h / 2, 0))
			B.box(room_node, Vector3(w + 0.2, 0.2, d + 0.2), Color(0.65, 0.62, 0.58), c + Vector3(0, 0.1, 0))
		"shelf":
			_slab(c + Vector3(0, h / 2, 0), Vector3(w, h, d), _surface("books"))
		"shelf_c":
			_slab(c + Vector3(0, h / 2, 0), Vector3(w, h, d), _surface("crate"))
			for k in 5:
				B.cyl(room_node, 0.08, 0.08, 0.22, 6, Color(0.25, 0.3, 0.2) if k % 2 else Color(0.35, 0.25, 0.15), Vector3(x0 - 0.05, 1.0 + 0.6 * (k % 2), z0 + 0.4 + k * 0.6))
		"chair":
			B.box(room_node, Vector3(w, 0.45, d), Color(0.4, 0.12, 0.12), c + Vector3(0, 0.25, 0))
			B.box(room_node, Vector3(0.22, 1.0, d), Color(0.36, 0.1, 0.1), c + Vector3(-w / 2 + 0.11, 0.6, 0) if room_id != "library" else c + Vector3(w / 2 - 0.11, 0.6, 0))
			for s in [-1, 1]:
				B.box(room_node, Vector3(w, 0.25, 0.16), Color(0.36, 0.1, 0.1), c + Vector3(0, 0.55, s * (d / 2 - 0.08)))
		"sideboard":
			_slab(c + Vector3(0, h / 2, 0), Vector3(w, h, d), _surface("darkwood"))
			for k in 3:
				B.cyl(room_node, 0.05, 0.08, 0.25, 6, Color(0.75, 0.75, 0.8), Vector3(x0 + 0.6 + k * 1.1, h + 0.12, c.z))
		"fireplace":
			_slab(c + Vector3(0, h / 2, 0), Vector3(w, h, d), _surface("stone"))
			B.box(room_node, Vector3(w * 0.6, h * 0.55, 0.05), Color(0.03, 0.02, 0.02), Vector3(c.x, h * 0.28, z1 + 0.01))
			B.box(room_node, Vector3(w * 0.4, 0.12, 0.06), Color(1, 0.4, 0.1), Vector3(c.x, 0.08, z1 + 0.02)).material_override = B.mat(Color(1, 0.35, 0.1), 2.5)
			B.box(room_node, Vector3(w + 0.3, 0.12, d + 0.2), Color(0.5, 0.47, 0.44), c + Vector3(0, h, 0))
		"crate":
			for k in 2:
				for j in 2:
					var cs := Vector3(w / 2 - 0.05, h * (0.9 if (k + j) % 2 else 1.0), d / 2 - 0.05)
					_slab(Vector3(x0 + w * (0.25 + 0.5 * k), cs.y / 2, z0 + d * (0.25 + 0.5 * j)), cs, _surface("crate"))
		"barrel":
			B.cyl(room_node, w / 2 - 0.05, w / 2, h, 8, Color(0.35, 0.22, 0.12), c + Vector3(0, h / 2, 0))
			B.cyl(room_node, w / 2 + 0.01, w / 2 + 0.01, 0.06, 8, Color(0.2, 0.2, 0.2), c + Vector3(0, h * 0.8, 0))
		"bed":
			B.box(room_node, Vector3(w, h * 0.6, d), Color(0.45, 0.32, 0.22), c + Vector3(0, h * 0.3, 0))
			B.box(room_node, Vector3(w - 0.1, 0.2, d - 0.1), Color(0.88, 0.86, 0.82), c + Vector3(0, h * 0.6 + 0.08, 0))
			B.box(room_node, Vector3(w - 0.4, 0.12, 0.4), Color(0.95, 0.95, 0.95), Vector3(c.x, h * 0.6 + 0.22, z0 + 0.35))
			B.box(room_node, Vector3(w, 0.8, 0.1), Color(0.45, 0.32, 0.22), Vector3(c.x, 0.4 + h * 0.3, z0 + 0.05))
			B.box(room_node, Vector3(w - 0.1, 0.05, d * 0.55), Color(0.62, 0.5, 0.72), Vector3(c.x, h * 0.6 + 0.2, z1 - d * 0.3))
		"horse":
			B.box(room_node, Vector3(w * 0.8, 0.06, 0.08), wood, c + Vector3(0, 0.05, -0.2), Vector3(0, 0, 0.15))
			B.box(room_node, Vector3(w * 0.8, 0.06, 0.08), wood, c + Vector3(0, 0.05, 0.2), Vector3(0, 0, 0.15))
			B.box(room_node, Vector3(0.6, 0.25, 0.22), Color(0.85, 0.82, 0.75), c + Vector3(0, 0.55, 0))
			B.box(room_node, Vector3(0.18, 0.35, 0.16), Color(0.85, 0.82, 0.75), c + Vector3(0.3, 0.8, 0), Vector3(0, 0, -0.4))
			for lx in [-0.2, 0.2]:
				for lz in [-0.08, 0.08]:
					B.box(room_node, Vector3(0.05, 0.4, 0.05), Color(0.85, 0.82, 0.75), c + Vector3(lx, 0.25, lz))
			B.box(room_node, Vector3(0.3, 0.06, 0.24), Color(0.6, 0.15, 0.15), c + Vector3(-0.05, 0.69, 0))
		"mech":
			var brass := Color(0.72, 0.55, 0.24)
			for px in [x0 + 0.1, x1 - 0.1]:
				for pz in [z0 + 0.1, z1 - 0.1]:
					B.box(room_node, Vector3(0.18, h, 0.18), Color(0.2, 0.18, 0.16), Vector3(px, h / 2, pz))
			B.box(room_node, Vector3(w, 0.2, d), Color(0.2, 0.18, 0.16), c + Vector3(0, h, 0))
			var gears := [[Vector3(-0.6, 1.4, 0.8), 0.7], [Vector3(0.5, 2.1, 0.7), 0.55], [Vector3(0.7, 1.0, 0.75), 0.4], [Vector3(-0.2, 2.6, 0.6), 0.45]]
			for gr in gears:
				var gn := B.cyl(room_node, gr[1], gr[1], 0.08, 12, brass, c + gr[0], Vector3(PI / 2, 0, 0))
				gn.name = "gear"
				B.cyl(room_node, gr[1] * 0.25, gr[1] * 0.25, 0.14, 6, brass.darkened(0.3), c + gr[0], Vector3(PI / 2, 0, 0))
			B.cyl(room_node, 0.75, 0.75, 0.05, 16, Color(0.9, 0.86, 0.74), c + Vector3(0, 2.2, d / 2 + 0.05), Vector3(PI / 2, 0, 0))
			var hands := Node3D.new()
			hands.name = "hands"
			hands.position = c + Vector3(0, 2.2, d / 2 + 0.1)
			room_node.add_child(hands)
			var hh := Node3D.new()
			hh.name = "hour"
			hands.add_child(hh)
			B.box(hh, Vector3(0.06, 0.4, 0.02), Color.BLACK, Vector3(0, 0.2, 0))
			var mh := Node3D.new()
			mh.name = "minute"
			hands.add_child(mh)
			B.box(mh, Vector3(0.04, 0.62, 0.02), Color.BLACK, Vector3(0, 0.31, 0.01))
			hh.rotation.z = -TAU * (11.0 + 59.0 / 60.0) / 12.0
			mh.rotation.z = -TAU * 59.0 / 60.0
			B.box(room_node, Vector3(0.06, 1.4, 0.06), brass, c + Vector3(0, 0.8, d / 2 - 0.2))
			B.cyl(room_node, 0.22, 0.22, 0.05, 10, brass, c + Vector3(0, 0.1, d / 2 - 0.2), Vector3(PI / 2, 0, 0))
		_:
			_slab(c + Vector3(0, h / 2, 0), Vector3(w, h, d), _surface("darkwood"))


# --- per frame -------------------------------------------------------------------

func sync(g: WrenGame, dt: float) -> void:
	var ci := g.cam_index()
	if ci != cam_i:
		cam_i = ci
		var cd: Dictionary = g.R().cams[ci]
		cam.position = cd.pos
		cam.look_at(cd.look, Vector3.UP)
	# player
	var jump_h := 0.0
	if g.jump_t > 0.0:
		var t := 1.0 - g.jump_t / WrenGame.JUMP_TIME
		jump_h = sin(t * PI) * 0.7
	player.position = Vector3(g.pos.x, jump_h, g.pos.y)
	player.rotation.y = -g.heading
	var scarf: MeshInstance3D = player.get_node("body/scarf")
	scarf.material_override = B.mat(MOOD_COLORS[g.mood])
	_animate_player(g, dt)
	# enemies
	var alive := {}
	for e in g.enemies:
		alive[e.id] = true
		var n: Node3D = actors.get(e.id)
		if n == null:
			continue
		n.position = Vector3(e.pos.x, 0, e.pos.y)
		n.rotation.y = -e.heading
		_animate_enemy(n, e, dt)
	for id in actors.keys():
		if id == "elsie":
			var el: Node3D = actors[id]
			var ph := float(_phase.get(id, 0.0)) + dt
			_phase[id] = ph
			el.position.y = 0.12 + sin(ph * 1.6) * 0.06
			el.rotation.y = -(Vector2(g.pos.x, g.pos.y) - Vector2(el.position.x, el.position.z)).angle()
			el.visible = fmod(ph, 3.7) > 0.08
		elif not alive.has(id):
			var dying: Node3D = actors[id]
			actors.erase(id)
			var tw := dying.create_tween()
			tw.tween_property(dying, "scale", Vector3(1.3, 0.05, 1.3), 0.5)
			tw.tween_callback(dying.queue_free)
	if g.room == "clock_room" and g.ended:
		var hands := room_node.get_node_or_null("hands")
		if hands:
			var h: Node3D = hands.get_node("hour")
			var m: Node3D = hands.get_node("minute")
			h.rotation.z = lerp_angle(h.rotation.z, -TAU * 4.25 / 12.0, dt * 2.0)
			m.rotation.z = lerp_angle(m.rotation.z, -TAU * 0.25, dt * 2.0)


func _animate_player(g: WrenGame, dt: float) -> void:
	var body: Node3D = player.get_node("body")
	var ll: Node3D = body.get_node("leg_l")
	var lr: Node3D = body.get_node("leg_r")
	var al: Node3D = body.get_node("arm_l")
	var ar: Node3D = body.get_node("arm_r")
	var rate: float = [7.0, 12.0, 7.0, 4.5][g.mood]
	var amp: float = [0.5, 0.85, 0.5, 0.35][g.mood]
	var ph := float(_phase.get("p", 0.0))
	if g.moving:
		ph += dt * rate
	else:
		ph = lerpf(ph, roundf(ph / PI) * PI, minf(1.0, dt * 10.0))
	_phase["p"] = ph
	var s := sin(ph) * amp
	ll.rotation.z = s
	lr.rotation.z = -s
	al.rotation.z = -s * 0.8
	ar.rotation.z = s * 0.8
	al.rotation.x = 0.0
	ar.rotation.x = 0.0
	body.position.y = 0.0
	body.rotation.z = 0.0
	match g.mood:
		WrenGame.Mood.DISCREET:
			body.position.y = -0.14
			body.rotation.z = -0.25
			ll.rotation.z += 0.3
			lr.rotation.z += 0.3
			al.rotation.z = 0.6
			ar.rotation.z = 0.6
		WrenGame.Mood.SPORTY:
			body.rotation.z = -0.15 if g.moving else 0.0
		WrenGame.Mood.AGGRESSIVE:
			al.rotation.z = 1.2
			ar.rotation.z = 1.0
			al.rotation.x = 0.4
			ar.rotation.x = -0.4
	if g.kick_t > 0.0:
		var k := sin((1.0 - g.kick_t / 0.4) * PI)
		lr.rotation.z = 1.6 * k
		ll.rotation.z = -0.2 * k
		body.rotation.z = -0.35 * k
	if g.jump_t > 0.0:
		ll.rotation.z = 0.9
		lr.rotation.z = -0.5
		al.rotation.z = 2.6
		ar.rotation.z = 2.6
	if g.hurt_t > 0.0:
		body.rotation.z = 0.3 * g.hurt_t / 0.4
		body.position.x = sin(g.hurt_t * 60.0) * 0.04
	else:
		body.position.x = 0.0


func _animate_enemy(n: Node3D, e: Dictionary, dt: float) -> void:
	var body: Node3D = n.get_node("body")
	var ph := float(_phase.get(e.id, randf() * 6.0))
	var moving: bool = e.state == "chase" or (e.state == "patrol" and e.timer <= 0.0)
	ph += dt * (14.0 if e.kind == "gnawer" else 8.0) * (1.0 if moving else 0.0) + dt
	_phase[e.id] = ph
	match e.kind:
		"hound":
			var asleep: bool = e.state == "sleep"
			body.position.y = -0.24 if asleep else absf(sin(ph)) * 0.04
			body.get_node("head").rotation.z = -0.5 if asleep else 0.15 + sin(ph * 0.5) * 0.1
			body.get_node("head/eyes").visible = not asleep
			for i in 4:
				var leg: Node3D = body.get_node("leg%d" % i)
				leg.rotation.z = (1.4 if i < 2 else -1.4) if asleep else sin(ph + i * PI / 2) * 0.6
			if asleep:
				body.scale = Vector3(1, 1.0 + sin(ph * 0.8) * 0.03, 1)
		"gnawer":
			body.position.y = absf(sin(ph)) * 0.04
			body.get_node("tail").rotation.y = sin(ph * 0.7) * 0.6
		"maid":
			body.position.y = absf(sin(ph)) * 0.03
			body.rotation.x = sin(ph * 0.5) * 0.04
			var chase: bool = e.state == "chase"
			var arm_up := 1.3 if chase else 0.0
			body.get_node("arm_l").rotation.z = arm_up + (0.0 if chase else sin(ph) * 0.3)
			body.get_node("arm_r").rotation.z = arm_up - (0.0 if chase else sin(ph) * 0.3)
			body.get_node("head").rotation.y = sin(ph * 0.4) * 0.6 if e.state == "patrol" and e.timer > 0.0 else 0.0
			var eyes: MeshInstance3D = body.get_node("head/eyes")
			eyes.material_override = B.mat(Color(1, 0.15, 0.1) if chase else Color(1, 0.85, 0.4), 3.0)


# --- procedural textures ---------------------------------------------------------

func _wall_mat(kind: String) -> StandardMaterial3D:
	return _tex_mat("wall_" + kind, func(img: Image): _paint_wallpaper(img, WALLS[kind], kind == "stone"), 1.0 / 1.2)


func _surface(kind: String) -> StandardMaterial3D:
	var scale := {"checker": 1.0 / 1.6, "wood": 1.0 / 2.0, "carpet": 1.0 / 2.0, "stone": 1.0 / 2.0,
		"panel": 1.0 / 1.0, "darkwood": 1.0 / 1.0, "books": 1.0 / 1.0, "crate": 1.0 / 1.0}
	return _tex_mat(kind, func(img: Image): _paint(img, kind), scale.get(kind, 1.0))


static func _tex_mat(key: String, painter: Callable, uv_scale: float) -> StandardMaterial3D:
	if _tex.has(key):
		return _tex[key]
	var img := Image.create(64, 64, false, Image.FORMAT_RGB8)
	painter.call(img)
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST_WITH_MIPMAPS
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * uv_scale
	m.roughness = 1.0
	m.metallic_specular = 0.1
	_tex[key] = m
	return m


static func _n(rng: RandomNumberGenerator, c: Color, amt: float) -> Color:
	var v := rng.randf_range(-amt, amt)
	return Color(clampf(c.r + v, 0, 1), clampf(c.g + v, 0, 1), clampf(c.b + v, 0, 1))


static func _paint_wallpaper(img: Image, base: Color, stone: bool) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	if stone:
		_paint(img, "stone")
		return
	for y in 64:
		for x in 64:
			var c := base if (x / 8) % 2 == 0 else base.darkened(0.12)
			var dx := absi((x % 16) - 8)
			var dy := absi((y % 16) - 8)
			if dx + dy == 4:
				c = base.lightened(0.18)
			img.set_pixel(x, y, _n(rng, c, 0.025))


static func _paint(img: Image, kind: String) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = kind.hash()
	for y in 64:
		for x in 64:
			var c := Color.BLACK
			match kind:
				"checker":
					var white := ((x / 32) + (y / 32)) % 2 == 0
					c = Color(0.78, 0.76, 0.72) if white else Color(0.1, 0.1, 0.12)
					if (x * 3 + y * 7) % 23 == 0:
						c = c.darkened(0.15) if white else c.lightened(0.1)
					c = _n(rng, c, 0.03)
				"wood", "darkwood", "panel":
					var plank := y / 8
					var base := Color(0.4, 0.25, 0.14) if kind == "wood" else Color(0.24, 0.14, 0.08)
					c = base.darkened(0.08 * (plank % 3))
					if y % 8 == 0 or (x + plank * 23) % 48 == 0:
						c = base.darkened(0.45)
					if kind == "panel" and (x % 32 == 2 or x % 32 == 29 or y % 32 == 3 or y % 32 == 28):
						c = base.lightened(0.15)
					c = _n(rng, c, 0.03)
				"carpet":
					c = Color(0.38, 0.08, 0.08)
					if (x % 16 < 2) or (y % 16 < 2):
						c = Color(0.55, 0.42, 0.18)
					c = _n(rng, c, 0.03)
				"stone":
					var row := y / 16
					var off := 8 * (row % 2)
					var edge := y % 16 == 0 or (x + off) % 21 == 0
					c = Color(0.36, 0.35, 0.33).darkened(0.1 * ((x + off) / 21 % 3)) if not edge else Color(0.15, 0.15, 0.14)
					c = _n(rng, c, 0.05)
				"books":
					if y % 16 < 2:
						c = Color(0.22, 0.13, 0.07)
					else:
						var spine := (x / 4) + (y / 16) * 7
						var cols := [Color(0.45, 0.1, 0.1), Color(0.15, 0.25, 0.4), Color(0.2, 0.32, 0.18), Color(0.5, 0.4, 0.2), Color(0.3, 0.2, 0.15)]
						c = cols[(spine * 7) % 5]
						if y % 16 < 4 + (spine * 3) % 4:
							c = Color(0.08, 0.05, 0.03)
						elif x % 4 == 0:
							c = c.darkened(0.4)
					c = _n(rng, c, 0.02)
				"crate":
					c = Color(0.55, 0.42, 0.26).darkened(0.1 * ((y / 10) % 2))
					if x < 4 or x > 59 or y < 4 or y > 59 or absi(x - y) < 3:
						c = Color(0.38, 0.27, 0.15)
					c = _n(rng, c, 0.04)
			img.set_pixel(x, y, c)
