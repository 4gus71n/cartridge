extends Control
## Peekaboo: tap hiding spots to reveal animals. No reading, no fail, no timers.

const TOP := 300.0

var round: PeekRound
var spots: Array[Spot] = []
var busy := false
var sfx := Sfx.new()
var field := Node2D.new()
var banner := Node2D.new()
var banner_pop := 1.0
var confetti := Confetti.new()
var fade := ColorRect.new()
var title := Label.new()
var _time := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(sfx)
	add_child(field)
	add_child(banner)
	banner.draw.connect(_draw_banner)
	title.text = tr("TITLE")
	title.label_settings = _font(92, Color("ffffff"), 18)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(title)
	add_child(confetti)
	fade.color = Color(1, 1, 1, 0)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fade.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(fade)
	resized.connect(_layout)
	start_round(Settings.rounds)


func _process(delta: float) -> void:
	_time += delta
	title.position.y = 110 + sin(_time * 2.2) * 8
	title.rotation = sin(_time * 1.6) * 0.03
	banner.queue_redraw()


func _font(px: int, col: Color, outline: int) -> LabelSettings:
	var ls := LabelSettings.new()
	ls.font_size = px
	ls.font_color = col
	ls.outline_size = outline
	ls.outline_color = Art.INK
	return ls


func start_round(n: int) -> void:
	round = PeekRound.new(n)
	for sp in spots:
		sp.queue_free()
	spots.clear()
	for i in round.covers.size():
		var sp := Spot.new()
		sp.cover = round.covers[i]
		sp.animal = round.animals[i]
		field.add_child(sp)
		spots.append(sp)
	title.visible = not round.find_mode
	banner.visible = round.find_mode
	_layout()
	queue_redraw()
	for i in spots.size():
		var sp := spots[i]
		sp.scale = Vector2.ZERO
		var tw := create_tween()
		tw.tween_interval(0.08 * i)
		tw.tween_property(sp, "scale", Vector2.ONE, 0.45).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	if round.find_mode:
		get_tree().create_timer(0.7).timeout.connect(_call_target)


func _layout() -> void:
	if round == null:
		return
	var rects := PeekRound.layout(spots.size(), size, TOP)
	for i in spots.size():
		var r: Rect2 = rects[i]
		# scale tweens grow from the centre, so position the node there
		spots[i].s = r.size.x
		spots[i].position = r.position
	title.size = Vector2(size.x, 120)
	title.pivot_offset = title.size / 2
	queue_redraw()


func _draw() -> void:
	if round:
		Art.scene(self, round.scene, size)


func _banner_rect() -> Rect2:
	return Rect2(size.x / 2 - 150, 50, 300, 220)


func _draw_banner() -> void:
	var r := _banner_rect()
	var c := r.get_center()
	var k := banner_pop * (1.0 + sin(_time * 3.0) * 0.03)
	banner.draw_set_transform(c, sin(_time * 2.0) * 0.04, Vector2(k, k))
	var box := StyleBoxFlat.new()
	box.bg_color = Color("fffdf6")
	box.set_corner_radius_all(40)
	box.set_border_width_all(7)
	box.border_color = Art.INK
	box.shadow_color = Color(0, 0, 0, 0.2)
	box.shadow_size = 10
	box.shadow_offset = Vector2(0, 6)
	banner.draw_style_box(box, Rect2(-r.size / 2, r.size))
	Art.animal(banner, round.target, Vector2(0, 22), 62, false, fmod(_time, 3.5) < 0.15)
	# little magnifying glass: "find me!"
	var g := Vector2(r.size.x / 2 - 30, r.size.y / 2 - 34)
	banner.draw_line(g + Vector2(16, 16), g + Vector2(36, 36), Art.INK, 12, true)
	Art.disc(banner, g, 24, Color(0.75, 0.9, 1.0), 7)
	banner.draw_set_transform(Vector2.ZERO)


func _call_target() -> void:
	if round.find_mode and not round.done:
		sfx.play("giggle_" + round.target)
		_bounce_banner()


func _bounce_banner() -> void:
	var tw := create_tween()
	tw.tween_property(self, "banner_pop", 1.18, 0.12)
	tw.tween_property(self, "banner_pop", 1.0, 0.4).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)


func _gui_input(e: InputEvent) -> void:
	if not (e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT):
		return
	if busy:
		return
	var p: Vector2 = e.position
	if round.find_mode and _banner_rect().has_point(p):
		_call_target()
		return
	for i in spots.size():
		if Rect2(spots[i].position, Vector2.ONE * spots[i].s).has_point(p):
			_tap(i)
			return


func _tap(i: int) -> void:
	var sp := spots[i]
	var now := Time.get_ticks_msec() / 1000.0
	if now - sp.last_tap < 0.4:
		return
	sp.last_tap = now
	var result := round.tap(i)
	match result:
		"reveal", "found", "complete":
			_reveal(sp)
			if result != "reveal":
				_celebrate(sp)
		"again":
			_giggle(sp)
		"hide":
			sfx.play("hide")
			var tw := create_tween()
			tw.tween_property(sp, "open_t", 0.0, 0.3).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)


func _reveal(sp: Spot) -> void:
	sfx.play("peek")
	Input.vibrate_handheld(25)
	var tw := create_tween()
	tw.tween_property(sp, "open_t", 1.0, 0.4).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	var pw := create_tween()
	sp.pop = 0.6
	pw.tween_property(sp, "pop", 1.0, 0.6).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)
	get_tree().create_timer(0.4).timeout.connect(_giggle.bind(sp))
	var top := sp.position + Vector2(sp.s / 2, sp.s * 0.12)
	confetti.burst(top, 10, 380)
	_float_text(tr("PEEKABOO"), top, 58)


func _giggle(sp: Spot) -> void:
	sfx.play("giggle_" + sp.animal)
	sp.happy = true
	var tw := create_tween()
	for k in 3:
		tw.tween_property(sp, "wiggle", 0.16, 0.08)
		tw.tween_property(sp, "wiggle", -0.16, 0.08)
	tw.tween_property(sp, "wiggle", 0.0, 0.08)
	tw.tween_callback(func(): sp.happy = false).set_delay(0.5)


func _float_text(text: String, at: Vector2, px: int) -> void:
	var l := Label.new()
	l.text = text
	l.label_settings = _font(px, Color("ffe066"), 14)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	add_child(l)
	move_child(l, confetti.get_index())
	l.size = Vector2(500, px * 1.6)
	l.position = at - Vector2(250, px)
	l.pivot_offset = l.size / 2
	l.scale = Vector2(0.4, 0.4)
	var tw := create_tween().set_parallel()
	tw.tween_property(l, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "position:y", l.position.y - 90, 1.2)
	tw.tween_property(l, "modulate:a", 0.0, 0.4).set_delay(0.8)
	tw.chain().tween_callback(l.queue_free)


func _celebrate(sp: Spot) -> void:
	busy = true
	Settings.rounds = round.number + 1
	Settings.save()
	await get_tree().create_timer(0.6).timeout
	sfx.play("yay")
	Input.vibrate_handheld(60)
	confetti.rain(size.x, 140)
	confetti.burst(sp.position + Vector2.ONE * sp.s / 2, 40, 900)
	_float_text(tr("YAY"), Vector2(size.x / 2, size.y * 0.45), 110)
	var hero := spots.filter(func(o): return o.open_t > 0.5) if not round.find_mode else [sp]
	for o in hero:
		_giggle(o)
	var tw := create_tween()
	for k in 2:
		tw.tween_property(sp, "position:y", sp.position.y - 50, 0.2).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		tw.tween_property(sp, "position:y", sp.position.y, 0.25).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
	await get_tree().create_timer(2.6).timeout
	var f := create_tween()
	f.tween_property(fade, "color:a", 1.0, 0.35)
	await f.finished
	start_round(round.number + 1)
	f = create_tween()
	f.tween_property(fade, "color:a", 0.0, 0.35)
	busy = false
