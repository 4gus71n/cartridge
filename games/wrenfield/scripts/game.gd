class_name WrenGame
extends RefCounted
## Pure game state + rules for Wrenfield House (no scene dependency, testable headless).
## The view calls step()/action()/set_mood() and drains `events`:
##   {t:"msg", k}  {t:"note", k}  {t:"room"}  {t:"sfx", s}  {t:"hurt"}  {t:"dead", k}
##   {t:"clock_ui"}  {t:"end"}  {t:"save"}  {t:"kill", id}  {t:"alert", id}

enum Mood { NORMAL, SPORTY, AGGRESSIVE, DISCREET }

const PLAYER_R := 0.3
const MAX_HP := 6
const SPEED := [1.9, 3.4, 1.7, 0.9]       # forward speed per mood
const NOISE := [3.2, 6.5, 3.6, 0.9]       # how far footsteps carry per mood
const TURN := [2.6, 3.0, 2.6, 2.0]
const JUMP_TIME := 0.6
const JUMP_SPEED := 4.6                   # 2.76 m leap
const KICK_CD := 0.7
const CLOCK_HOUR := 4
const CLOCK_MIN := 15
const ENEMY := {
	"gnawer": {"hp": 2, "speed": 1.6, "dmg": 1, "cd": 1.6, "sight": 4.5},
	"hound": {"hp": 3, "speed": 2.6, "dmg": 1, "cd": 1.0, "sight": 0.0},
	"maid": {"hp": -1, "speed": 1.6, "dmg": 2, "cd": 1.5, "sight": 0.0},
}

var room := "foyer"
var pos := Vector2(5, 6.6)
var heading := -PI / 2
var hp := MAX_HP
var mood := Mood.NORMAL
var inv: Array = []        # item ids, MAX_INV slots
var docs: Array = []       # read documents (keys)
var flags := {}
var killed := {}           # "room/id" -> true
var deaths := 0
var elapsed := 0.0
var ended := false
var dead := false

# transient (not saved)
var enemies: Array = []    # {id, kind, pos, heading, hp, state, cd, timer, patrol_i}
var events: Array = []
var moving := false
var jump_t := 0.0
var kick_t := 0.0
var hurt_t := 0.0
var grace := 0.0
var _kick_cd := 0.0
var _msg_cd := 0.0
var checkpoint := {}

const MAX_INV := 6


func new_game() -> void:
	from_dict({})
	_enter("foyer", Vector2(5, 6.6), -PI / 2, false)


func R() -> Dictionary:
	return WrenRooms.get_room(room)


func forward() -> Vector2:
	return Vector2(cos(heading), sin(heading))


# --- persistence -----------------------------------------------------------

func to_dict() -> Dictionary:
	return {"v": 1, "room": room, "x": pos.x, "z": pos.y, "a": heading, "hp": hp, "mood": mood,
		"inv": inv.duplicate(), "docs": docs.duplicate(), "flags": flags.duplicate(),
		"killed": killed.duplicate(), "deaths": deaths, "t": elapsed}


func from_dict(d: Dictionary) -> void:
	room = str(d.get("room", "foyer"))
	if not WrenRooms.DATA.has(room):
		room = "foyer"
		d = {}
	pos = Vector2(float(d.get("x", 5.0)), float(d.get("z", 6.6)))
	heading = float(d.get("a", -PI / 2))
	hp = clampi(int(d.get("hp", MAX_HP)), 1, MAX_HP)
	mood = clampi(int(d.get("mood", 0)), 0, 3) as Mood
	inv = Array(d.get("inv", [])).duplicate()
	docs = Array(d.get("docs", [])).duplicate()
	flags = Dictionary(d.get("flags", {})).duplicate()
	killed = Dictionary(d.get("killed", {})).duplicate()
	deaths = int(d.get("deaths", 0))
	elapsed = float(d.get("t", 0.0))
	ended = false
	dead = false
	jump_t = 0.0
	kick_t = 0.0
	_spawn_enemies()
	grace = 1.5


## Restart from the last room-entry checkpoint (after death).
func retry() -> void:
	var d := checkpoint.duplicate(true)
	d["deaths"] = deaths
	from_dict(d)
	events.append({"t": "room"})


# --- rooms -----------------------------------------------------------------

func _enter(to: String, spawn: Vector2, face: float, emit_save := true) -> void:
	room = to
	pos = spawn
	heading = face
	jump_t = 0.0
	_spawn_enemies()
	grace = 1.5
	checkpoint = to_dict()
	events.append({"t": "room"})
	if emit_save:
		events.append({"t": "save"})
	if to == "cellar" and not flags.has("seen_cellar"):
		flags["seen_cellar"] = true
		_msg("cellar_enter")
	elif to == "upper_hall" and not flags.has("seen_upper"):
		flags["seen_upper"] = true
		_msg("upper_enter")
	elif to == "clock_room" and not flags.has("seen_clock"):
		flags["seen_clock"] = true
		_msg("clock_enter")


func _spawn_enemies() -> void:
	_cam = 0
	enemies.clear()
	for e in R().get("enemies", []):
		if killed.has(room + "/" + e.id):
			continue
		var st := "idle"
		if e.kind == "hound":
			st = "chase" if flags.has("hound_awake") else "sleep"
		elif e.kind == "maid":
			st = "patrol"
		enemies.append({"id": e.id, "kind": e.kind, "pos": e.p, "heading": e.face,
			"hp": ENEMY[e.kind].hp, "state": st, "cd": 0.5, "timer": 0.0, "patrol_i": 0,
			"patrol": e.get("patrol", []), "side": 1.0})


## Fixed camera for the player's spot: keep the current one while the player is
## still inside its zone (zones overlap = no flicker), else the first that fits.
var _cam := 0


func cam_index() -> int:
	var cams: Array = R().cams
	if _cam < cams.size() and _in_zone(cams[_cam]):
		return _cam
	for i in cams.size():
		if _in_zone(cams[i]):
			_cam = i
			return i
	return mini(_cam, cams.size() - 1)


func _in_zone(c: Dictionary) -> bool:
	var z: Array = c.get("zone", [-99, -99, 99, 99])
	return pos.x >= z[0] and pos.y >= z[1] and pos.x <= z[2] and pos.y <= z[3]


func door_open(d: Dictionary) -> bool:
	match d.need:
		"key": return flags.has("nursery_open")
		"cellar": return flags.has("cellar_open") and inv.has("lamp")
	return true


# --- collision -------------------------------------------------------------

func _blocked(p: Vector2, r: float, with_gaps: bool) -> bool:
	var size: Vector2 = R().size
	if p.x < r or p.y < r or p.x > size.x - r or p.y > size.y - r:
		return true
	for b in R().blocks:
		if _circle_rect(p, r, b):
			return true
	if with_gaps:
		for g in R().get("gaps", []):
			if _circle_rect(p, r * 0.2, g):
				return true
	return false


static func _circle_rect(p: Vector2, r: float, b: Array) -> bool:
	var cx := clampf(p.x, b[0], b[2])
	var cz := clampf(p.y, b[1], b[3])
	return Vector2(cx, cz).distance_squared_to(p) < r * r


func in_gap(p: Vector2) -> bool:
	for g in R().get("gaps", []):
		if p.x > g[0] and p.x < g[2] and p.y > g[1] and p.y < g[3]:
			return true
	return false


## Slide along walls: try the full move, then each axis.
func _move(p: Vector2, delta: Vector2, r: float, with_gaps: bool) -> Vector2:
	var n := p + delta
	if not _blocked(n, r, with_gaps):
		return n
	var nx := Vector2(p.x + delta.x, p.y)
	if not _blocked(nx, r, with_gaps):
		return nx
	var nz := Vector2(p.x, p.y + delta.y)
	if not _blocked(nz, r, with_gaps):
		return nz
	return p


## Enemy step: straight at the target, else veer around furniture,
## sticking to one side (e.side) until that side is blocked too.
func _steer(e: Dictionary, delta: Vector2) -> Vector2:
	var p: Vector2 = e.pos
	for a in [0.0, 0.9, 1.6]:
		var n := _move(p, delta.rotated(a * e.side), 0.28, true)
		if n.distance_to(p) > delta.length() * 0.3:
			return n
	e.side = -e.side
	return p


# --- tick ------------------------------------------------------------------

## fwd in [-1, 1] (stick up = forward), turn in [-1, 1] (right = clockwise).
func step(dt: float, fwd: float, turn: float) -> void:
	if ended or dead:
		return
	elapsed += dt
	grace = maxf(grace - dt, 0.0)
	kick_t = maxf(kick_t - dt, 0.0)
	hurt_t = maxf(hurt_t - dt, 0.0)
	_kick_cd = maxf(_kick_cd - dt, 0.0)
	_msg_cd = maxf(_msg_cd - dt, 0.0)
	var noise := 0.0
	moving = false
	if jump_t > 0.0:
		jump_t -= dt
		pos = _move(pos, forward() * JUMP_SPEED * dt, PLAYER_R, false)
		noise = NOISE[Mood.SPORTY]
		if jump_t <= 0.0:
			jump_t = 0.0
			events.append({"t": "sfx", "s": "land"})
			if in_gap(pos):
				_die("fall")
				return
	elif kick_t <= 0.0:
		heading = wrapf(heading + turn * TURN[mood] * dt, -PI, PI)
		if absf(fwd) > 0.15:
			var sp: float = SPEED[mood] * (1.0 if fwd > 0 else 0.55)
			var np := _move(pos, forward() * sp * fwd * dt, PLAYER_R, true)
			moving = np.distance_squared_to(pos) > 0.000001
			pos = np
			if moving:
				noise = NOISE[mood] * (1.0 if fwd > 0 else 0.7)
	if kick_t > 0.25:
		noise = maxf(noise, 3.5)
	_check_doors()
	_tick_enemies(dt, noise)


func _check_doors() -> void:
	if jump_t > 0.0:
		return
	for d in R().doors:
		if pos.distance_to(d.at) < d.r:
			if door_open(d):
				_enter(d.to, d.spawn, d.face)
				events.append({"t": "sfx", "s": "stairs" if d.get("stairs", false) else "door"})
				return
			elif _msg_cd <= 0.0:
				_msg_cd = 2.5
				if d.need == "cellar":
					_msg("cellar_dark" if flags.has("cellar_open") else "cellar_jammed")
				else:
					_msg("door_locked")
			return


func _tick_enemies(dt: float, noise: float) -> void:
	for e in enemies:
		var spec: Dictionary = ENEMY[e.kind]
		e.cd = maxf(e.cd - dt, 0.0)
		var to_p: Vector2 = pos - e.pos
		var dist := to_p.length()
		var target := Vector2.INF
		var speed: float = spec.speed
		match e.kind:
			"gnawer":
				if e.state == "idle" and grace <= 0.0 and dist < spec.sight:
					e.state = "chase"
					events.append({"t": "sfx", "s": "squeak"})
				if e.state == "chase":
					target = pos
			"hound":
				if e.state == "sleep":
					if grace <= 0.0 and noise > dist:
						_wake_hound(e)
				else:
					target = pos
			"maid":
				if grace <= 0.0 and noise > dist:
					if e.state != "chase":
						events.append({"t": "alert", "id": e.id})
						_msg("maid_hears")
					e.state = "chase"
					e.timer = 6.0
				if e.state == "chase":
					e.timer -= dt
					if e.timer <= 0.0 or dist > 8.0:
						e.state = "patrol"
					target = pos
				else:
					speed = 0.7
					var pt: Vector2 = e.patrol[e.patrol_i]
					if e.timer > 0.0:
						e.timer -= dt # pausing at the end of her round, listening
					elif e.pos.distance_to(pt) < 0.2:
						e.patrol_i = (e.patrol_i + 1) % e.patrol.size()
						e.timer = 2.0
					else:
						target = pt
		if target != Vector2.INF:
			var dir: Vector2 = target - e.pos
			if dir.length() > 0.05:
				e.heading = lerp_angle(e.heading, dir.angle(), minf(1.0, dt * 8.0))
				if dist > 0.55 or target != pos:
					e.pos = _steer(e, dir.normalized() * speed * dt)
		# attack on contact
		if e.state in ["chase"] and dist < 0.65 and e.cd <= 0.0 and jump_t <= 0.0:
			e.cd = spec.cd
			_hurt(spec.dmg, to_p.normalized() if dist > 0.01 else -forward())
			if dead:
				return
		# keep the player out of solid bodies
		if dist < 0.5 and dist > 0.001 and e.state != "sleep":
			pos = _move(pos, to_p.normalized() * (0.5 - dist), PLAYER_R, true)


func _wake_hound(e: Dictionary) -> void:
	e.state = "chase"
	flags["hound_awake"] = true
	events.append({"t": "sfx", "s": "growl"})
	events.append({"t": "alert", "id": e.id})
	_msg("hound_wakes")


func _hurt(dmg: int, push: Vector2) -> void:
	hp -= dmg
	hurt_t = 0.4
	events.append({"t": "hurt"})
	events.append({"t": "sfx", "s": "hurt"})
	pos = _move(pos, push * 0.5, PLAYER_R, true)
	if hp <= 0:
		hp = 0
		_die("killed")


func _die(why: String) -> void:
	dead = true
	deaths += 1
	events.append({"t": "dead", "k": why})


# --- moods + action --------------------------------------------------------

func set_mood(m: int) -> void:
	if jump_t > 0.0 or m == mood:
		return
	mood = clampi(m, 0, 3) as Mood
	events.append({"t": "sfx", "s": "mood"})


func action() -> void:
	if ended or dead or jump_t > 0.0 or kick_t > 0.0:
		return
	match mood:
		Mood.NORMAL: _search()
		Mood.SPORTY: _jump()
		Mood.AGGRESSIVE: _kick()
		Mood.DISCREET: _listen()


func _nearest_spot(max_extra := 0.0) -> Dictionary:
	var best := {}
	var bd := INF
	for s in R().spots:
		var d := pos.distance_to(s.p)
		if d < s.r + max_extra and d < bd:
			bd = d
			best = s
	return best


func _jump() -> void:
	jump_t = JUMP_TIME
	events.append({"t": "sfx", "s": "jump"})


func _kick() -> void:
	if _kick_cd > 0.0:
		return
	_kick_cd = KICK_CD
	kick_t = 0.4
	var hit := false
	for e in enemies.duplicate():
		var to_e: Vector2 = e.pos - pos
		if to_e.length() < 1.25 and forward().dot(to_e.normalized()) > 0.3:
			hit = true
			if e.kind == "maid":
				events.append({"t": "sfx", "s": "clang"})
				_msg("maid_kick")
				e.state = "chase"
				e.timer = 6.0
				continue
			if e.kind == "hound" and e.state == "sleep":
				_wake_hound(e)
			e.hp -= 1
			e.state = "chase"
			e.cd = maxf(e.cd, 0.5)
			e.pos = _move(e.pos, to_e.normalized() * 0.6, 0.28, true)
			events.append({"t": "sfx", "s": "thud"})
			if e.hp <= 0:
				killed[room + "/" + e.id] = true
				enemies.erase(e)
				events.append({"t": "kill", "id": e.id, "kind": e.kind})
				if e.kind == "hound":
					_msg("hound_dies")
	if hit:
		return
	var s := _nearest_spot()
	if s.is_empty():
		events.append({"t": "sfx", "s": "whoosh"})
		return
	match s.id:
		"cellar_door":
			if flags.has("cellar_open"):
				_msg("cellar_kick_open")
			else:
				flags["cellar_open"] = true
				events.append({"t": "sfx", "s": "crash"})
				_msg("cellar_kick")
		"crate":
			if flags.has("crate"):
				_msg("crate_empty")
			else:
				flags["crate"] = true
				events.append({"t": "sfx", "s": "crash"})
				_take("crank", "crate_kick")
		_:
			events.append({"t": "sfx", "s": "thud"})
			_msg(s.get("kick", "kick_nothing"))


func _listen() -> void:
	var s := _nearest_spot(0.6)
	if not s.is_empty() and s.has("listen"):
		_msg(s.listen)
		return
	for d in R().doors:
		if d.has("listen") and pos.distance_to(d.at) < 1.6:
			_msg(d.listen)
			return
	_msg(R().listen)


func _search() -> void:
	var s := _nearest_spot()
	if s.is_empty():
		_msg("nothing_here")
		return
	match s.id:
		"cabinet":
			if flags.has("cabinet"):
				_msg("cabinet_empty")
			else:
				flags["cabinet"] = true
				_take("lamp", "cabinet_take")
		"letter":
			_doc("letter")
		"desk":
			if flags.has("desk"):
				_msg("desk_empty")
			else:
				flags["desk"] = true
				_take("key", "")
				_doc("journal1")
		"book":
			_doc("treatise")
		"sideboard":
			_once_take("sideboard", "tonic", "sideboard_take", "sideboard_empty")
		"shelf_c":
			_once_take("shelf_c", "tonic", "shelf_take", "shelf_empty")
		"cellar_door":
			_msg("cellar_open_look" if flags.has("cellar_open") else "cellar_jammed")
		"crate":
			_msg("crate_empty" if flags.has("crate") else "crate_look")
		"bench":
			_doc("journal2")
		"nursery_door":
			if flags.has("nursery_open"):
				_msg("nursery_open_look")
			elif inv.has("key"):
				inv.erase("key")
				flags["nursery_open"] = true
				events.append({"t": "sfx", "s": "unlock"})
				_msg("nursery_unlock")
			else:
				_msg("nursery_locked")
		"elsie":
			flags["elsie"] = true
			_doc("elsie")
		"mech":
			if not inv.has("crank"):
				_msg("mech_no_crank")
			else:
				events.append({"t": "clock_ui"})
		"wren":
			_doc("journal3")
		_:
			_msg(s.get("look", "nothing_here"))


func _once_take(flag: String, item: String, k_take: String, k_empty: String) -> void:
	if flags.has(flag):
		_msg(k_empty)
	else:
		flags[flag] = true
		_take(item, k_take)


func _take(item: String, k: String) -> void:
	if inv.size() >= MAX_INV:
		_msg("inv_full")
		return
	inv.append(item)
	events.append({"t": "sfx", "s": "pickup"})
	if k != "":
		_msg(k)
	events.append({"t": "save"})


func _doc(k: String) -> void:
	if not docs.has(k):
		docs.append(k)
		events.append({"t": "save"})
	events.append({"t": "note", "k": k})


func _msg(k: String) -> void:
	events.append({"t": "msg", "k": k})


## Inventory "use". Only the tonic is used by hand; key/crank/lamp work in context.
func use_item(item: String) -> void:
	if not inv.has(item):
		return
	if item == "tonic":
		if hp >= MAX_HP:
			_msg("tonic_full")
			return
		inv.erase(item)
		hp = mini(hp + 3, MAX_HP)
		events.append({"t": "sfx", "s": "drink"})
		_msg("tonic_use")
		events.append({"t": "save"})
	else:
		_msg("item_" + item + "_use")


## Clock puzzle answer from the clock UI.
func set_clock(h: int, m: int) -> void:
	if not inv.has("crank") or room != "clock_room":
		return
	if h == CLOCK_HOUR and m == CLOCK_MIN:
		ended = true
		events.append({"t": "sfx", "s": "chime"})
		events.append({"t": "end"})
	else:
		events.append({"t": "sfx", "s": "grind"})
		_msg("clock_wrong")
		_hurt(1, Vector2.ZERO)
