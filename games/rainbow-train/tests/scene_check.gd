extends SceneTree
## Boots the real main scene headless, paints a whole train and checks the
## next one arrives. godot --headless --path . --script tests/scene_check.gd

var _fail := 0


func check(cond: bool, msg: String) -> void:
	if not cond:
		_fail += 1
		printerr("FAIL: ", msg)


func _frames(n: int, dt := 1.0 / 60.0) -> void:
	for k in n:
		await process_frame


func _initialize() -> void:
	create_timer(20.0).timeout.connect(func(): printerr("FAIL: timeout"); quit(1))
	var main: Control = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await _frames(2)
	var s: Node = root.get_node("Settings")
	s.muted = true
	s.trains = 0
	main._new_train(0)
	check(main.state == main.State.ARRIVE, "starts arriving")
	main._process(3.0)
	check(main.state == main.State.WAIT, "train parks")
	main.tap(main._pot_rect(3).get_center())
	check(main.logic.selected == 3, "pot tap selects green")
	for i in main.logic.cars.size():
		main.tap(main._car_rect(i).get_center())
	check(main.logic.cars == [3, 3, 3], "car taps paint green")
	main._process(0.5)
	main._process(0.1)
	check(main.state == main.State.PARTY, "complete train parties")
	main._process(3.0)
	check(main.state == main.State.LEAVE, "then leaves")
	for k in 40:
		main._process(0.1)
	check(s.trains == 1 and main.state == main.State.ARRIVE, "new train arrives")
	check(main.logic.cars.count(TrainLogic.GREY) == 3, "new train is grey")
	main.tap(Vector2(300, 60)) # sky: harmless sparkle
	main.tap(main._mute_rect().get_center())
	check(s.muted == false, "mute toggles")
	s.muted = true
	print("scene_check: %s" % ("ok" if _fail == 0 else "%d failed" % _fail))
	quit(1 if _fail > 0 else 0)
