class_name BoardView
extends Control
## Draws a MineBoard as pixel art and turns touches into game actions.
## Tap = dig (or flag in flag mode), long-press = flag, tap number = chord.
## Everything snaps to an art-pixel grid of `_px` screen pixels (chunky look).

signal cell_tapped(cell: int)
signal cell_long_pressed(cell: int)

const LONG_PRESS := 0.35
const MAX_TILE := 12 # art pixels per tile
const NUMBER_COLORS := [
	Color(0, 0, 0, 0), Pal.SKY, Pal.LIME, Pal.RED, Pal.LILAC,
	Pal.PEACH, Pal.CYAN, Pal.WHITE, Pal.SILVER,
]
const MAX_PARTICLES := 500

var board: MineBoard
var _px := 6 # screen pixels per art pixel
var _n := 12 # art pixels per tile
var _cell := 72.0
var _origin := Vector2.ZERO
var _press_cell := -1
var _press_pos := Vector2.ZERO
var _press_time := 0.0
var _long_fired := false
var _reveal_at := {} # cell -> time it starts revealing (ripple)
var _pending: Array = [] # [time, cell] cascade bursts still to fire
var _pop := {} # cell -> time it was flagged (bob animation)
var _particles: Array = [] # [pos, vel, color, life]
var _shake := 0.0
var _clock := 0.0
var _font: Font


func _ready() -> void:
	_font = get_theme_font("font", "Label")
	mouse_filter = Control.MOUSE_FILTER_STOP
	resized.connect(_layout)


func set_board(b: MineBoard) -> void:
	board = b
	_reveal_at.clear()
	_pending.clear()
	_pop.clear()
	_particles.clear()
	_layout()
	queue_redraw()


## Animate cells in the order they were opened (a ripple from the tap).
## Cascades also throw a few pixel squares from each opened tile.
func animate_reveal(cells: PackedInt32Array) -> void:
	for k in cells.size():
		var t := _clock + minf(k * 0.006, 0.25)
		_reveal_at[cells[k]] = t
		if cells.size() > 1:
			_pending.append([t, cells[k]])
	queue_redraw()


func flag_pop(cell: int) -> void:
	_pop[cell] = _clock
	if board.flagged[cell]:
		burst(cell, [Pal.RED, Pal.WHITE, Pal.PEACH], 8, 160.0)


func explode(cell: int) -> void:
	burst(cell, [Pal.RED, Pal.ORANGE, Pal.GOLD, Pal.WHITE, Pal.PEACH], 60, 420.0)
	_shake = 0.3


func celebrate() -> void:
	var colors := [Pal.LILAC, Pal.SKY, Pal.LIME, Pal.GOLD, Pal.PINK, Pal.WHITE]
	for k in 24:
		burst(randi() % board.size(), colors, 4, 260.0)


func burst(cell: int, colors: Array, count: int, speed: float) -> void:
	var c := _cell_rect(cell).get_center()
	for k in count:
		if _particles.size() >= MAX_PARTICLES:
			return
		var v := Vector2.from_angle(randf() * TAU) * speed * randf_range(0.3, 1.0) + Vector2(0, -speed * 0.4)
		_particles.append([c, v, colors[randi() % colors.size()], randf_range(0.35, 0.7)])
	queue_redraw()


func _layout() -> void:
	if board == null:
		return
	var fit := floorf(minf(size.x / board.width, size.y / board.height))
	_px = 6 if fit >= 66 else (5 if fit >= 55 else 4)
	_n = mini(MAX_TILE, int(fit / _px))
	_cell = _n * _px
	var used := Vector2(_cell * board.width, _cell * board.height)
	_origin = ((size - used) / 2.0).floor()
	queue_redraw()


func cell_at(pos: Vector2) -> int:
	if board == null:
		return -1
	var p := (pos - _origin) / _cell
	var x := int(floorf(p.x))
	var y := int(floorf(p.y))
	if x < 0 or y < 0 or x >= board.width or y >= board.height:
		return -1
	return board.index(x, y)


func _cell_rect(i: int) -> Rect2:
	return Rect2(_origin + Vector2(i % board.width, i / board.width) * _cell, Vector2(_cell, _cell))


func _process(delta: float) -> void:
	_clock += delta
	if _press_cell >= 0 and not _long_fired and _clock - _press_time >= LONG_PRESS:
		_long_fired = true
		cell_long_pressed.emit(_press_cell)
	while not _pending.is_empty() and _pending[0][0] <= _clock:
		var cell: int = _pending.pop_front()[1]
		burst(cell, [Pal.SILVER, Pal.WHITE, Pal.GRAY], 2, 120.0)
	for p in _particles:
		p[0] += p[1] * delta
		p[1].y += 900.0 * delta
		p[3] -= delta
	_particles = _particles.filter(func(p: Array) -> bool: return p[3] > 0.0)
	_shake = maxf(0.0, _shake - delta)
	var animating := not (_reveal_at.is_empty() and _particles.is_empty() and _pop.is_empty())
	if animating or _shake > 0.0 or _press_cell >= 0:
		queue_redraw()
	if not _reveal_at.is_empty() and _clock > _latest_reveal() + 0.2:
		_reveal_at.clear()
	for c in _pop.keys():
		if _clock - _pop[c] > 0.2:
			_pop.erase(c)


func _latest_reveal() -> float:
	var latest := 0.0
	for t in _reveal_at.values():
		latest = maxf(latest, t)
	return latest


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_RIGHT and mb.pressed:
			var c := cell_at(mb.position)
			if c >= 0:
				cell_long_pressed.emit(c)
			accept_event()
		elif mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				_press_cell = cell_at(mb.position)
				_press_pos = mb.position
				_press_time = _clock
				_long_fired = false
			else:
				if _press_cell >= 0 and not _long_fired:
					cell_tapped.emit(_press_cell)
				_press_cell = -1
			queue_redraw()
			accept_event()
	elif event is InputEventMouseMotion and _press_cell >= 0:
		if (event as InputEventMouseMotion).position.distance_to(_press_pos) > _cell * 0.6:
			_press_cell = -1


# --- drawing (art-pixel units) -----------------------------------------

## Fill art-pixel rect (x, y, w, h) of the tile whose top-left is `o`.
func _px_rect(o: Vector2, x: int, y: int, w: int, h: int, color: Color) -> void:
	draw_rect(Rect2(o + Vector2(x, y) * _px, Vector2(w, h) * _px), color)


func _tile_raised(o: Vector2, face: Color, pressed := false) -> void:
	var n := _n
	if pressed: # sunken: dark edge top-left, flat face
		_px_rect(o, 0, 0, n, n, Pal.GRAY)
		_px_rect(o, 1, 1, n - 1, n - 1, face)
		return
	_px_rect(o, 0, 0, n, n, face)
	_px_rect(o, 0, 0, n - 1, 1, Pal.WHITE) # light top
	_px_rect(o, 0, 0, 1, n - 1, Pal.WHITE) # light left
	_px_rect(o, 1, n - 1, n - 1, 1, Pal.GRAY) # dark bottom
	_px_rect(o, n - 1, 1, 1, n - 1, Pal.GRAY) # dark right


func _tile_flat(o: Vector2, face: Color, inset := 0) -> void:
	_px_rect(o, inset, inset, _n - 1 - inset * 2, _n - 1 - inset * 2, face)
	_px_rect(o, _n - 1, 0, 1, _n, Pal.BLACK) # grid line right
	_px_rect(o, 0, _n - 1, _n, 1, Pal.BLACK) # grid line bottom


## Draw one font glyph centred in the tile, top of glyph at art row `top`.
func _glyph(o: Vector2, ch: String, color: Color, lift := 0) -> void:
	var size := 8 * _px
	var w := _font.get_string_size(ch, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	var gw := int(round(w / _px))
	var x := (_n - 1 - gw) / 2 + (1 if gw <= 6 else 0)
	var y := (_n - 1 - 7) / 2 + 7 - lift
	# The font's baseline sits on the bottom of the 7-px capitals.
	draw_string(_font, o + Vector2(x * _px, y * _px), ch, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)


func _draw() -> void:
	if board == null:
		return
	if _shake > 0.0:
		var a := int(_shake * 20) % 3 - 1
		draw_set_transform(Vector2(a * _px, (int(_shake * 30) % 3 - 1) * _px))
	# Sunken frame around the board: dark top-left, light bottom-right.
	var full := Vector2(board.width, board.height) * _cell
	var f := float(_px)
	draw_rect(Rect2(_origin - Vector2(f, f), full + Vector2(f, f) * 2), Pal.WHITE)
	draw_rect(Rect2(_origin - Vector2(f, f), full + Vector2(f, f)), Pal.GRAY)
	var lost := board.state == MineBoard.State.LOST
	for i in board.size():
		var o := _cell_rect(i).position
		var is_open := board.revealed[i] == 1
		var t := 1.0
		if is_open and _reveal_at.has(i):
			t = clampf((_clock - _reveal_at[i]) / 0.12, 0.0, 1.0)
			if t <= 0.0:
				is_open = false
		if not is_open:
			var pressed := i == _press_cell and not _long_fired and board.state == MineBoard.State.PLAYING \
				and not board.flagged[i]
			_tile_raised(o, Pal.SILVER, pressed)
			if board.flagged[i]:
				var lift := 1 if _pop.has(i) else 0
				_glyph(o, Pal.ICON_FLAG, Pal.RED, lift)
				if lost and not board.mines[i]:
					_glyph(o, Pal.ICON_CLOSE, Pal.BLACK)
			elif lost and board.mines[i]:
				_glyph(o, Pal.ICON_MINE, Pal.BLACK)
			continue
		if t < 1.0: # opening: dark face grows out from the centre in pixel steps
			_tile_raised(o, Pal.SILVER)
			_tile_flat(o, Pal.INK, int((1.0 - t) * (_n / 2)))
			continue
		var exploded := i == board.exploded
		_tile_flat(o, Pal.RED if exploded else Pal.INK)
		if board.mines[i]:
			_glyph(o, Pal.ICON_MINE, Pal.BLACK if exploded else Pal.SILVER)
		elif board.adjacent[i] > 0:
			_glyph(o, str(board.adjacent[i]), NUMBER_COLORS[board.adjacent[i]])
	draw_set_transform(Vector2.ZERO)
	var s := float(_px)
	for p in _particles:
		var pos: Vector2 = (p[0] / s).floor() * s
		draw_rect(Rect2(pos, Vector2(s, s)), p[2])
