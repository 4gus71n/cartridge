class_name BoardView
extends Control
## Draws the board and pieces, handles tap and drag, animates moves.

signal move_requested(move: int)

const CELL_A := Color("#1d242e")
const CELL_B := Color("#232c38")
const LINE := Color("#0c0f14")
const GOLD := Color("#e6ad4e")
const THREAT := Color("#ff5a4f")
const ATT_FILL := Color("#7c2d2a")
const ATT_RIM := Color("#c2564c")
const DEF_FILL := Color("#d9d2c1")
const DEF_RIM := Color("#fff8e6")

const SLIDE_TIME := 0.16

var game: Tafl
var interactive := false
var hint_move := -1

var _selected := -1
var _targets := {} ## cell -> would capture
var _press_cell := -1
var _dragging := false
var _drag_pos := Vector2.ZERO
var _was_selected := false
var _hidden_cell := -1 ## piece drawn by the slide instead of its cell
var _slide_piece := 0
var _slide_pos := Vector2.ZERO
var _ghosts: Array = [] ## [cell, piece, alpha]
var _last := -1


func set_game(g: Tafl) -> void:
	game = g
	clear_selection()
	_last = g.history.back().m if not g.history.is_empty() else -1
	queue_redraw()


func clear_selection() -> void:
	_selected = -1
	_targets = {}
	_dragging = false
	hint_move = -1
	queue_redraw()


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED:
		queue_redraw()


func _cell_px() -> float:
	return minf(size.x, size.y) / game.n


func _origin() -> Vector2:
	return (size - Vector2.ONE * _cell_px() * game.n) * 0.5


func _center(cell: int) -> Vector2:
	var s := _cell_px()
	return _origin() + (Vector2(cell % game.n, cell / game.n) + Vector2(0.5, 0.5)) * s


func _cell_at(pos: Vector2) -> int:
	var p := ((pos - _origin()) / _cell_px()).floor()
	if p.x < 0 or p.y < 0 or p.x >= game.n or p.y >= game.n:
		return -1
	return int(p.y) * game.n + int(p.x)


func _select(cell: int) -> void:
	_selected = cell
	_targets = {}
	hint_move = -1
	for m in game.moves_from(cell):
		_targets[m % 100] = game.would_capture(m)
	queue_redraw()


## Tapping beside a dot still counts: Tablut cells are under the 88 px target.
func _nearest_target(pos: Vector2) -> int:
	var best := -1
	var best_d := _cell_px() * 0.8
	for c: int in _targets:
		var d := pos.distance_to(_center(c))
		if d < best_d:
			best_d = d
			best = c
	return best


func _gui_input(event: InputEvent) -> void:
	if not interactive or game == null:
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		accept_event()
		if event.pressed:
			_press(event.position)
		else:
			_release(event.position)
	elif event is InputEventMouseMotion and _press_cell >= 0 and _selected >= 0:
		if _dragging or event.position.distance_to(_center(_press_cell)) > _cell_px() * 0.6:
			_dragging = true
			_drag_pos = event.position
			queue_redraw()


func _press(pos: Vector2) -> void:
	var cell := _cell_at(pos)
	_press_cell = -1
	if cell < 0:
		return
	var own := game.cells[cell] != Tafl.EMPTY and Tafl.side_of(game.cells[cell]) == game.turn
	if own:
		_was_selected = cell == _selected
		_press_cell = cell
		_select(cell)


func _release(pos: Vector2) -> void:
	var dragged := _dragging
	_dragging = false
	var was_press := _press_cell
	_press_cell = -1
	queue_redraw()
	if _selected < 0:
		return
	if was_press >= 0 and not dragged:
		if _was_selected:
			clear_selection() # second tap on the same piece deselects
		return
	var to := _nearest_target(pos)
	if to >= 0:
		var m := Tafl.move_of(_selected, to)
		clear_selection()
		move_requested.emit(m)
	elif not dragged:
		clear_selection()


## Slides a move already applied to `game` and fades its captures.
func animate(m: int, captured: Array) -> void:
	var from := m / 100
	var to := m % 100
	_last = m
	_hidden_cell = to
	_slide_piece = game.cells[to]
	_slide_pos = _center(from)
	_ghosts = []
	for c: Array in captured:
		_ghosts.append([c[0], c[1], 1.0])
	var tw := create_tween()
	tw.tween_method(func(p: Vector2) -> void:
		_slide_pos = p
		queue_redraw(), _center(from), _center(to), SLIDE_TIME).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	await tw.finished
	_hidden_cell = -1
	if not _ghosts.is_empty():
		var fade := create_tween()
		fade.tween_method(func(a: float) -> void:
			for g: Array in _ghosts:
				g[2] = a
			queue_redraw(), 1.0, 0.0, 0.22)
		await fade.finished
		_ghosts = []
	queue_redraw()


func refresh() -> void:
	_last = game.history.back().m if not game.history.is_empty() else -1
	clear_selection()


func _draw() -> void:
	if game == null:
		return
	var s := _cell_px()
	var origin := _origin()
	var n := game.n
	draw_rect(Rect2(origin - Vector2(6, 6), Vector2.ONE * (s * n + 12)), LINE)
	for c in n * n:
		var r := Rect2(origin + Vector2(c % n, c / n) * s, Vector2(s, s)).grow(-1)
		draw_rect(r, CELL_A if (c % n + c / n) % 2 == 0 else CELL_B)
		if game.is_escape(c):
			draw_rect(r, Color(GOLD, 0.16 if not game.edge_escape else 0.07))
	_draw_landmarks(s)
	if _last >= 0:
		for c: int in [_last / 100, _last % 100]:
			draw_rect(Rect2(origin + Vector2(c % n, c / n) * s, Vector2(s, s)).grow(-1), Color(GOLD, 0.15))
	if hint_move >= 0:
		for c: int in [hint_move / 100, hint_move % 100]:
			draw_rect(Rect2(origin + Vector2(c % n, c / n) * s, Vector2(s, s)).grow(-4), Color(GOLD, 0.9), false, 4.0)
	for c in n * n:
		var p: int = game.cells[c]
		if p == Tafl.EMPTY or c == _hidden_cell or (_dragging and c == _selected):
			continue
		_draw_piece(_center(c), p, s, 1.0)
	for g: Array in _ghosts:
		_draw_piece(_center(g[0]), g[1], s, g[2])
	for c: int in _targets:
		var color := THREAT if _targets[c] else GOLD
		draw_circle(_center(c), s * 0.14, color)
	if _selected >= 0:
		draw_arc(_center(_selected), s * 0.44, 0, TAU, 40, GOLD, 4.0, true)
	if _hidden_cell >= 0:
		_draw_piece(_slide_pos, _slide_piece, s, 1.0)
	if _dragging:
		_draw_piece(_drag_pos - Vector2(0, s * 0.3), game.cells[_selected], s * 1.15, 0.95)
	if game.result == Tafl.ATTACKERS:
		draw_arc(_center(game.king), s * 0.46, 0, TAU, 40, THREAT, 5.0, true)


func _draw_landmarks(s: float) -> void:
	var center := _center(game.throne)
	var r := s * 0.34
	var diamond := PackedVector2Array([center + Vector2(0, -r), center + Vector2(r, 0), center + Vector2(0, r), center + Vector2(-r, 0), center + Vector2(0, -r)])
	draw_polyline(diamond, Color(GOLD, 0.7), 3.0, true)
	if not game.edge_escape:
		var far := game.n - 1
		for c: int in [0, far, far * game.n, far * game.n + far]:
			var p := _center(c)
			var a := s * 0.24
			draw_line(p - Vector2(a, a), p + Vector2(a, a), Color(GOLD, 0.8), 3.0, true)
			draw_line(p + Vector2(-a, a), p + Vector2(a, -a), Color(GOLD, 0.8), 3.0, true)


func _draw_piece(p: Vector2, piece: int, s: float, alpha: float) -> void:
	var r := s * 0.38
	draw_circle(p + Vector2(0, s * 0.04), r, Color(0, 0, 0, 0.45 * alpha))
	if piece == Tafl.ATTACKER:
		draw_circle(p, r, Color(ATT_FILL, alpha))
		draw_arc(p, r - 2, 0, TAU, 32, Color(ATT_RIM, alpha), 3.0, true)
		# Spear-tip rune so the sides differ by shape as well as colour.
		var a := r * 0.5
		draw_polyline(PackedVector2Array([p + Vector2(-a, a * 0.6), p + Vector2(0, -a * 0.8), p + Vector2(a, a * 0.6)]), Color(ATT_RIM, alpha), 3.0, true)
		return
	draw_circle(p, r, Color(DEF_FILL, alpha))
	draw_arc(p, r - 2, 0, TAU, 32, Color(DEF_RIM, alpha), 3.0, true)
	if piece == Tafl.DEFENDER:
		draw_arc(p, r * 0.45, 0, TAU, 24, Color(0.42, 0.38, 0.3, alpha), 3.0, true)
		return
	draw_circle(p, r * 0.86, Color(GOLD, alpha))
	var w := r * 0.56
	var h := r * 0.46
	var crown := PackedVector2Array([
		p + Vector2(-w, h), p + Vector2(-w, -h * 0.7), p + Vector2(-w * 0.45, 0), p + Vector2(0, -h * 1.1),
		p + Vector2(w * 0.45, 0), p + Vector2(w, -h * 0.7), p + Vector2(w, h)])
	draw_colored_polygon(crown, Color(0.2, 0.13, 0.04, alpha))
