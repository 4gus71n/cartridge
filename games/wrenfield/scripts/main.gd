extends Control
## Wrenfield House: screen flow (title → intro → play → death/ending), HUD,
## modal panels (reader, inventory, menu, clock). Rules live in WrenGame.

const T := preload("res://scripts/text.gd")
const CTRL_H := WrenControls.H
const INK := Color(0.16, 0.11, 0.07)
const PAPER := Color(0.88, 0.82, 0.68)
const GOLD := Color(0.78, 0.6, 0.3)

var g := WrenGame.new()
var view: WrenView
var vbox: SubViewportContainer
var ctl: WrenControls
var sfx := Sfx.new()
var hud: Control
var msg_panel: PanelContainer
var msg_label: Label
var caption: Label
var flash: ColorRect
var modal: Control
var playing := false
var _msg_t := 0.0
var _flash_a := 0.0
var _flash_col := Color.BLACK
var _stride := 0.0
var _last_pos := Vector2.ZERO
var _tick_t := 0.0
var _pending := []   # [time_left, callable]


func _ready() -> void:
	theme = _make_theme()
	add_child(sfx)
	vbox = SubViewportContainer.new()
	vbox.stretch = true
	vbox.stretch_shrink = 3
	vbox.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	vbox.set_anchors_preset(Control.PRESET_FULL_RECT)
	vbox.offset_bottom = -CTRL_H
	vbox.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(vbox)
	var vp := SubViewport.new()
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_DISABLED
	vbox.add_child(vp)
	view = WrenView.new()
	vp.add_child(view)
	flash = ColorRect.new()
	flash.set_anchors_preset(Control.PRESET_FULL_RECT)
	flash.offset_bottom = -CTRL_H
	flash.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(flash)
	hud = Control.new()
	hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.draw.connect(_draw_hud)
	add_child(hud)
	caption = _label("", 30, Color(0.95, 0.9, 0.8))
	caption.set_anchors_preset(Control.PRESET_TOP_WIDE)
	caption.offset_top = 70
	caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	caption.add_theme_color_override("font_shadow_color", Color.BLACK)
	caption.add_theme_constant_override("shadow_offset_x", 2)
	caption.add_theme_constant_override("shadow_offset_y", 2)
	add_child(caption)
	msg_panel = PanelContainer.new()
	msg_panel.add_theme_stylebox_override("panel", _box(Color(0.03, 0.02, 0.02, 0.86), GOLD.darkened(0.3), 2, 18))
	msg_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	msg_panel.offset_left = 16
	msg_panel.offset_right = -16
	msg_panel.offset_bottom = -CTRL_H - 14
	msg_panel.offset_top = -CTRL_H - 14
	msg_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	msg_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	msg_label = _label("", 27, Color(0.95, 0.92, 0.85))
	msg_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	msg_panel.add_child(msg_label)
	msg_panel.visible = false
	add_child(msg_panel)
	ctl = WrenControls.new()
	ctl.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	ctl.offset_top = -CTRL_H
	ctl.mood_pressed.connect(_on_mood)
	ctl.action_pressed.connect(func(): g.action())
	ctl.bag_pressed.connect(_open_inventory)
	ctl.menu_pressed.connect(_open_menu)
	add_child(ctl)
	_show_title()


# --- loop ---------------------------------------------------------------------

func _process(dt: float) -> void:
	dt = minf(dt, 0.05)
	for p in _pending.duplicate():
		p[0] -= dt
		if p[0] <= 0.0:
			_pending.erase(p)
			p[1].call()
	if playing and modal == null:
		var ax := ctl.axes()
		var kf := float(Input.is_key_pressed(KEY_UP) or Input.is_key_pressed(KEY_W)) - float(Input.is_key_pressed(KEY_DOWN) or Input.is_key_pressed(KEY_S))
		var kt := float(Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D)) - float(Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A))
		if kf != 0.0 or kt != 0.0:
			ax = Vector2(kf, kt)
		_last_pos = g.pos
		g.step(dt, ax.x, ax.y)
		_footsteps(dt)
	_drain()
	view.sync(g, dt)
	if _msg_t > 0.0:
		_msg_t -= dt
		msg_panel.modulate.a = clampf(_msg_t * 2.0, 0.0, 1.0)
		msg_panel.visible = _msg_t > 0.0
	if caption.modulate.a > 0.0:
		caption.modulate.a = maxf(caption.modulate.a - dt * 0.4, 0.0)
	_flash_a = maxf(_flash_a - dt * 2.5, 0.0)
	flash.color = Color(_flash_col, _flash_a)
	ctl.mood = g.mood
	ctl.act_label = T.t("act_%d" % g.mood)
	ctl.bag_label = T.t("bag")
	for i in 4:
		ctl.mood_names[i] = T.t("mood_%d" % i)
	hud.queue_redraw()


func _unhandled_key_input(ev: InputEvent) -> void:
	if not playing or modal != null or not ev.pressed or ev.echo:
		return
	var k: int = ev.keycode
	if k == KEY_SPACE or k == KEY_ENTER:
		g.action()
	elif k >= KEY_1 and k <= KEY_4:
		_on_mood(k - KEY_1)
	elif k == KEY_I:
		_open_inventory()


func _footsteps(dt: float) -> void:
	if g.moving:
		_stride += g.pos.distance_to(_last_pos)
		var len: float = [0.7, 1.0, 0.7, 0.55][g.mood]
		if _stride > len:
			_stride = 0.0
			sfx.play("step_soft" if g.mood == WrenGame.Mood.DISCREET else "step")
	for e in g.enemies:
		if e.kind == "maid" and (e.state == "chase" or e.timer <= 0.0):
			_tick_t -= dt * (2.0 if e.state == "chase" else 1.0)
			if _tick_t <= 0.0:
				_tick_t = 0.5
				sfx.play("tick")


func _drain() -> void:
	var evs := g.events.duplicate()
	g.events.clear()
	for e in evs:
		match e.t:
			"msg":
				_show_msg(T.t(e.k))
			"note":
				sfx.play("page")
				_open_reader(e.k)
			"room":
				view.build(g)
				_flash_col = Color.BLACK
				_flash_a = 1.0
				caption.text = T.t("room_" + g.room)
				caption.modulate.a = 1.4
			"sfx":
				sfx.play(e.s)
			"alert":
				sfx.play("alert")
			"hurt":
				_flash_col = Color(0.7, 0.0, 0.0)
				_flash_a = 0.55
			"save":
				Settings.save_game(g.to_dict())
			"dead":
				_later(1.2, _open_dead.bind(e.k))
			"clock_ui":
				_open_clock()
			"end":
				Settings.clear_game()
				_later(2.5, _show_ending)


func _later(t: float, f: Callable) -> void:
	_pending.append([t, f])


func _on_mood(i: int) -> void:
	if not playing or modal != null:
		return
	var before := g.mood
	g.set_mood(i)
	if g.mood != before:
		_show_msg(T.t("mood_set") % [T.t("mood_%d" % i), T.t("mood_hint_%d" % i)], 2.0)


func _show_msg(text: String, secs := -1.0) -> void:
	if text == "":
		return
	msg_label.text = text
	msg_panel.visible = true
	msg_panel.modulate.a = 1.0
	_msg_t = secs if secs > 0 else clampf(2.0 + text.length() * 0.05, 3.0, 7.0)


func _draw_hud() -> void:
	if not playing:
		return
	var font := get_theme_default_font()
	hud.draw_rect(Rect2(12, 12, 6 * 34 + 14, 46), Color(0, 0, 0, 0.55))
	for i in WrenGame.MAX_HP:
		var r := Rect2(20 + i * 34, 20, 28, 30)
		hud.draw_rect(r, Color(0.75, 0.1, 0.1) if i < g.hp else Color(0.22, 0.08, 0.08))
		hud.draw_rect(r, Color(0.05, 0, 0), false, 2.0)
	if g.hp <= 2:
		var pulse := 0.5 + 0.5 * sin(Time.get_ticks_msec() / 150.0)
		hud.draw_rect(Rect2(12, 12, 6 * 34 + 14, 46), Color(1, 0.1, 0.1, 0.4 * pulse), false, 3.0)
	var mood_name := T.t("mood_%d" % g.mood)
	hud.draw_string(font, Vector2(size.x - 330, 46), mood_name.to_upper(), HORIZONTAL_ALIGNMENT_RIGHT, 316, 26, WrenView.MOOD_COLORS[g.mood])


# --- screens ----------------------------------------------------------------------

func _set_playing(on: bool) -> void:
	playing = on
	ctl.visible = on
	hud.visible = on
	sfx.drone(on)


func _show_title() -> void:
	_set_playing(false)
	g = WrenGame.new()
	g.new_game()
	g.pos = Vector2(4.2, 4.4)
	g.heading = PI * 0.75
	g.events.clear()
	view.build(g)
	caption.modulate.a = 0.0
	msg_panel.visible = false
	var p := _modal(Color(0, 0, 0, 0.0))
	var col := VBoxContainer.new()
	col.set_anchors_preset(Control.PRESET_FULL_RECT)
	col.offset_left = 50
	col.offset_right = -50
	col.offset_bottom = -60
	col.add_theme_constant_override("separation", 18)
	p.add_child(col)
	var grad := TextureRect.new()
	var gt := GradientTexture2D.new()
	gt.gradient = Gradient.new()
	gt.gradient.set_color(0, Color(0, 0, 0, 0))
	gt.gradient.set_color(1, Color(0, 0, 0, 0.95))
	gt.fill_from = Vector2(0, 0)
	gt.fill_to = Vector2(0, 1)
	grad.texture = gt
	grad.set_anchors_preset(Control.PRESET_FULL_RECT)
	grad.stretch_mode = TextureRect.STRETCH_SCALE
	grad.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(grad)
	p.move_child(grad, 0)
	var spacer := Control.new()
	spacer.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col.add_child(spacer)
	var title := _label(T.t("title"), 64, Color(0.92, 0.82, 0.6))
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_color_override("font_outline_color", Color(0.25, 0.05, 0.03))
	title.add_theme_constant_override("outline_size", 10)
	col.add_child(title)
	var sub := _label(T.t("subtitle"), 26, Color(0.75, 0.7, 0.62))
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	col.add_child(sub)
	var gap := Control.new()
	gap.custom_minimum_size.y = 30
	col.add_child(gap)
	if Settings.has_game():
		col.add_child(_button(T.t("continue"), _continue))
	col.add_child(_button(T.t("new_game"), _new_game))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)
	var lb := _button(T.t("language"), func():
		Settings.set_language("en" if Settings.language == "es" else "es")
		_close_modal()
		_show_title())
	lb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(lb)
	var sb := _button(T.t("sound_off") if Settings.muted else T.t("sound_on"), Callable())
	sb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sb.pressed.connect(func():
		Settings.muted = not Settings.muted
		Settings.save()
		sb.text = T.t("sound_off") if Settings.muted else T.t("sound_on"))
	row.add_child(sb)
	col.add_child(row)


func _new_game() -> void:
	_close_modal()
	Settings.clear_game()
	g = WrenGame.new()
	g.new_game()
	g.events.clear()
	view.build(g)
	_open_reader("intro", func():
		_set_playing(true)
		Settings.save_game(g.to_dict())
		g.events.append({"t": "room"})
		if not Settings.seen_how:
			Settings.seen_how = true
			Settings.save()
			_open_how())


func _continue() -> void:
	_close_modal()
	g = WrenGame.new()
	g.from_dict(Settings.load_game())
	g.checkpoint = g.to_dict()
	g.events.append({"t": "room"})
	_set_playing(true)


func _show_ending() -> void:
	_open_reader("ending", func():
		var p := _modal(Color(0, 0, 0, 0.92))
		var col := _center_col(p)
		var t := _label(T.t("end_title"), 72, Color(0.92, 0.82, 0.6))
		t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		col.add_child(t)
		var secs := int(g.elapsed)
		var st := _label(T.t("end_stats") % ["%d:%02d" % [secs / 60, secs % 60], g.deaths], 28, Color(0.8, 0.76, 0.7))
		st.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		col.add_child(st)
		col.add_child(_button(T.t("play_again"), func():
			_close_modal()
			_show_title())))


# --- modal panels ---------------------------------------------------------------

func _modal(bg: Color) -> Control:
	_close_modal()
	ctl.release_all()
	ctl.enabled = false
	var p := ColorRect.new()
	p.color = bg
	p.set_anchors_preset(Control.PRESET_FULL_RECT)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(p)
	modal = p
	return p


func _close_modal() -> void:
	if modal:
		modal.queue_free()
		modal = null
	ctl.enabled = true


func _center_col(p: Control, width := 620.0) -> VBoxContainer:
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	p.add_child(cc)
	var col := VBoxContainer.new()
	col.custom_minimum_size.x = width
	col.add_theme_constant_override("separation", 16)
	cc.add_child(col)
	return col


## Paper document reader with pages. `done` runs after the last page.
func _open_reader(key: String, done := Callable()) -> void:
	var pages := T.pages(key)
	var p := _modal(Color(0, 0, 0, 0.75))
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	p.add_child(cc)
	var paper := PanelContainer.new()
	paper.custom_minimum_size = Vector2(640, 0)
	paper.add_theme_stylebox_override("panel", _box(PAPER, Color(0.5, 0.38, 0.22), 4, 36))
	cc.add_child(paper)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 22)
	paper.add_child(col)
	var title := _label(T.t(key + "_title"), 34, Color(0.45, 0.12, 0.08))
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(title)
	var body := _label("", 28, INK)
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.custom_minimum_size = Vector2(560, 380)
	col.add_child(body)
	var foot := HBoxContainer.new()
	var count := _label("", 22, INK.lightened(0.3))
	count.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	foot.add_child(count)
	var next := _button("", Callable())
	next.custom_minimum_size.x = 240
	foot.add_child(next)
	col.add_child(foot)
	var page := [0]
	var show := func():
		body.text = pages[page[0]]
		count.text = "%d / %d" % [page[0] + 1, pages.size()]
		next.text = T.t("next") if page[0] < pages.size() - 1 else T.t("close")
	show.call()
	var advance := func():
		if page[0] < pages.size() - 1:
			page[0] += 1
			sfx.play("page")
			show.call()
		else:
			_close_modal()
			if done.is_valid():
				done.call()
	next.pressed.connect(advance)
	paper.gui_input.connect(func(ev):
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
			advance.call())


func _open_how() -> void:
	var p := _modal(Color(0, 0, 0, 0.85))
	var col := _center_col(p)
	var t := _label(T.t("how_title"), 40, GOLD)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(t)
	var b := _label(T.t("how"), 26, Color(0.9, 0.86, 0.78))
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	col.add_child(b)
	col.add_child(_button(T.t("close"), _close_modal))


func _open_inventory() -> void:
	if not playing or modal != null:
		return
	sfx.play("tap")
	var p := _modal(Color(0.02, 0.015, 0.01, 0.94))
	var col := _center_col(p, 640)
	var t := _label(T.t("inventory") + "  (%d/%d)" % [g.inv.size(), WrenGame.MAX_INV], 36, GOLD)
	col.add_child(t)
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	col.add_child(grid)
	var desc := _label("", 26, Color(0.9, 0.86, 0.78))
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	desc.custom_minimum_size.y = 80
	var use := _button(T.t("use"), Callable())
	use.disabled = true
	var sel := [""]
	for i in WrenGame.MAX_INV:
		var item: String = g.inv[i] if i < g.inv.size() else ""
		var b := _button(T.t("item_" + item) if item != "" else T.t("empty_slot"), Callable())
		b.custom_minimum_size = Vector2(314, 96)
		b.disabled = item == ""
		b.pressed.connect(func():
			sel[0] = item
			desc.text = T.t("item_" + item + "_desc")
			use.disabled = false)
		grid.add_child(b)
	col.add_child(desc)
	use.pressed.connect(func():
		_close_modal()
		g.use_item(sel[0]))
	col.add_child(use)
	var dt := _label(T.t("documents"), 30, GOLD)
	col.add_child(dt)
	if g.docs.is_empty():
		col.add_child(_label(T.t("no_docs"), 24, Color(0.6, 0.56, 0.5)))
	var drow := GridContainer.new()
	drow.columns = 2
	drow.add_theme_constant_override("h_separation", 12)
	drow.add_theme_constant_override("v_separation", 12)
	col.add_child(drow)
	for d in g.docs:
		var b := _button(T.t(d + "_title"), func(): _open_reader(d))
		b.custom_minimum_size = Vector2(314, 88)
		b.clip_text = true
		drow.add_child(b)
	col.add_child(_button(T.t("close"), _close_modal))


func _open_menu() -> void:
	if not playing or modal != null:
		return
	sfx.play("tap")
	var p := _modal(Color(0, 0, 0, 0.88))
	var col := _center_col(p, 560)
	col.add_child(_button(T.t("resume"), _close_modal))
	col.add_child(_button(T.t("language"), func():
		Settings.set_language("en" if Settings.language == "es" else "es")
		_close_modal()
		_open_menu()))
	var sb := _button(T.t("sound_off") if Settings.muted else T.t("sound_on"), Callable())
	sb.pressed.connect(func():
		Settings.muted = not Settings.muted
		Settings.save()
		sfx.drone(not Settings.muted)
		sb.text = T.t("sound_off") if Settings.muted else T.t("sound_on"))
	col.add_child(sb)
	col.add_child(_button(T.t("how_title"), _open_how))
	col.add_child(_button(T.t("credits"), func():
		var cp := _modal(Color(0, 0, 0, 0.9))
		var cc := _center_col(cp)
		var l := _label(T.t("credits_body"), 26, Color(0.9, 0.86, 0.78))
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		cc.add_child(l)
		cc.add_child(_button(T.t("close"), _close_modal))))
	col.add_child(_button(T.t("quit_title"), func():
		if not g.dead:
			Settings.save_game(g.to_dict())
		_close_modal()
		_show_title()))


func _open_dead(why: String) -> void:
	var p := _modal(Color(0.12, 0.0, 0.0, 0.85))
	var col := _center_col(p)
	var t := _label(T.t("dead_" + why), 44, Color(0.95, 0.75, 0.7))
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	col.add_child(t)
	var s := _label(T.t("dead_sub"), 26, Color(0.75, 0.6, 0.55))
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(s)
	col.add_child(_button(T.t("retry"), func():
		_close_modal()
		g.retry()
		Settings.save_game(g.to_dict())))
	col.add_child(_button(T.t("quit_title"), func():
		_close_modal()
		Settings.save_game(g.checkpoint)
		_show_title()))


func _open_clock() -> void:
	var p := _modal(Color(0, 0, 0, 0.8))
	var col := _center_col(p, 600)
	var t := _label(T.t("clock_title"), 32, GOLD)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	col.add_child(t)
	var hm := [11, 55]
	var face := Control.new()
	face.custom_minimum_size = Vector2(600, 380)
	face.draw.connect(func():
		var c := face.size / 2
		face.draw_circle(c, 170, Color(0.86, 0.8, 0.66))
		face.draw_arc(c, 170, 0, TAU, 64, GOLD, 8)
		for k in 12:
			var d := Vector2.UP.rotated(k * TAU / 12)
			face.draw_line(c + d * 140, c + d * 160, INK, 6 if k % 3 == 0 else 3)
		var hang: float = TAU * (hm[0] % 12 + hm[1] / 60.0) / 12.0
		var mang: float = TAU * hm[1] / 60.0
		face.draw_line(c, c + Vector2.UP.rotated(hang) * 90, INK, 10)
		face.draw_line(c, c + Vector2.UP.rotated(mang) * 135, INK, 6)
		face.draw_circle(c, 12, GOLD)
		face.draw_string(get_theme_default_font(), Vector2(0, c.y + 80), "%d:%02d" % [hm[0], hm[1]], HORIZONTAL_ALIGNMENT_CENTER, face.size.x, 34, INK))
	col.add_child(face)
	for row_def in [["hour", 0, 1, 12], ["minute", 1, 5, 60]]:
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 14)
		var minus := _button("−", Callable())
		minus.custom_minimum_size = Vector2(150, 96)
		var lab := _label(T.t(row_def[0]), 30, Color(0.9, 0.86, 0.78))
		lab.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		lab.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		var plus := _button("+", Callable())
		plus.custom_minimum_size = Vector2(150, 96)
		var idx: int = row_def[1]
		var stepv: int = row_def[2]
		var mod: int = row_def[3]
		var bump := func(dir: int):
			sfx.play("tick")
			if idx == 0:
				hm[0] = (hm[0] - 1 + dir + 12) % 12 + 1
			else:
				hm[1] = (hm[1] + dir * stepv + mod) % mod
			face.queue_redraw()
		minus.pressed.connect(bump.bind(-1))
		plus.pressed.connect(bump.bind(1))
		row.add_child(minus)
		row.add_child(lab)
		row.add_child(plus)
		col.add_child(row)
	col.add_child(_button(T.t("clock_set"), func():
		_close_modal()
		g.set_clock(hm[0], hm[1])))
	col.add_child(_button(T.t("close"), _close_modal))


# --- widgets ----------------------------------------------------------------------

func _label(text: String, fs: int, col: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", fs)
	l.add_theme_color_override("font_color", col)
	return l


func _button(text: String, f: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size.y = 96
	b.focus_mode = Control.FOCUS_NONE
	if f.is_valid():
		b.pressed.connect(func():
			sfx.play("tap")
			f.call())
	return b


func _box(bg: Color, border: Color, bw: int, pad: int) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(bw)
	s.set_corner_radius_all(6)
	s.set_content_margin_all(pad)
	return s


func _make_theme() -> Theme:
	var th := Theme.new()
	th.default_font_size = 28
	th.set_stylebox("normal", "Button", _box(Color(0.16, 0.1, 0.07), GOLD.darkened(0.25), 2, 12))
	th.set_stylebox("hover", "Button", _box(Color(0.22, 0.14, 0.09), GOLD, 2, 12))
	th.set_stylebox("pressed", "Button", _box(Color(0.32, 0.2, 0.1), GOLD, 3, 12))
	th.set_stylebox("disabled", "Button", _box(Color(0.08, 0.06, 0.05), Color(0.25, 0.2, 0.15), 2, 12))
	th.set_color("font_color", "Button", Color(0.95, 0.9, 0.8))
	th.set_color("font_disabled_color", "Button", Color(0.4, 0.36, 0.3))
	th.set_font_size("font_size", "Button", 28)
	return th
