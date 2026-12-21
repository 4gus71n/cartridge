class_name SignView
extends Control
## Draws one sign image, aspect kept, centred in its rect. Animations use
## `scale` around the centre.

var sign_id := "":
	set(v):
		sign_id = v
		_tex = load(SignCatalog.texture_path(v)) if v != "" else null
		queue_redraw()
var fill_ratio := 0.94
var shadow := true
var _tex: Texture2D


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	resized.connect(func() -> void:
		pivot_offset = size * 0.5
		queue_redraw())
	pivot_offset = size * 0.5


func radius() -> float:
	return minf(size.x, size.y) * 0.5 * fill_ratio


func _draw() -> void:
	if _tex == null:
		return
	var c := size * 0.5
	var r := radius()
	if r < 4.0:
		return
	var sz := _tex.get_size()
	sz *= 2.0 * r / maxf(sz.x, sz.y)
	var rect := Rect2(c - sz * 0.5, sz)
	if shadow:
		draw_texture_rect(_tex, Rect2(rect.position + Vector2(r * 0.03, r * 0.07), sz), false, Color(0, 0, 0, 0.3))
	draw_texture_rect(_tex, rect, false)
