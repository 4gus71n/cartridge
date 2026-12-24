extends Control
## Minefield: menu, game screen and result overlay, all built in code so the
## UI is styled from one place (_build_theme). Look: games/DESIGN.md (8-bit console).

const DIFFICULTIES := [
	{"id": "easy", "name": "EASY", "w": 9, "h": 9, "m": 10},
	{"id": "medium", "name": "MEDIUM", "w": 10, "h": 14, "m": 24},
	{"id": "hard", "name": "HARD", "w": 12, "h": 20, "m": 44},
]
const FONT_PATH := "res://cartridge-pixel.ttf"
# Sizes are base-viewport px (720 wide ≈ 2× CSS px on a phone), multiples of 8.
const LABEL := 32
const VALUE := 48
const TITLE := 64

var board: MineBoard
var difficulty: Dictionary = DIFFICULTIES[0]
var flag_mode := false
var elapsed := 0.0
var running := false
var generating := false
var rng := RandomNumberGenerator.new()

var _menu: Control
var _game: Control
var _overlay: Control
var _view: BoardView
var _mines_label: Label
var _time_label: Label
var _status_label: Label
var _mode_button: Button
var _sfx := Sfx.new()


func _ready() -> void:
	rng.randomize()
	theme = _build_theme()
	add_child(_sfx)
	var bg := ColorRect.new()
	bg.color = Pal.BLACK
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	_show_menu()


func _process(delta: float) -> void:
	if running:
		elapsed += delta
		_time_label.text = Settings.format_time(elapsed)


# --- menu ---------------------------------------------------------------

func _show_menu() -> void:
	_clear_screens()
	_menu = _margin()
	add_child(_menu)
	var box := VBoxContainer.new()
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 24)
	_menu.add_child(box)

	var icon := _label(Pal.ICON_MINE, 96, Pal.WHITE)
	box.add_child(icon)
	var title := _label(tr("TITLE"), TITLE, Pal.WHITE)
	title.add_theme_color_override("font_shadow_color", Pal.ACCENT)
	title.add_theme_constant_override("shadow_offset_x", 8)
	title.add_theme_constant_override("shadow_offset_y", 8)
	box.add_child(title)
	var sub := _label(tr("SUBTITLE"), LABEL, Pal.SILVER)
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(sub)
	box.add_child(_spacer(16))

	for d in DIFFICULTIES:
		var button := _button("", true)
		button.custom_minimum_size = Vector2(0, 152)
		var best = Settings.best_times.get(d.id)
		var best_text: String = tr("NO_BEST") if best == null else tr("BEST") % Settings.format_time(best)
		button.text = "%s\n%s\n%s" % [tr(d.name), tr("BOARD_INFO") % [d.w, d.h, d.m], best_text]
		button.pressed.connect(_start.bind(d))
		box.add_child(button)

	box.add_child(_spacer(8))
	var how := _label(tr("HOW_TO"), LABEL, Pal.SILVER)
	how.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(how)

	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 32)
	box.add_child(row)
	var lang := _button(tr("LANGUAGE"), true)
	lang.custom_minimum_size = Vector2(280, 88)
	lang.pressed.connect(func() -> void:
		Settings.set_language("en" if Settings.language == "es" else "es")
		_show_menu())
	row.add_child(lang)
	row.add_child(_sound_button())


# --- game ---------------------------------------------------------------

func _start(d: Dictionary) -> void:
	difficulty = d
	board = MineBoard.new(d.w, d.h, d.m)
	elapsed = 0.0
	running = false
	flag_mode = false
	_clear_screens()
	_game = _margin()
	add_child(_game)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 16)
	_game.add_child(box)

	var hud := HBoxContainer.new()
	box.add_child(hud)
	_mines_label = _hud_item(hud, Pal.ICON_MINE + " " + tr("MINES"), HORIZONTAL_ALIGNMENT_LEFT)
	var level := _hud_item(hud, tr("LEVEL"), HORIZONTAL_ALIGNMENT_CENTER)
	level.text = tr(d.name)
	level.add_theme_font_size_override("font_size", LABEL)
	level.custom_minimum_size.y = VALUE
	_time_label = _hud_item(hud, tr("TIME_LABEL"), HORIZONTAL_ALIGNMENT_RIGHT)
	_time_label.text = "0:00"

	_status_label = _label(tr("FIRST_TAP"), LABEL, Pal.SILVER)
	box.add_child(_status_label)

	_view = BoardView.new()
	_view.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_view.cell_tapped.connect(_on_tap)
	_view.cell_long_pressed.connect(_on_long_press)
	box.add_child(_view)
	_view.set_board(board)

	var bar := HBoxContainer.new()
	bar.add_theme_constant_override("separation", 24)
	box.add_child(bar)
	var menu := _button(Pal.ICON_MENU, true)
	menu.add_theme_font_size_override("font_size", 64)
	menu.custom_minimum_size = Vector2(112, 96)
	menu.pressed.connect(_show_menu)
	bar.add_child(menu)
	_mode_button = _button(tr("MODE_DIG"), true)
	_mode_button.custom_minimum_size = Vector2(0, 96)
	_mode_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_mode_button.pressed.connect(func() -> void:
		flag_mode = not flag_mode
		_sfx.play("tap")
		_style_mode_button())
	bar.add_child(_mode_button)
	var restart := _button(Pal.ICON_RESTART, true)
	restart.add_theme_font_size_override("font_size", 64)
	restart.custom_minimum_size = Vector2(112, 96)
	restart.pressed.connect(func() -> void: _start(difficulty))
	bar.add_child(restart)
	bar.add_child(_sound_button())
	_update_hud()


func _style_mode_button() -> void:
	_mode_button.text = (Pal.ICON_FLAG + " " + tr("MODE_FLAG")) if flag_mode else tr("MODE_DIG")
	if flag_mode:
		for state in ["normal", "hover", "focus"]:
			_mode_button.add_theme_stylebox_override(state, PixelBox.new(Pal.RED, Pal.ACCENT, 6))
		_mode_button.add_theme_stylebox_override("pressed", PixelBox.new(Pal.RED, Pal.ACCENT, 6, Color.TRANSPARENT, 0, 4))
		for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
			_mode_button.add_theme_color_override(c, Pal.WHITE)
	else:
		for state in ["normal", "hover", "focus", "pressed"]:
			_mode_button.remove_theme_stylebox_override(state)
		for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
			_mode_button.remove_theme_color_override(c)


func _on_tap(cell: int) -> void:
	if generating:
		return
	if board.state == MineBoard.State.READY:
		await _first_reveal(cell)
		return
	if board.state != MineBoard.State.PLAYING:
		return
	if board.revealed[cell]:
		_reveal(board.chord(cell))
	elif flag_mode:
		_flag(cell)
		return
	else:
		_reveal(board.reveal(cell))
	_after_move()


func _on_long_press(cell: int) -> void:
	if generating or board.state != MineBoard.State.PLAYING:
		return
	if board.revealed[cell]:
		_reveal(board.chord(cell))
		_after_move()
	else:
		_flag(cell)


func _reveal(cells: PackedInt32Array) -> void:
	if cells.is_empty():
		return
	_view.animate_reveal(cells)
	if board.state != MineBoard.State.LOST:
		_sfx.play("cascade" if cells.size() > 1 else "dig")


func _flag(cell: int) -> void:
	if board.toggle_flag(cell):
		Input.vibrate_handheld(25)
		_sfx.play("flag" if board.flagged[cell] else "unflag")
		_view.flag_pop(cell)
		_update_hud()
		_view.queue_redraw()


## First tap: build a no-guess board around it. Work is split across frames
## so the page stays responsive on slow phones (web builds have no threads).
func _first_reveal(cell: int) -> void:
	generating = true
	_status_label.text = tr("GENERATING")
	# Let the "generating" label paint before the CPU-heavy search starts.
	await get_tree().process_frame
	var found := false
	var attempts := 0
	# Time-budgeted: ~12 ms of attempts per frame keeps slow WebViews responsive.
	while attempts < 750 and not found:
		var frame_start := Time.get_ticks_msec()
		while attempts < 750 and Time.get_ticks_msec() - frame_start < 12:
			attempts += 1
			if board.generate(cell, rng, true, 1):
				found = true
				break
		if not found:
			await get_tree().process_frame
	if not found:
		push_warning("no-guess board not found; using last layout")
	generating = false
	_status_label.text = ""
	running = true
	_reveal(board.reveal(cell))
	_after_move()


func _after_move() -> void:
	_update_hud()
	if board.state == MineBoard.State.WON or board.state == MineBoard.State.LOST:
		running = false
		var won := board.state == MineBoard.State.WON
		Input.vibrate_handheld(60 if won else 200)
		if won:
			_sfx.play("win")
			_view.celebrate()
		else:
			_sfx.play("boom")
			_view.explode(board.exploded)
		_view.queue_redraw()
		get_tree().create_timer(0.4 if won else 0.9).timeout.connect(_show_result)


func _update_hud() -> void:
	_mines_label.text = str(board.mines_left())


func _show_result() -> void:
	if not is_instance_valid(_game):
		return
	if _overlay:
		_overlay.queue_free()
	var won := board.state == MineBoard.State.WON
	var record := won and Settings.submit_time(difficulty.id, elapsed)
	_overlay = Control.new()
	_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_overlay)
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.72)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.add_child(center)
	var box := VBoxContainer.new()
	box.custom_minimum_size = Vector2(520, 0)
	box.add_theme_constant_override("separation", 32)
	center.add_child(box)
	var head := _label((Pal.ICON_CHECK if won else Pal.ICON_MINE) + " " + (tr("WON") if won else tr("LOST")),
		TITLE, Pal.ACCENT)
	head.add_theme_color_override("font_shadow_color", Pal.BLACK)
	head.add_theme_constant_override("shadow_offset_x", 8)
	head.add_theme_constant_override("shadow_offset_y", 8)
	box.add_child(head)
	if won:
		box.add_child(_label(tr("TIME") % Settings.format_time(elapsed), LABEL, Pal.WHITE))
		if record:
			var best := _label(Pal.ICON_CHECK + " " + tr("NEW_BEST"), LABEL, Pal.GOLD)
			box.add_child(best)
			_blink(best)
	var again := _button(Pal.ICON_RESTART + " " + tr("PLAY_AGAIN"), false)
	again.custom_minimum_size = Vector2(0, 104)
	again.pressed.connect(func() -> void: _start(difficulty))
	box.add_child(again)
	var menu := _button(Pal.ICON_MENU + " " + tr("MENU"), true)
	menu.custom_minimum_size = Vector2(0, 96)
	menu.pressed.connect(_show_menu)
	box.add_child(menu)
	# Snappy pop-in (stepped, no easing blur).
	box.pivot_offset = Vector2(260, 160)
	box.scale = Vector2(0.8, 0.8)
	create_tween().tween_property(box, "scale", Vector2.ONE, 0.15).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


# --- helpers ------------------------------------------------------------

func _clear_screens() -> void:
	for node in [_menu, _game, _overlay]:
		if is_instance_valid(node):
			node.queue_free()
	_menu = null
	_game = null
	_overlay = null


func _margin() -> MarginContainer:
	var m := MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	m.add_theme_constant_override("margin_left", 24)
	m.add_theme_constant_override("margin_right", 24)
	m.add_theme_constant_override("margin_top", 40)
	m.add_theme_constant_override("margin_bottom", 32)
	return m


func _label(text: String, font_size: int, color: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.add_theme_font_size_override("font_size", font_size)
	l.add_theme_color_override("font_color", color)
	return l


## HUD column: small grey label over a big white value (pixel.css `.hud`). Returns the value label.
func _hud_item(parent: Control, caption: String, align: HorizontalAlignment) -> Label:
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation", 8)
	parent.add_child(col)
	var cap := _label(caption, LABEL, Pal.SILVER)
	cap.horizontal_alignment = align
	col.add_child(cap)
	var value := _label("", VALUE, Pal.WHITE)
	value.horizontal_alignment = align
	col.add_child(value)
	return value


func _spacer(h: int) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(0, h)
	return c


func _blink(node: CanvasItem) -> void:
	var tw := node.create_tween().set_loops()
	tw.tween_callback(func() -> void: node.visible = false).set_delay(0.5)
	tw.tween_callback(func() -> void: node.visible = true).set_delay(0.5)


## White `.btn`, or black `.btn.ghost` with a white border.
func _button(text: String, ghost: bool) -> Button:
	var b := Button.new()
	b.text = text
	b.theme_type_variation = "GhostButton" if ghost else &""
	b.custom_minimum_size = Vector2(0, 88)
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	b.pressed.connect(func() -> void: _sfx.play("tap"))
	return b


func _sound_button() -> Button:
	var b := _button(Pal.ICON_SOUND_OFF if Settings.muted else Pal.ICON_SOUND_ON, true)
	b.add_theme_font_size_override("font_size", 64)
	b.custom_minimum_size = Vector2(112, 96)
	b.pressed.connect(func() -> void:
		Settings.muted = not Settings.muted
		Settings.save()
		b.text = Pal.ICON_SOUND_OFF if Settings.muted else Pal.ICON_SOUND_ON)
	return b


func _build_theme() -> Theme:
	var t := Theme.new()
	var font: FontFile = load(FONT_PATH)
	font.antialiasing = TextServer.FONT_ANTIALIASING_NONE
	font.hinting = TextServer.HINTING_NONE
	font.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED
	font.generate_mipmaps = false
	font.multichannel_signed_distance_field = false
	t.default_font = font
	t.default_font_size = LABEL
	# .btn: white face, black text, accent shadow; .btn.ghost: black face, white border.
	_button_styles(t, "Button", Pal.WHITE, Pal.BLACK, Color.TRANSPARENT, 0, 6)
	t.set_type_variation("GhostButton", "Button")
	_button_styles(t, "GhostButton", Pal.BLACK, Pal.WHITE, Pal.WHITE, 4, 6)
	return t


func _button_styles(t: Theme, type: String, face: Color, ink: Color, border: Color, bw: int, off: int) -> void:
	var normal := PixelBox.new(face, Pal.ACCENT, off, border, bw)
	var pressed := PixelBox.new(face, Pal.ACCENT, off, border, bw, 4)
	t.set_stylebox("normal", type, normal)
	t.set_stylebox("hover", type, normal)
	t.set_stylebox("focus", type, StyleBoxEmpty.new())
	t.set_stylebox("pressed", type, pressed)
	t.set_stylebox("hover_pressed", type, pressed)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color", "font_focus_color"]:
		t.set_color(c, type, ink)
