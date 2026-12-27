extends SceneTree
## Headless rules suite: godot --headless --path . --script tests/round_check.gd

var _pass := 0
var _fail := 0


func check(cond: bool, msg: String) -> void:
	if cond:
		_pass += 1
	else:
		_fail += 1
		printerr("FAIL: ", msg)


func _initialize() -> void:
	_progression()
	_explore()
	_find_never_fails()
	_layout()
	print("round_check: %d passed, %d failed" % [_pass, _fail])
	quit(1 if _fail > 0 else 0)


func _progression() -> void:
	for n in 40:
		var r := PeekRound.new(n)
		check(r.find_mode == (n >= 2), "mode %d" % n)
		check(r.covers.size() == r.animals.size() and r.covers.size() >= 4 and r.covers.size() <= 6, "count %d" % n)
		var uniq := {}
		for a in r.animals:
			uniq[a] = true
		check(uniq.size() == r.animals.size(), "unique animals %d" % n)
		for c in r.covers:
			check(c in PeekRound.SCENES[r.scene], "cover belongs to scene %d" % n)
		if r.find_mode:
			check(r.target in r.animals, "target hidden somewhere %d" % n)
	check(PeekRound.new(0).scene != PeekRound.new(1).scene, "scenes rotate")
	check(PeekRound.new(5).animals == PeekRound.new(5).animals, "deterministic")


func _explore() -> void:
	var r := PeekRound.new(0)
	check(r.tap(0) == "reveal", "first reveal")
	check(r.tap(0) == "hide", "tap again hides")
	check(r.tap(0) == "reveal", "re-reveal")
	check(r.tap(1) == "reveal" and r.tap(2) == "reveal", "more reveals")
	check(r.tap(3) == "complete" and r.done, "all seen completes")
	check(r.tap(0) == "ignored", "ignored after done")
	# hiding a friend doesn't undo having seen it
	var r2 := PeekRound.new(1)
	r2.tap(0); r2.tap(0); r2.tap(1); r2.tap(2)
	check(r2.tap(3) == "complete", "seen counts even if hidden again")


func _find_never_fails() -> void:
	for n in range(2, 30):
		var r := PeekRound.new(n)
		var t: int = r.animals.find(r.target)
		var results := []
		for i in r.animals.size():
			results.append(r.tap(i))
		for i in results.size():
			if i < t:
				check(results[i] == "reveal", "wrong spot reveals a friend %d" % n)
			elif i == t:
				check(results[i] == "found", "target found %d" % n)
			else:
				check(results[i] == "ignored", "round over after found %d" % n)
	var r := PeekRound.new(3)
	var wrong := 0 if r.animals[0] != r.target else 1
	r.tap(wrong)
	check(r.tap(wrong) == "again", "tapping an open friend just giggles")
	check(r.tap(99) == "ignored", "out of range")


func _layout() -> void:
	for size in [Vector2(720, 1280), Vector2(720, 1599), Vector2(960, 1280)]:
		for count in [4, 5, 6]:
			var rects := PeekRound.layout(count, size, 300)
			check(rects.size() == count, "rect count")
			for i in count:
				var a: Rect2 = rects[i]
				check(a.size.x >= 250, "huge target %s %d" % [size, count])
				check(a.position.y >= 300 and a.end.y <= size.y and a.position.x >= 0 and a.end.x <= size.x, "in bounds")
				for j in range(i + 1, count):
					check(not a.intersects(rects[j]), "no overlap")
