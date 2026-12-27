class_name Spot
extends Node2D
## One hiding spot. `open_t` 0 = hidden, 1 = animal peeking out.

var cover := "bush"
var animal := "cat"
var s := 300.0
var open_t := 0.0
var pop := 1.0
var wiggle := 0.0
var happy := false
var last_tap := -10.0
var _blink := 0.0
var _next_blink := randf_range(1.5, 4.0)


func _process(delta: float) -> void:
	_next_blink -= delta
	if _next_blink <= 0:
		_blink = 0.14
		_next_blink = randf_range(2.0, 4.5)
	_blink = maxf(0, _blink - delta)
	queue_redraw()


func _draw() -> void:
	Art.cover_back(self, cover, s, open_t)
	if open_t > 0.01:
		var r := Art.animal_radius(cover, s) * pop
		var c := Art.animal_pos(cover, s, open_t)
		draw_set_transform(c, wiggle)
		Art.animal(self, animal, Vector2.ZERO, r, happy, _blink > 0, true)
		draw_set_transform(Vector2.ZERO)
	Art.cover_front(self, cover, s, open_t)
	if open_t > 0.01:
		Art.paws(self, cover, animal, s, open_t)
