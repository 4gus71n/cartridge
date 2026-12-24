class_name PixelBox
extends StyleBox
## Square box with a hard offset shadow (pixel.css `.btn` / `.panel`).
## `shift` moves the face into the shadow (pressed state).

var fill := Color.WHITE
var border := Color.TRANSPARENT
var border_width := 0
var shadow := Color.TRANSPARENT
var offset := 0
var shift := 0


func _init(fill_: Color = Color.WHITE, shadow_: Color = Color.TRANSPARENT, offset_ := 0,
		border_: Color = Color.TRANSPARENT, border_width_ := 0, shift_ := 0) -> void:
	fill = fill_
	shadow = shadow_
	offset = offset_
	border = border_
	border_width = border_width_
	shift = shift_
	set_content_margin_all(16)


func _draw(ci: RID, rect: Rect2) -> void:
	var r := Rect2(rect.position + Vector2(shift, shift), rect.size)
	var rs := RenderingServer
	if offset - shift > 0 and shadow.a > 0:
		rs.canvas_item_add_rect(ci, Rect2(rect.position + Vector2(offset, offset), rect.size), shadow)
	if border_width > 0:
		rs.canvas_item_add_rect(ci, r, border)
		r = r.grow(-border_width)
	rs.canvas_item_add_rect(ci, r, fill)
