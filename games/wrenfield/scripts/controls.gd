class_name WrenControls
extends Control
## Multi-touch game pad drawn in code: tank stick (left), action button, mood
## tabs, bag + menu. Handles raw touches by index so the stick and a button can
## be held together. Mouse works through Godot's touch-from-mouse emulation.

signal mood_pressed(i: int)
signal action_pressed
signal bag_pressed
signal menu_pressed

const H := 440.0
const STICK_C := Vector2(178, 268)
const STICK_R := 128.0
const ACT_C := Vector2(574, 246)
const ACT_R := 96.0
const TAB_Y := 14.0
const TAB_H := 92.0
const BAG := Rect2(440, 362, 124, 66)
const MENU := Rect2(580, 362, 128, 66)

var stick := Vector2.ZERO
var mood := 0
var enabled := true
var act_label := "SEARCH"
var mood_names: Array = ["", "", "", ""]
var bag_label := "BAG"
var _stick_touch := -1
var _act_flash := 0.0
var _font: Font


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_font = get_theme_default_font()


func _process(dt: float) -> void:
	if _act_flash > 0.0:
		_act_flash = maxf(_act_flash - dt * 4.0, 0.0)
	queue_redraw()


func release_all() -> void:
	_stick_touch = -1
	stick = Vector2.ZERO


func _input(ev: InputEvent) -> void:
	if not is_visible_in_tree() or not enabled:
		if _stick_touch != -1:
			release_all()
		return
	if ev is InputEventScreenTouch:
		var p := _local(ev.position)
		if ev.pressed:
			if p.y < 0:
				return
			if p.y > TAB_Y and p.y < TAB_Y + TAB_H:
				var i := clampi(int((p.x - 12) / 174.0), 0, 3)
				mood_pressed.emit(i)
			elif p.distance_to(ACT_C) < ACT_R + 30:
				_act_flash = 1.0
				action_pressed.emit()
			elif BAG.grow(10).has_point(p):
				bag_pressed.emit()
			elif MENU.grow(10).has_point(p):
				menu_pressed.emit()
			elif p.x < 380 and _stick_touch == -1:
				_stick_touch = ev.index
				_set_stick(p)
			get_viewport().set_input_as_handled()
		elif ev.index == _stick_touch:
			release_all()
	elif ev is InputEventScreenDrag and ev.index == _stick_touch:
		_set_stick(_local(ev.position))
		get_viewport().set_input_as_handled()


func _local(screen: Vector2) -> Vector2:
	return get_global_transform_with_canvas().affine_inverse() * screen


func _set_stick(p: Vector2) -> void:
	var v := (p - STICK_C) / STICK_R
	stick = v.limit_length(1.0)


## (forward, turn) for WrenGame.step, with a dead zone and snapping so tank
## controls feel digital like a d-pad but still allow arcs.
func axes() -> Vector2:
	var fwd := -stick.y
	var turn := stick.x
	fwd = 0.0 if absf(fwd) < 0.25 else signf(fwd) * clampf((absf(fwd) - 0.1) / 0.6, 0.0, 1.0)
	turn = 0.0 if absf(turn) < 0.3 else signf(turn) * clampf((absf(turn) - 0.15) / 0.6, 0.0, 1.0)
	return Vector2(fwd, turn)


func _draw() -> void:
	var w := size.x
	draw_rect(Rect2(0, 0, w, H), Color(0.06, 0.05, 0.05))
	draw_rect(Rect2(0, 0, w, 3), Color(0.35, 0.26, 0.14))
	# mood tabs
	for i in 4:
		var r := Rect2(12 + i * 174, TAB_Y, 166, TAB_H)
		var col: Color = WrenView.MOOD_COLORS[i]
		var on := i == mood
		draw_rect(r, col.darkened(0.55) if on else Color(0.12, 0.1, 0.1))
		draw_rect(r, col if on else col.darkened(0.6), false, 3.0 if on else 2.0)
		_icon(i, r.position + Vector2(r.size.x / 2, 34), col if on else col.darkened(0.4))
		draw_string(_font, Vector2(r.position.x, r.position.y + 80), mood_names[i], HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 22,
			Color(1, 1, 1) if on else Color(0.6, 0.58, 0.55))
	# stick
	draw_circle(STICK_C, STICK_R, Color(0.14, 0.12, 0.11))
	draw_arc(STICK_C, STICK_R, 0, TAU, 48, Color(0.35, 0.28, 0.2), 3.0)
	for a in 4:
		var dir := Vector2.UP.rotated(a * PI / 2)
		var tip := STICK_C + dir * (STICK_R - 22)
		draw_colored_polygon(PackedVector2Array([tip + dir * 14, tip - dir * 6 + dir.orthogonal() * 14, tip - dir * 6 - dir.orthogonal() * 14]), Color(0.45, 0.38, 0.3))
	var knob := STICK_C + stick * STICK_R * 0.7
	draw_circle(knob, 54, Color(0.4, 0.33, 0.25) if _stick_touch != -1 else Color(0.3, 0.25, 0.2))
	draw_arc(knob, 54, 0, TAU, 32, Color(0.6, 0.5, 0.36), 3.0)
	# action
	var ac: Color = WrenView.MOOD_COLORS[mood]
	draw_circle(ACT_C, ACT_R, ac.darkened(0.6).lerp(ac, _act_flash * 0.6))
	draw_arc(ACT_C, ACT_R, 0, TAU, 48, ac, 4.0)
	draw_string(_font, ACT_C + Vector2(-ACT_R, 12), act_label, HORIZONTAL_ALIGNMENT_CENTER, ACT_R * 2, 32, Color.WHITE)
	# bag + menu
	for pair in [[BAG, bag_label], [MENU, "MENU"]]:
		var r: Rect2 = pair[0]
		draw_rect(r, Color(0.16, 0.13, 0.11))
		draw_rect(r, Color(0.45, 0.36, 0.24), false, 2.0)
		draw_string(_font, Vector2(r.position.x, r.position.y + 44), pair[1], HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 26, Color(0.92, 0.88, 0.8))


func _icon(i: int, c: Vector2, col: Color) -> void:
	match i:
		0: # eye
			draw_arc(c, 18, PI * 0.15, PI * 0.85, 12, col, 3.0)
			draw_arc(c, 18, PI * 1.15, PI * 1.85, 12, col, 3.0)
			draw_circle(c, 7, col)
		1: # running chevrons
			for k in 2:
				var o := c + Vector2(-8 + k * 14, 0)
				draw_polyline(PackedVector2Array([o + Vector2(-8, -14), o + Vector2(6, 0), o + Vector2(-8, 14)]), col, 4.0)
		2: # fist / star burst
			for k in 8:
				var d := Vector2.RIGHT.rotated(k * PI / 4)
				draw_line(c + d * 6, c + d * (20 if k % 2 == 0 else 13), col, 3.0)
		3: # ear-ish: footprints
			draw_circle(c + Vector2(-8, 6), 6, col)
			draw_circle(c + Vector2(8, -6), 6, col)
			draw_circle(c + Vector2(-8, -4), 2.5, col)
			draw_circle(c + Vector2(8, -16), 2.5, col)
