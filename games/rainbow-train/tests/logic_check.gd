extends SceneTree
## Headless rules suite: godot --headless --path . --script tests/logic_check.gd

var _pass := 0
var _fail := 0


func check(cond: bool, msg: String) -> void:
	if cond:
		_pass += 1
	else:
		_fail += 1
		printerr("FAIL: ", msg)


func _initialize() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var t := TrainLogic.new()
	t.start_round(0, rng)
	check(t.cars.size() == 3 and t.hint.is_empty(), "round 0: 3 grey cars, no hint")
	check(not t.is_complete(), "fresh train is not complete")
	check(t.tap_car(0) == 0 and t.cars[0] == 0, "tap paints with the default red")
	t.select(4)
	check(t.tap_car(1) == 4, "tap paints with the selected pot")
	check(t.tap_car(1) == 5 and t.selected == 5, "re-tapping same colour cycles + selects next")
	check(t.tap_car(1) == 0, "cycle wraps purple -> red")
	check(t.tap_car(9) == TrainLogic.GREY and t.tap_car(-1) == TrainLogic.GREY, "out of range taps ignored")
	t.select(99)
	check(t.selected == 5, "select clamps")
	t.tap_car(2)
	check(t.is_complete(), "all cars coloured = complete (any colours)")
	t.start_round(1, rng)
	check(t.cars.size() == 3 and t.hint.is_empty(), "round 1: 3 cars")
	t.start_round(2, rng)
	check(t.cars.size() == 4 and t.hint.size() == 4, "round 2: 4 cars with a hint")
	t.start_round(3, rng)
	check(t.hint.is_empty(), "round 3: free painting")
	t.start_round(5, rng)
	for i in 4:
		t.select(t.hint[i])
		t.tap_car(i)
	check(range(4).all(t.matches) and t.is_complete(), "matching the hint is recognised")
	for k in 200:
		var p := TrainLogic.make_pattern(4, rng)
		var ok := p.size() == 4 and p.all(func(c): return c >= 0 and c < TrainLogic.COLORS)
		if not ok:
			check(false, "pattern in range: %s" % [p])
			break
	check(true, "patterns stay in palette")
	print("logic_check: %d passed, %d failed" % [_pass, _fail])
	quit(1 if _fail > 0 else 0)
