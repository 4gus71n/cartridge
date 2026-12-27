extends Control
## Rainbow Train: tap a paint pot, tap a grey car to paint it. When every car
## has colour the train cheers, chugs off and a new one arrives. Everything is
## drawn in _draw (no text, no fail states, no timers the child can lose to).

enum State { ARRIVE, WAIT, PARTY, LEAVE }

const PAINT := [Color("#F2545B"), Color("#FF9F43"), Color("#FFD93D"),
	Color("#6BCB77"), Color("#4D96FF"), Color("#A66CFF")]
const GREY := Color("#C3C8D2")
const INK := Color("#3D3450")
const CREAM := Color("#FFF4DC")
const COCOA := Color("#8A5A44")
const GOLD := Color("#F6C343")
const CAR_W := 120.0
const CAR_H := 118.0
const GAP := 8.0
const ENGINE_W := 176.0
const ARRIVE_TIME := 2.4
const PARTY_TIME := 2.2

var logic := TrainLogic.new()
var rng := RandomNumberGenerator.new()
var state := State.ARRIVE
var t_state := 0.0
var train_x := -900.0
var start_x := -900.0
var speed := 0.0
var car_hop: Array[float] = [] # seconds since the car was tapped (hop anim), -1 idle
var car_fill: Array[float] = [] # 0..1 paint growing in
var car_prev: Array[int] = [] # colour under the growing paint
var pot_hop: Array[float] = [-1.0, -1.0, -1.0, -1.0, -1.0, -1.0]
var engine_hop := -1.0
var parts: Array[Dictionary] = []
var idle := 0.0
var chug_t := 0.0
var puff_t := 0.0
var blink := 3.0
var clock := 0.0
var _sb := StyleBoxFlat.new()
var _sfx := Sfx.new()


func _ready() -> void:
	rng.randomize()
	add_child(_sfx)
	_sb.anti_aliasing = true
	_new_train(Settings.trains)


func _new_train(n: int) -> void:
	logic.start_round(n, rng)
	var c := logic.cars.size()
	car_hop.assign(range(c).map(func(_i): return -1.0))
	car_fill.assign(range(c).map(func(_i): return 1.0))
	car_prev.assign(range(c).map(func(_i): return TrainLogic.GREY))
	train_x = -_train_w() - 60.0
	start_x = train_x
	_set_state(State.ARRIVE)


func _set_state(s: State) -> void:
	state = s
	t_state = 0.0


# --- geometry -------------------------------------------------------------

func _track_y() -> float:
	return size.y * 0.47


func _train_w() -> float:
	return logic.cars.size() * (CAR_W + GAP) + ENGINE_W


func _rest_x() -> float:
	return (size.x - _train_w()) * 0.5


func _car_x(i: int) -> float:
	return train_x + i * (CAR_W + GAP)


func _car_rect(i: int) -> Rect2:
	var by := _track_y()
	return Rect2(_car_x(i) - GAP * 0.5, by - 36.0 - CAR_H - 40.0, CAR_W + GAP, CAR_H + 80.0)


func _engine_rect() -> Rect2:
	var by := _track_y()
	return Rect2(_car_x(logic.cars.size()), by - 220.0, ENGINE_W + 10.0, 220.0)


func _panel_rect() -> Rect2:
	return Rect2(18.0, size.y * 0.585, size.x - 36.0, size.y * 0.415 - 30.0)


func _pot_center(i: int) -> Vector2:
	var p := _panel_rect()
	var cw := p.size.x / 3.0
	var ch := p.size.y / 2.0
	return Vector2(p.position.x + cw * (i % 3 + 0.5), p.position.y + ch * (i / 3 + 0.5) + 12.0)


func _pot_rect(i: int) -> Rect2:
	var p := _panel_rect()
	var cw := p.size.x / 3.0
	var ch := p.size.y / 2.0
	return Rect2(p.position.x + cw * (i % 3), p.position.y + ch * (i / 3), cw, ch)


func _mute_rect() -> Rect2:
	return Rect2(size.x - 104.0, 20.0, 88.0, 88.0)


# --- input ----------------------------------------------------------------

func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		tap(event.position)
		accept_event()


func tap(pos: Vector2) -> void:
	idle = 0.0
	if _mute_rect().has_point(pos):
		Settings.muted = not Settings.muted
		Settings.save()
		_sfx.play("boop")
		return
	for i in 6:
		if _pot_rect(i).has_point(pos):
			_pick_pot(i)
			return
	if state == State.ARRIVE or state == State.WAIT:
		for i in logic.cars.size():
			if _car_rect(i).has_point(pos):
				_paint(i)
				return
	if _engine_rect().has_point(pos):
		engine_hop = 0.0
		_sfx.play("toot")
		_puff(3)
		return
	# Tapping the sky or grass still answers with a little sparkle.
	_burst(pos, [Color.WHITE, GOLD], 6, 200.0, "spark")
	_sfx.play("pot%d" % logic.selected)


func _pick_pot(i: int) -> void:
	logic.select(i)
	pot_hop[i] = 0.0
	_sfx.play("pot%d" % i)
	var c := _pot_center(i)
	_burst(c + Vector2(0, -40), [PAINT[i], Color.WHITE], 8, 260.0, "blob")


func _paint(i: int) -> void:
	car_prev[i] = logic.cars[i]
	var col := logic.tap_car(i)
	car_fill[i] = 0.0
	car_hop[i] = 0.0
	pot_hop[col] = 0.0
	var r := _car_rect(i)
	_burst(r.get_center(), [PAINT[col], PAINT[col].lightened(0.3)], 18, 520.0, "blob")
	_burst(r.get_center(), [Color.WHITE], 5, 300.0, "spark")
	_sfx.play("splash")
	_sfx.play("pot%d" % col)
	if logic.matches(i):
		_burst(_balloon_pos(i), [GOLD, Color.WHITE], 10, 280.0, "spark")
		_sfx.play("sparkle")


# --- simulation -----------------------------------------------------------

func _process(delta: float) -> void:
	clock += delta
	t_state += delta
	idle += delta
	blink -= delta
	if blink < -0.15:
		blink = rng.randf_range(2.0, 4.5)
	var old_x := train_x
	match state:
		State.ARRIVE:
			var k := clampf(t_state / ARRIVE_TIME, 0.0, 1.0)
			train_x = lerpf(start_x, _rest_x(), 1.0 - pow(1.0 - k, 3.0))
			if k >= 1.0:
				_set_state(State.WAIT)
				engine_hop = 0.0
				_sfx.play("toot")
				_puff(3)
		State.WAIT:
			train_x = _rest_x()
			if logic.is_complete() and _all_filled():
				_set_state(State.PARTY)
				_party()
			elif idle > 5.0:
				idle = 2.0 # nudge again in ~3 s
				var g := logic.cars.find(TrainLogic.GREY)
				if g >= 0:
					car_hop[g] = 0.0
				pot_hop[logic.selected] = 0.0
		State.PARTY:
			train_x = _rest_x()
			if fmod(t_state, 0.45) < delta:
				_confetti(14)
			if t_state > PARTY_TIME:
				_set_state(State.LEAVE)
				speed = 40.0
				_sfx.play("toot")
		State.LEAVE:
			speed = minf(speed + 520.0 * delta, 900.0)
			train_x += speed * delta
			if train_x > size.x + 80.0:
				Settings.trains += 1
				Settings.save()
				_new_train(Settings.trains)
	var moved := absf(train_x - old_x)
	if moved > 0.5:
		chug_t -= delta * clampf(moved / delta / 300.0, 0.6, 2.5)
		if chug_t <= 0.0:
			chug_t = 0.28
			_sfx.play("chug")
			_puff(1)
	else:
		puff_t -= delta
		if puff_t <= 0.0:
			puff_t = 1.4
			_puff(1)
	for i in car_hop.size():
		if car_hop[i] >= 0.0:
			car_hop[i] = -1.0 if car_hop[i] > 0.45 else car_hop[i] + delta
		car_fill[i] = minf(1.0, car_fill[i] + delta / 0.3)
	for i in 6:
		if pot_hop[i] >= 0.0:
			pot_hop[i] = -1.0 if pot_hop[i] > 0.45 else pot_hop[i] + delta
	if engine_hop >= 0.0:
		engine_hop = -1.0 if engine_hop > 0.45 else engine_hop + delta
	_step_parts(delta)
	queue_redraw()


func _all_filled() -> bool:
	return car_fill.all(func(f): return f >= 1.0)


func _party() -> void:
	_sfx.play("cheer")
	get_tree().create_timer(0.6).timeout.connect(func(): _sfx.play("toot"))
	engine_hop = 0.0
	for i in car_hop.size():
		get_tree().create_timer(0.12 * i).timeout.connect(func(): car_hop[i] = 0.0)
	_confetti(40)
	_puff(4)
	var perfect := not logic.hint.is_empty() and range(logic.cars.size()).all(logic.matches)
	if perfect:
		for i in logic.cars.size():
			_burst(_balloon_pos(i), [GOLD, Color.WHITE], 14, 360.0, "spark")
		get_tree().create_timer(0.4).timeout.connect(func(): _sfx.play("sparkle"))


func _burst(at: Vector2, cols: Array, n: int, power: float, kind: String) -> void:
	for k in n:
		var a := rng.randf_range(0.0, TAU)
		var v := Vector2(cos(a), sin(a)) * rng.randf_range(0.35, 1.0) * power
		parts.append({"p": at, "v": v + Vector2(0, -power * 0.3), "c": cols[k % cols.size()],
			"r": rng.randf_range(8.0, 16.0) if kind == "blob" else rng.randf_range(8.0, 13.0),
			"life": rng.randf_range(0.5, 0.8), "age": 0.0, "kind": kind, "rot": a})


func _confetti(n: int) -> void:
	for k in n:
		parts.append({"p": Vector2(rng.randf_range(0.0, size.x), rng.randf_range(-60.0, -10.0)),
			"v": Vector2(rng.randf_range(-60.0, 60.0), rng.randf_range(160.0, 320.0)),
			"c": PAINT[rng.randi() % 6], "r": rng.randf_range(9.0, 15.0), "life": 4.0, "age": 0.0,
			"kind": "confetti", "rot": rng.randf_range(0.0, TAU)})


func _puff(n: int) -> void:
	var c := _chimney_top()
	for k in n:
		parts.append({"p": c + Vector2(rng.randf_range(-6, 6), -k * 18.0),
			"v": Vector2(rng.randf_range(-40.0, -10.0), rng.randf_range(-110.0, -70.0)),
			"c": Color(1, 1, 1, 0.9), "r": rng.randf_range(14.0, 20.0), "life": 1.6, "age": 0.0,
			"kind": "puff", "rot": 0.0})


func _step_parts(delta: float) -> void:
	var keep: Array[Dictionary] = []
	for q in parts:
		q.age += delta
		if q.age >= q.life or q.p.y > size.y + 40.0:
			continue
		match q.kind:
			"blob": q.v.y += 1100.0 * delta
			"spark": q.v *= 1.0 - 3.0 * delta
			"confetti":
				q.v.x = sin(q.age * 4.0 + q.rot) * 80.0
				q.rot += delta * 5.0
			"puff":
				q.r += 22.0 * delta
		q.p += q.v * delta
		keep.append(q)
	parts = keep


# --- drawing --------------------------------------------------------------

func _hop(t: float) -> float:
	return 0.0 if t < 0.0 else -sin(clampf(t / 0.45, 0.0, 1.0) * PI) * 26.0


func _rrect(r: Rect2, fill: Color, radius: float, border := 5.0, border_col := INK) -> void:
	_sb.bg_color = fill
	_sb.set_corner_radius_all(int(radius))
	_sb.set_border_width_all(int(border))
	_sb.border_color = border_col
	draw_style_box(_sb, r)


func _ellipse(c: Vector2, rx: float, ry: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for k in 32:
		var a := TAU * k / 32.0
		pts.append(c + Vector2(cos(a) * rx, sin(a) * ry))
	draw_colored_polygon(pts, col)


func _star(c: Vector2, r: float, col: Color, rot := 0.0) -> void:
	if r < 1.5:
		return
	var pts := PackedVector2Array()
	for k in 10:
		var a := rot - PI / 2.0 + PI * k / 5.0
		pts.append(c + Vector2(cos(a), sin(a)) * (r if k % 2 == 0 else r * 0.45))
	draw_colored_polygon(pts, col)


func _draw() -> void:
	_draw_scenery()
	_draw_train()
	_draw_parts(["puff"])
	_draw_balloons()
	_draw_pots()
	_draw_mute()
	_draw_parts(["blob", "spark", "confetti"])


func _draw_scenery() -> void:
	var w := size.x
	var ty := _track_y()
	draw_polygon(PackedVector2Array([Vector2(0, 0), Vector2(w, 0), Vector2(w, ty), Vector2(0, ty)]),
		PackedColorArray([Color("#7CC8F8"), Color("#7CC8F8"), Color("#D4F0FF"), Color("#D4F0FF")]))
	# sun with a sleepy smile
	var sc := Vector2(104, 128)
	for k in 10:
		var a := clock * 0.3 + TAU * k / 10.0
		draw_line(sc + Vector2(cos(a), sin(a)) * 66.0, sc + Vector2(cos(a), sin(a)) * 92.0, GOLD, 10.0, true)
	draw_circle(sc, 58.0, Color("#FFE066"))
	draw_arc(sc + Vector2(-20, -6), 8.0, PI * 1.1, PI * 1.9, 8, INK, 4.0, true)
	draw_arc(sc + Vector2(20, -6), 8.0, PI * 1.1, PI * 1.9, 8, INK, 4.0, true)
	draw_arc(sc + Vector2(0, 10), 18.0, 0.2, PI - 0.2, 12, INK, 4.0, true)
	draw_circle(sc + Vector2(-34, 14), 8.0, Color(1, 0.5, 0.5, 0.45))
	draw_circle(sc + Vector2(34, 14), 8.0, Color(1, 0.5, 0.5, 0.45))
	# clouds drift by
	for k in 3:
		var cx := fposmod(clock * (14.0 + k * 6.0) + k * 290.0, w + 300.0) - 150.0
		var cy := 110.0 + k * 70.0 + (k % 2) * 30.0
		for b in [Vector3(-44, 8, 34), Vector3(0, -8, 46), Vector3(46, 6, 36), Vector3(10, 14, 36)]:
			draw_circle(Vector2(cx + b.x, cy + b.y), b.z, Color(1, 1, 1, 0.95))
	# hills, grass, track
	for h in [Vector3(0.15, 60, 230), Vector3(0.55, 90, 300), Vector3(0.95, 50, 240)]:
		draw_circle(Vector2(w * h.x, ty + h.z - h.y - 40.0), h.z, Color("#A8E0A0"))
	draw_rect(Rect2(0, ty - 6.0, w, size.y), Color("#7DCB73"))
	draw_rect(Rect2(0, ty - 6.0, w, 6.0), Color("#68B85F"))
	for k in int(w / 44.0) + 2:
		draw_rect(Rect2(k * 44.0 - 4.0, ty + 4.0, 26.0, 16.0), Color("#A9745A"))
	draw_rect(Rect2(0, ty, w, 7.0), Color("#6E6A7C"))
	# flowers dotted on the grass between track and pots
	for k in 7:
		var fx := w * (0.07 + k * 0.145)
		var fy := ty + 44.0 + (k % 2) * 18.0
		for a in 5:
			draw_circle(Vector2(fx, fy) + Vector2.from_angle(TAU * a / 5.0) * 7.0, 6.0, PAINT[(k + 2) % 6].lightened(0.35))
		draw_circle(Vector2(fx, fy), 5.0, Color.WHITE)


func _draw_wheel(c: Vector2, r: float) -> void:
	draw_circle(c, r, INK)
	draw_circle(c, r - 6.0, Color("#5E5670"))
	var a := train_x / r
	for k in 2:
		var d := Vector2.from_angle(a + k * PI / 2.0) * (r - 7.0)
		draw_line(c - d, c + d, INK, 4.0, true)
	draw_circle(c, 6.0, GOLD)


func _draw_train() -> void:
	var by := _track_y()
	var n := logic.cars.size()
	for i in n:
		var x := _car_x(i)
		draw_set_transform(Vector2(0, _hop(car_hop[i])))
		draw_rect(Rect2(x + CAR_W - 4.0, by - 60.0, GAP + 8.0, 10.0), INK)
		_draw_wheel(Vector2(x + 28.0, by - 22.0), 22.0)
		_draw_wheel(Vector2(x + CAR_W - 28.0, by - 22.0), 22.0)
		_rrect(Rect2(x - 4.0, by - 46.0, CAR_W + 8.0, 14.0), Color("#5E5670"), 6.0, 0.0)
		var body := Rect2(x, by - 36.0 - CAR_H, CAR_W, CAR_H)
		var col: int = logic.cars[i]
		var under: Color = GREY if car_prev[i] == TrainLogic.GREY else PAINT[car_prev[i]]
		var now: Color = GREY if col == TrainLogic.GREY else PAINT[col]
		_rrect(body, under, 20.0)
		if car_fill[i] < 1.0:
			var k := ease(car_fill[i], -2.0)
			var grow := body.grow(-body.size.x * 0.5 * (1.0 - k))
			_rrect(grow, now, 20.0 * k, 0.0)
			_rrect(body, Color(0, 0, 0, 0), 20.0)
		elif col != TrainLogic.GREY:
			_rrect(body, now, 20.0)
		_rrect(Rect2(x + 14.0, body.position.y + 12.0, CAR_W - 28.0, 12.0), Color(1, 1, 1, 0.35), 6.0, 0.0)
		_draw_face(body.get_center() + Vector2(0, 8), col != TrainLogic.GREY, 1.0)
	draw_set_transform(Vector2(0, _hop(engine_hop)))
	_draw_engine(_car_x(n), by)
	draw_set_transform(Vector2.ZERO)


func _draw_face(c: Vector2, happy: bool, s: float) -> void:
	var eye := 22.0 * s
	if happy and blink > 0.0:
		for sx in [-1, 1]:
			draw_circle(c + Vector2(sx * eye, -10.0 * s), 8.0 * s, INK)
			draw_circle(c + Vector2(sx * eye + 2.5 * s, -13.0 * s), 3.0 * s, Color.WHITE)
	else:
		for sx in [-1, 1]:
			draw_arc(c + Vector2(sx * eye, -12.0 * s), 7.0 * s, 0.2, PI - 0.2, 8, INK, 4.0 * s, true)
	if happy:
		draw_arc(c + Vector2(0, 2.0 * s), 18.0 * s, 0.25, PI - 0.25, 14, INK, 5.0 * s, true)
		draw_circle(c + Vector2(-38.0 * s, 6.0 * s), 9.0 * s, Color(1, 0.4, 0.5, 0.35))
		draw_circle(c + Vector2(38.0 * s, 6.0 * s), 9.0 * s, Color(1, 0.4, 0.5, 0.35))
	else:
		draw_line(c + Vector2(-8, 12) * s, c + Vector2(8, 12) * s, INK, 4.0 * s, true)


func _chimney_top() -> Vector2:
	return Vector2(_car_x(logic.cars.size()) + 152.0, _track_y() - 36.0 - 96.0 - 64.0)


func _draw_engine(ex: float, by: float) -> void:
	var base := by - 36.0
	_draw_wheel(Vector2(ex + 40.0, by - 30.0), 30.0)
	_draw_wheel(Vector2(ex + 108.0, by - 22.0), 22.0)
	_draw_wheel(Vector2(ex + 150.0, by - 22.0), 22.0)
	var rod := Vector2.from_angle(train_x / 22.0) * 10.0
	draw_line(Vector2(ex + 40.0, by - 30.0) + rod, Vector2(ex + 150.0, by - 22.0) + rod, Color("#D9D4E6"), 6.0, true)
	draw_colored_polygon(PackedVector2Array([Vector2(ex + 160, base - 4), Vector2(ex + 186, by - 4),
		Vector2(ex + 150, by - 4)]), COCOA)
	_rrect(Rect2(ex - 2.0, by - 48.0, ENGINE_W + 4.0, 16.0), Color("#5E5670"), 6.0, 0.0)
	# chimney + dome behind the boiler
	_rrect(Rect2(ex + 140.0, base - 96.0 - 52.0, 24.0, 60.0), Color("#5E5670"), 4.0)
	_rrect(Rect2(ex + 131.0, base - 96.0 - 66.0, 42.0, 20.0), GOLD, 8.0)
	draw_circle(Vector2(ex + 100.0, base - 94.0), 20.0, INK)
	draw_circle(Vector2(ex + 100.0, base - 94.0), 15.0, GOLD)
	# boiler + cab
	_rrect(Rect2(ex + 64.0, base - 96.0, ENGINE_W - 70.0, 96.0), CREAM, 28.0)
	for k in 2:
		draw_rect(Rect2(ex + 78.0 + k * 22.0, base - 93.0, 8.0, 90.0), Color(GOLD, 0.8))
	_rrect(Rect2(ex + 4.0, base - 150.0, 74.0, 150.0), CREAM, 14.0)
	_rrect(Rect2(ex - 6.0, base - 166.0, 94.0, 24.0), COCOA, 10.0)
	_rrect(Rect2(ex + 18.0, base - 128.0, 46.0, 46.0), Color("#BDE6FF"), 10.0)
	draw_line(Vector2(ex + 26, base - 98), Vector2(ex + 40, base - 116), Color(1, 1, 1, 0.8), 4.0, true)
	# friendly face on the front
	draw_circle(Vector2(ex + 128.0, base - 50.0), 42.0, Color("#FFE9C2"))
	_draw_face(Vector2(ex + 128.0, base - 48.0), true, 0.85)


func _balloon_pos(i: int) -> Vector2:
	var bob := sin(clock * 2.0 + i) * 6.0
	return Vector2(_car_x(i) + CAR_W * 0.5, _track_y() - 36.0 - CAR_H - 92.0 + bob)


func _draw_balloons() -> void:
	if logic.hint.is_empty():
		return
	for i in logic.cars.size():
		var p := _balloon_pos(i) + Vector2(0, _hop(car_hop[i]))
		var roof := Vector2(_car_x(i) + CAR_W * 0.5, _track_y() - 36.0 - CAR_H + _hop(car_hop[i]))
		draw_line(p + Vector2(0, 38), roof, Color(INK, 0.6), 3.0, true)
		var col: Color = PAINT[logic.hint[i]]
		_ellipse(p, 32.0, 38.0, INK)
		_ellipse(p, 27.0, 33.0, col)
		_ellipse(p + Vector2(-9, -12), 7.0, 11.0, Color(1, 1, 1, 0.55))
		draw_colored_polygon(PackedVector2Array([p + Vector2(-7, 42), p + Vector2(7, 42), p + Vector2(0, 33)]), col)
		if logic.matches(i):
			_star(p + Vector2(30, -30), 16.0, GOLD, clock * 2.0)


func _draw_pots() -> void:
	var panel := _panel_rect()
	_rrect(panel, Color("#FFF6E5"), 44.0, 6.0, Color("#E2C9A3"))
	for i in 6:
		var c := _pot_center(i) + Vector2(0, _hop(pot_hop[i]))
		var sel := i == logic.selected
		if sel:
			c.y -= 14.0 + sin(clock * 4.0) * 4.0
			draw_circle(c + Vector2(0, 10), 96.0, Color(PAINT[i], 0.25))
			draw_arc(c + Vector2(0, 10), 96.0, 0.0, TAU, 48, PAINT[i], 8.0, true)
		draw_arc(c + Vector2(0, -38), 62.0, PI * 1.08, PI * 1.92, 16, INK, 6.0, true)
		_rrect(Rect2(c.x - 62.0, c.y - 40.0, 124.0, 110.0), Color("#E4E8F0"), 18.0)
		_rrect(Rect2(c.x - 57.0, c.y + 2.0, 114.0, 40.0), PAINT[i], 4.0, 0.0)
		_ellipse(c + Vector2(0, -40), 66.0, 20.0, INK)
		_ellipse(c + Vector2(0, -40), 59.0, 14.0, PAINT[i])
		_ellipse(c + Vector2(-18, -44), 18.0, 4.0, Color(1, 1, 1, 0.45))
		_rrect(Rect2(c.x + 24.0, c.y - 44.0, 18.0, 40.0 + (8.0 if sel else 0.0)), PAINT[i], 9.0, 0.0)
		_star(c + Vector2(-34, 22), 9.0, Color(1, 1, 1, 0.7))


func _draw_mute() -> void:
	var r := _mute_rect()
	var c := r.get_center()
	draw_circle(c, 40.0, Color(1, 1, 1, 0.75))
	draw_colored_polygon(PackedVector2Array([c + Vector2(-20, -9), c + Vector2(-8, -9),
		c + Vector2(6, -22), c + Vector2(6, 22), c + Vector2(-8, 9), c + Vector2(-20, 9)]), INK)
	if Settings.muted:
		draw_line(c + Vector2(12, -10), c + Vector2(28, 10), INK, 5.0, true)
		draw_line(c + Vector2(12, 10), c + Vector2(28, -10), INK, 5.0, true)
	else:
		draw_arc(c + Vector2(6, 0), 12.0, -0.9, 0.9, 8, INK, 4.0, true)
		draw_arc(c + Vector2(6, 0), 22.0, -0.9, 0.9, 10, INK, 4.0, true)


func _draw_parts(kinds: Array) -> void:
	for q in parts:
		if not kinds.has(q.kind):
			continue
		var fade: float = 1.0 - q.age / q.life
		match q.kind:
			"blob": draw_circle(q.p, q.r * (0.5 + fade * 0.5), q.c)
			"spark": _star(q.p, q.r * fade, q.c, q.rot)
			"puff": draw_circle(q.p, q.r, Color(1, 1, 1, 0.85 * fade))
			"confetti":
				draw_set_transform(q.p, q.rot)
				draw_rect(Rect2(-q.r * 0.5, -q.r * 0.3, q.r, q.r * 0.6), q.c)
				draw_set_transform(Vector2.ZERO)
