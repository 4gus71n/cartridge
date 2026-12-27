extends SceneTree
## Boots the real main scene headless and plays explore + find rounds by tapping,
## catching script errors in drawing/tween code. Wipes saved progress first.

var _fail := 0


func check(cond: bool, msg: String) -> void:
	if not cond:
		_fail += 1
		printerr("FAIL: ", msg)


func _initialize() -> void:
	_run.call_deferred()


func _tap_spot(main: Control, i: int) -> void:
	var sp: Spot = main.spots[i]
	var e := InputEventMouseButton.new()
	e.button_index = MOUSE_BUTTON_LEFT
	e.pressed = true
	e.position = sp.position + Vector2.ONE * sp.s / 2
	main._gui_input(e)


func _wait(sec: float) -> void:
	await create_timer(sec).timeout


func _run() -> void:
	var settings := root.get_node("Settings")
	settings.rounds = 0
	var main: Control = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	main.size = Vector2(720, 1599)
	await _wait(0.8)
	for n in 4:
		check(main.round.number == n, "round %d started" % n)
		for i in main.spots.size():
			if main.round.done:
				break
			_tap_spot(main, i)
			await _wait(0.45)
		check(main.round.done, "round %d finished by tapping" % n)
		await _wait(4.2)
	check(settings.rounds == 4, "progress saved")
	check(main.round.find_mode, "find mode after explore rounds")
	settings.rounds = 0
	settings.save()
	print("scene_check: %s" % ("ok" if _fail == 0 else "%d failed" % _fail))
	quit(1 if _fail > 0 else 0)
