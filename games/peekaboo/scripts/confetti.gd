class_name Confetti
extends Node2D
## Simple confetti + sparkle particles drawn in code.

const COLORS := [Color("ff5e7e"), Color("ffd84a"), Color("5ec8ff"), Color("7fd36b"), Color("b98cff"), Color("ff9a3c")]
var parts := []


func burst(at: Vector2, n: int, speed: float) -> void:
	for k in n:
		parts.append({"p": at, "v": Vector2.from_angle(randf() * TAU) * randf_range(0.3, 1.0) * speed + Vector2(0, -speed * 0.5),
			"c": COLORS.pick_random(), "r": randf() * TAU, "w": randf_range(-9, 9), "s": randf_range(10, 20),
			"life": randf_range(1.2, 2.2), "star": randf() < 0.3})


func rain(width: float, n: int) -> void:
	for k in n:
		parts.append({"p": Vector2(randf() * width, -randf() * 500 - 20), "v": Vector2(randf_range(-60, 60), randf_range(100, 300)),
			"c": COLORS.pick_random(), "r": randf() * TAU, "w": randf_range(-6, 6), "s": randf_range(14, 24),
			"life": randf_range(3.0, 4.0), "star": randf() < 0.25})


func _process(delta: float) -> void:
	if parts.is_empty():
		return
	for q in parts:
		q.v.y += 700 * delta
		q.v *= 1.0 - 1.6 * delta
		q.p += q.v * delta
		q.r += q.w * delta
		q.life -= delta
	parts = parts.filter(func(q): return q.life > 0)
	queue_redraw()


func _draw() -> void:
	for q in parts:
		var col: Color = q.c
		col.a = clampf(q.life * 2.0, 0, 1)
		draw_set_transform(q.p, q.r)
		if q.star:
			Art._star(self, Vector2.ZERO, q.s * 0.7, col)
		else:
			draw_rect(Rect2(-q.s / 2, -q.s * 0.3, q.s, q.s * 0.6), col)
	draw_set_transform(Vector2.ZERO)
