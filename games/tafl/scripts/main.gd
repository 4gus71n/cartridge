extends Control
## Tafl: menu, game screen, rules and result overlays, all built in code.

const BG := Color("#0e1116")
const PANEL := Color("#1a212b")
const PANEL_HI := Color("#2a3442")
const ACCENT := Color("#e6ad4e")
const TEXT := Color("#ece8df")
const MUTED := Color("#919aa8")
const TWO_PLAYERS := Tafl.DRAW ## Settings.seat value

## Set by tests so the AI answers without waiting for the natural pause.
var min_think_ms := 450

var game: Tafl
var thinking := false
var busy := false ## a move is animating

var _token := 0 ## bumped on every new game/screen change, cancels stale AI work
var _rng := RandomNumberGenerator.new()
var _screen: Control
var _overlay: Control
var _view: BoardView
var _status: Label
var _counts: Label
var _undo: Button
var _hint: Button


func _ready() -> void:
	_rng.randomize()
	theme = _build_theme()
	var bg := ColorRect.new()
	bg.color = BG
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	show_menu()
	if not Settings.seen_rules:
		show_rules()


# --- menu ---------------------------------------------------------------

func show_menu() -> void:
	_token += 1
	_swap_screen()
	var box := _column(12)

	box.add_child(_label(tr("TITLE"), 92, ACCENT))
	box.add_child(_label(tr("SUBTITLE"), 28, MUTED))

	var art := BoardView.new()
	art.custom_minimum_size = Vector2(0, 150) # takes what's left, so 9:16 phones still fit
	art.size_flags_vertical = Control.SIZE_EXPAND_FILL
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_child(art)
	art.set_game(Tafl.new(Settings.variant))

	if not Settings.saved.is_empty():
		var resume := _button(tr("CONTINUE"), 96, true)
		resume.name = "Continue"
		resume.pressed.connect(_resume)
		box.add_child(resume)

	box.add_child(_segmented("BOARD", [["BRANDUBH", "brandubh"], ["TABLUT", "tablut"]], Settings.variant, func(v: String) -> void:
		Settings.variant = v))
	var info := _label(tr("BRANDUBH_INFO" if Settings.variant == "brandubh" else "TABLUT_INFO"), 24, MUTED)
	box.add_child(info)
	box.add_child(_segmented("SIDE", [["ATTACKERS", Tafl.ATTACKERS], ["DEFENDERS", Tafl.DEFENDERS], ["TWO_PLAYERS", TWO_PLAYERS]], Settings.seat, func(v: int) -> void:
		Settings.seat = v))
	if Settings.seat != TWO_PLAYERS:
		box.add_child(_segmented("LEVEL", [["EASY", 0], ["MEDIUM", 1], ["HARD", 2]], Settings.level, func(v: int) -> void:
			Settings.level = v))
		var row: Array = Settings.record.get(Settings.record_key(), [0, 0, 0])
		box.add_child(_label(tr("RECORD") % row, 24, MUTED))

	var play := _button(tr("PLAY"), 112, Settings.saved.is_empty())
	play.name = "Play"
	play.pressed.connect(func() -> void: start_game(Settings.variant, Settings.seat, Settings.level))
	box.add_child(play)

	var links := HBoxContainer.new()
	links.alignment = BoxContainer.ALIGNMENT_CENTER
	links.add_theme_constant_override("separation", 30)
	box.add_child(links)
	var rules := _link(tr("RULES"))
	rules.pressed.connect(show_rules)
	links.add_child(rules)
	var lang := _link(tr("LANGUAGE"))
	lang.pressed.connect(func() -> void:
		Settings.set_language("en" if Settings.language == "es" else "es")
		show_menu())
	links.add_child(lang)


## One labelled row of mutually exclusive buttons. Picking one saves it and
## redraws the menu, which is also what updates the dependent rows.
func _segmented(title: String, options: Array, current: Variant, pick: Callable) -> Control:
	var wrap := VBoxContainer.new()
	wrap.add_theme_constant_override("separation", 6)
	var head := _label(tr(title), 24, MUTED)
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	wrap.add_child(head)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	wrap.add_child(row)
	for o: Array in options:
		var b := _button(tr(o[0]), 88, o[1] == current)
		b.name = str(o[0])
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.pressed.connect(func() -> void:
			pick.call(o[1])
			Settings.save()
			show_menu())
		row.add_child(b)
	return wrap


func show_rules() -> void:
	Settings.seen_rules = true
	Settings.save()
	_close_overlay()
	_overlay = _dim()
	var panel := _panel()
	panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 28)
	_overlay.add_child(panel)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 14)
	panel.add_child(box)
	box.add_child(_label(tr("RULES_TITLE"), 44, ACCENT))
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	box.add_child(scroll)
	var body := VBoxContainer.new()
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 8)
	scroll.add_child(body)
	for part: String in ["GOAL", "MOVE", "CAPTURE", "KING", "END"]:
		var h := _label(tr("RULES_%s_H" % part), 30, ACCENT)
		h.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
		body.add_child(h)
		var t := _label(tr("RULES_" + part), 26, TEXT)
		t.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
		t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		body.add_child(t)
	var ok := _button(tr("OK"), 96, true)
	ok.name = "RulesOk"
	ok.pressed.connect(_close_overlay)
	box.add_child(ok)


# --- game ---------------------------------------------------------------

func start_game(variant: String, seat: int, level: int, moves: Array = []) -> void:
	Settings.variant = variant
	Settings.seat = seat
	Settings.level = level
	game = Tafl.new(variant)
	for m: int in moves:
		game.play(m)
	_token += 1
	thinking = false
	busy = false
	_close_overlay()
	_swap_screen()
	var box := _column(12)

	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 12)
	box.add_child(top)
	var menu := _button(tr("MENU"), 88, false)
	menu.custom_minimum_size.x = 170
	menu.pressed.connect(show_menu)
	top.add_child(menu)
	_counts = _label("", 28, TEXT)
	_counts.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_counts.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	top.add_child(_counts)

	var spring := Control.new()
	spring.size_flags_vertical = Control.SIZE_EXPAND_FILL
	box.add_child(spring)
	_status = _label("", 30, TEXT)
	_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(_status)

	_view = BoardView.new()
	_view.custom_minimum_size = Vector2(0, 672)
	_view.move_requested.connect(_on_move)
	box.add_child(_view)
	_view.set_game(game)

	var spring2 := Control.new()
	spring2.size_flags_vertical = Control.SIZE_EXPAND_FILL
	box.add_child(spring2)

	var bar := HBoxContainer.new()
	bar.add_theme_constant_override("separation", 12)
	box.add_child(bar)
	_undo = _button(tr("UNDO"), 96, false)
	_undo.name = "Undo"
	_undo.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_undo.pressed.connect(_on_undo)
	bar.add_child(_undo)
	_hint = _button(tr("HINT"), 96, false)
	_hint.name = "Hint"
	_hint.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_hint.pressed.connect(_on_hint)
	bar.add_child(_hint)
	_next_turn()


func _resume() -> void:
	var s: Dictionary = Settings.saved
	start_game(s.variant, s.seat, s.level, s.moves)


func _human_turn() -> bool:
	return Settings.seat == TWO_PLAYERS or game.turn == Settings.seat


func _next_turn() -> void:
	if game.result != Tafl.NO_RESULT:
		_refresh_hud()
		_finish()
		return
	_refresh_hud()
	if not _human_turn():
		_ai_turn()


func _refresh_hud() -> void:
	_counts.text = "%s %d · %s %d" % [tr("ATTACKERS"), game.attackers_left, tr("DEFENDERS"), game.defenders_left]
	var mine := _human_turn() and not thinking and not busy and game.result == Tafl.NO_RESULT
	_view.interactive = mine
	_hint.disabled = not mine
	_undo.disabled = not mine or game.history.size() < _undo_plies()
	var color := TEXT
	if game.result != Tafl.NO_RESULT:
		_status.text = ""
	elif thinking:
		_status.text = tr("THINKING")
		color = MUTED
	elif Settings.seat == TWO_PLAYERS:
		_status.text = tr("TURN_ATTACKERS" if game.turn == Tafl.ATTACKERS else "TURN_DEFENDERS")
	elif game.turn == Tafl.ATTACKERS and game.open_routes() > 0:
		_status.text = tr("KING_OPEN")
		color = BoardView.THREAT
	else:
		_status.text = tr("YOUR_TURN_ATT" if game.turn == Tafl.ATTACKERS else "YOUR_TURN_DEF")
	_status.add_theme_color_override("font_color", color)


func _undo_plies() -> int:
	return 1 if Settings.seat == TWO_PLAYERS else 2


func _on_move(m: int) -> void:
	await _play(m)


func _play(m: int) -> void:
	var token := _token
	busy = true
	var captured := game.play(m)
	_save_progress()
	_refresh_hud()
	await _view.animate(m, captured)
	if token != _token:
		return
	busy = false
	_next_turn()


func _ai_turn() -> void:
	var token := _token
	thinking = true
	_refresh_hud()
	await get_tree().process_frame # let the status paint
	if token != _token:
		return
	var started := Time.get_ticks_msec()
	var m := await _think(Settings.level, token)
	if token != _token:
		return
	while Time.get_ticks_msec() - started < min_think_ms:
		await get_tree().process_frame
		if token != _token:
			return
	thinking = false
	await _play(m)


func _think(level: int, token: int) -> int:
	var ai := TaflAI.new()
	ai.begin(game, level, _rng)
	while not ai.step(10):
		await get_tree().process_frame
		if token != _token:
			return -1
	return ai.best


func _on_hint() -> void:
	var token := _token
	thinking = true
	_refresh_hud()
	await get_tree().process_frame
	if token != _token:
		return
	var m := await _think(1, token)
	if token != _token:
		return
	thinking = false
	_refresh_hud()
	_view.clear_selection()
	_view.hint_move = m
	_view.queue_redraw()


func _on_undo() -> void:
	for i in _undo_plies():
		game.undo()
	_save_progress()
	_view.refresh()
	_refresh_hud()


func _save_progress() -> void:
	Settings.saved = {} if game.result != Tafl.NO_RESULT else {
		"variant": game.variant, "seat": Settings.seat, "level": Settings.level, "moves": game.moves_played()}
	Settings.save()


func _finish() -> void:
	_view.interactive = false
	var title := tr("DRAW")
	var outcome := 2
	if game.result != Tafl.DRAW:
		if Settings.seat == TWO_PLAYERS:
			title = tr("ATTACKERS_WIN" if game.result == Tafl.ATTACKERS else "DEFENDERS_WIN")
		else:
			outcome = 0 if game.result == Tafl.DEFENDERS == (Settings.seat == Tafl.DEFENDERS) else 1
			title = tr("YOU_WIN" if outcome == 0 else "YOU_LOSE")
	if Settings.seat != TWO_PLAYERS:
		Settings.add_result(outcome)
	var token := _token
	await get_tree().create_timer(0.5).timeout # let the final position be seen
	if token != _token:
		return
	_close_overlay()
	_overlay = _dim()
	var panel := _panel()
	panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	panel.custom_minimum_size = Vector2(600, 0)
	panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	panel.grow_vertical = Control.GROW_DIRECTION_BOTH
	_overlay.add_child(panel)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 18)
	panel.add_child(box)
	box.add_child(_label(title, 60, ACCENT))
	var why := _label(tr("WHY_" + game.reason.to_upper()), 28, TEXT)
	why.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(why)
	var again := _button(tr("NEW_GAME"), 104, true)
	again.name = "NewGame"
	again.pressed.connect(func() -> void: start_game(game.variant, Settings.seat, Settings.level))
	box.add_child(again)
	var menu := _button(tr("MENU"), 96, false)
	menu.name = "ResultMenu"
	menu.pressed.connect(func() -> void:
		_close_overlay()
		show_menu())
	box.add_child(menu)
	panel.modulate.a = 0.0
	create_tween().tween_property(panel, "modulate:a", 1.0, 0.2)


# --- ui helpers ----------------------------------------------------------

func _swap_screen() -> void:
	if _screen != null:
		_screen.queue_free()
	_screen = MarginContainer.new()
	_screen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side: String in ["left", "right"]:
		_screen.add_theme_constant_override("margin_" + side, 24)
	for side: String in ["top", "bottom"]:
		_screen.add_theme_constant_override("margin_" + side, 36)
	add_child(_screen)
	if _overlay != null:
		move_child(_overlay, -1)


func _column(gap: int) -> VBoxContainer:
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", gap)
	_screen.add_child(box)
	return box


func _close_overlay() -> void:
	if _overlay != null:
		_overlay.queue_free()
		_overlay = null


func _dim() -> Control:
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.72)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	return dim


func _panel() -> PanelContainer:
	var p := PanelContainer.new()
	var s := _box(PANEL, 22)
	s.content_margin_left = 26
	s.content_margin_right = 26
	s.content_margin_top = 26
	s.content_margin_bottom = 26
	p.add_theme_stylebox_override("panel", s)
	return p


func _label(text: String, font_size: int, color: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.add_theme_font_size_override("font_size", font_size)
	l.add_theme_color_override("font_color", color)
	return l


func _button(text: String, height: int, primary: bool) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(0, height)
	b.clip_text = false
	if primary:
		b.add_theme_stylebox_override("normal", _box(ACCENT, 16))
		b.add_theme_stylebox_override("hover", _box(ACCENT.lightened(0.1), 16))
		b.add_theme_stylebox_override("pressed", _box(ACCENT.darkened(0.15), 16))
		for c: String in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
			b.add_theme_color_override(c, BG)
	return b


func _link(text: String) -> Button:
	var b := Button.new()
	b.text = text
	b.flat = true
	b.custom_minimum_size = Vector2(0, 88)
	b.add_theme_color_override("font_color", ACCENT)
	return b


func _box(color: Color, radius: int) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = color
	s.set_corner_radius_all(radius)
	s.content_margin_left = 12
	s.content_margin_right = 12
	return s


func _build_theme() -> Theme:
	var t := Theme.new()
	t.default_font_size = 28
	t.set_stylebox("normal", "Button", _box(PANEL, 16))
	t.set_stylebox("hover", "Button", _box(PANEL_HI, 16))
	t.set_stylebox("pressed", "Button", _box(PANEL_HI, 16))
	t.set_stylebox("disabled", "Button", _box(Color(PANEL, 0.5), 16))
	t.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	t.set_color("font_color", "Button", TEXT)
	t.set_color("font_hover_color", "Button", TEXT)
	t.set_color("font_pressed_color", "Button", TEXT)
	t.set_color("font_focus_color", "Button", TEXT)
	t.set_color("font_disabled_color", "Button", Color(MUTED, 0.5))
	return t
