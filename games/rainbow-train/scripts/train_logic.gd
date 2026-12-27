class_name TrainLogic
extends RefCounted
## Pure rules for one train: which colour each car has, the selected pot,
## and an optional gentle hint pattern. No fail states: any colour counts.

const GREY := -1
const COLORS := 6 # red, orange, yellow, green, blue, purple

var cars: Array[int] = []
var hint: Array[int] = [] # empty = free painting; else one colour per car
var selected := 0
var round_no := 0


## Round 0-1: 3 cars, then 4. Every third train carries a hint pattern.
func start_round(n: int, rng: RandomNumberGenerator) -> void:
	round_no = n
	var count := 3 if n < 2 else 4
	cars.clear()
	for i in count:
		cars.append(GREY)
	hint.clear()
	if n % 3 == 2:
		hint = make_pattern(count, rng)


static func make_pattern(count: int, rng: RandomNumberGenerator) -> Array[int]:
	var out: Array[int] = []
	var a := rng.randi_range(0, COLORS - 1)
	var b := (a + rng.randi_range(2, 4)) % COLORS
	var kind := rng.randi_range(0, 2)
	for i in count:
		match kind:
			0: out.append(a if i % 2 == 0 else b) # ABAB
			1: out.append((a + i) % COLORS) # rainbow run
			_: out.append(a) # all the same
	return out


func select(color: int) -> void:
	selected = clampi(color, 0, COLORS - 1)


## Tap on a car: paint it with the selected colour. If it already has that
## colour, cycle to the next one (and select it), so repeated taps stay fun.
## Returns the new colour.
func tap_car(i: int) -> int:
	if i < 0 or i >= cars.size():
		return GREY
	if cars[i] == selected:
		selected = (selected + 1) % COLORS
	cars[i] = selected
	return selected


func is_complete() -> bool:
	return not cars.is_empty() and not cars.has(GREY)


func matches(i: int) -> bool:
	return not hint.is_empty() and cars[i] == hint[i]
