extends SceneTree
## Rules: setup, movement, captures, king capture, escape, draws, make/unmake.
## godot --headless --path . --script tests/rules_check.gd

var _pass := 0
var _fail := 0


func check(cond: bool, msg: String) -> void:
	if cond:
		_pass += 1
	else:
		_fail += 1
		printerr("FAIL: ", msg)


## Board from rows, attackers to move unless `turn` says otherwise.
func pos(variant: String, rows: Array, turn := Tafl.ATTACKERS) -> Tafl:
	var g := Tafl.new(variant)
	g.attackers_left = 0
	g.defenders_left = 0
	g.king = -1
	for y in g.n:
		for x in g.n:
			var c: int = y * g.n + x
			var ch: String = String(rows[y])[x]
			g.cells[c] = {".": Tafl.EMPTY, "a": Tafl.ATTACKER, "d": Tafl.DEFENDER, "K": Tafl.KING}[ch]
			if ch == "a":
				g.attackers_left += 1
			elif ch == "d":
				g.defenders_left += 1
			elif ch == "K":
				g.king = c
	g.turn = turn
	return g


func cell(g: Tafl, x: int, y: int) -> int:
	return y * g.n + x


func mv(g: Tafl, x0: int, y0: int, x1: int, y1: int) -> int:
	return Tafl.move_of(cell(g, x0, y0), cell(g, x1, y1))


func _initialize() -> void:
	test_setup()
	test_movement()
	test_captures()
	test_king_capture()
	test_escape()
	test_end_rules()
	test_make_unmake()
	print("rules_check: %d passed, %d failed" % [_pass, _fail])
	quit(1 if _fail > 0 else 0)


func test_setup() -> void:
	var b := Tafl.new("brandubh")
	check(b.n == 7 and b.attackers_left == 8 and b.defenders_left == 4, "brandubh setup")
	check(b.king == b.throne and b.cells[b.throne] == Tafl.KING, "king on throne")
	var t := Tafl.new("tablut")
	check(t.n == 9 and t.attackers_left == 16 and t.defenders_left == 8, "tablut setup")
	check(t.king == t.throne, "tablut king")
	check(b.turn == Tafl.ATTACKERS, "attackers first")
	check(b.is_escape(0) and not b.is_escape(1), "brandubh escapes corners only")
	check(t.is_escape(0) and t.is_escape(1), "tablut escapes whole edge")


func test_movement() -> void:
	var g := pos("brandubh", [
		"a......",
		".......",
		".......",
		"...K...",
		".......",
		".......",
		"......d"], Tafl.ATTACKERS)
	var ms := g.moves_from(0)
	check(ms.size() == 10, "rook slides, both corners off limits (%d)" % ms.size())
	g = pos("brandubh", [
		".......",
		".......",
		".......",
		"a.....K",
		".......",
		".......",
		"......."])
	var targets := []
	for m in g.moves_from(cell(g, 0, 3)):
		targets.append(m % 100)
	check(not targets.has(g.throne), "soldier cannot stop on throne")
	check(targets.has(cell(g, 4, 3)), "soldier passes through empty throne")
	g = pos("brandubh", [
		"......a",
		".......",
		".......",
		".......",
		".......",
		".......",
		"..K...."])
	targets = []
	for m in g.moves_from(cell(g, 6, 0)):
		targets.append(m % 100)
	check(not targets.has(cell(g, 6, 6)), "soldier cannot stop on corner")
	g.turn = Tafl.DEFENDERS
	check(g.moves_from(cell(g, 6, 0)).is_empty(), "cannot move the other side's piece")


func test_captures() -> void:
	var g := pos("brandubh", [
		".......",
		".......",
		"a..da..",
		"...K...",
		".......",
		".......",
		"......."])
	var caps := g.play(mv(g, 0, 2, 2, 2))
	check(caps.size() == 1 and caps[0][1] == Tafl.DEFENDER, "custodian capture")
	check(g.defenders_left == 0, "count dropped")
	# Moving between two enemies is safe.
	g = pos("brandubh", [
		".......",
		".......",
		"a.a..K.",
		".d.....",
		".......",
		".......",
		"......."], Tafl.DEFENDERS)
	caps = g.play(mv(g, 1, 3, 1, 2))
	check(caps.is_empty() and g.cells[cell(g, 1, 2)] == Tafl.DEFENDER, "no self-capture between enemies")
	# Corner is hostile to both sides.
	g = pos("brandubh", [
		".a.d...",
		".......",
		".......",
		"...K...",
		".......",
		".......",
		"......."], Tafl.DEFENDERS)
	caps = g.play(mv(g, 3, 0, 2, 0))
	check(caps.size() == 1 and caps[0][1] == Tafl.ATTACKER, "captured against corner")
	# Empty throne is hostile, occupied throne does not hurt defenders.
	g = pos("brandubh", [
		".......",
		".......",
		".......",
		".......",
		"...d..K",
		"a......",
		"......."])
	caps = g.play(mv(g, 0, 5, 3, 5))
	check(caps.size() == 1, "defender captured against empty throne")
	g = pos("brandubh", [
		".......",
		".......",
		"...d...",
		"...K...",
		"...d...",
		".......",
		"...a..."])
	caps = g.play(mv(g, 3, 6, 3, 5))
	check(caps.is_empty(), "defender safe against occupied throne")
	# The king is unarmed: neither hammer nor anvil.
	g = pos("brandubh", [
		".......",
		".......",
		".da...K",
		".......",
		".......",
		".......",
		"......."], Tafl.DEFENDERS)
	caps = g.play(mv(g, 6, 2, 3, 2))
	check(caps.is_empty(), "king cannot capture")
	g = pos("brandubh", [
		"..d....",
		".......",
		".......",
		"..a....",
		"..K....",
		".......",
		"......."], Tafl.DEFENDERS)
	caps = g.play(mv(g, 2, 0, 2, 2))
	check(caps.is_empty(), "king is no anvil")
	# Multi capture.
	g = pos("brandubh", [
		"...a...",
		".......",
		".ad.da.",
		".......",
		".......",
		".....K.",
		"......."])
	caps = g.play(mv(g, 3, 0, 3, 2))
	check(caps.size() == 2, "double capture (%d)" % caps.size())
	g.undo()
	check(g.cells[cell(g, 2, 2)] == Tafl.DEFENDER and g.cells[cell(g, 4, 2)] == Tafl.DEFENDER, "undo restores both")


func test_king_capture() -> void:
	# Away from the throne, two attackers suffice.
	var g := pos("brandubh", [
		".......",
		".aK....",
		"...a...",
		".......",
		".......",
		".......",
		"......."])
	g.play(mv(g, 3, 2, 3, 1))
	check(g.result == Tafl.ATTACKERS and g.reason == "king_captured", "king taken away from throne")
	# Against the corner.
	g = pos("brandubh", [
		".K.....",
		".......",
		"..a....",
		".......",
		".......",
		".......",
		"......a"])
	g.play(mv(g, 2, 2, 2, 0))
	check(g.result == Tafl.ATTACKERS, "king taken against corner")
	# On the throne: three is not enough, four is.
	g = pos("brandubh", [
		".......",
		".......",
		"...a...",
		"..aKa..",
		".......",
		".......",
		"...a..."])
	g.play(mv(g, 3, 6, 3, 5))
	check(g.result == Tafl.NO_RESULT, "moved piece not adjacent")
	g.turn = Tafl.ATTACKERS
	g.play(mv(g, 3, 5, 3, 4))
	check(g.result == Tafl.ATTACKERS, "four around throne")
	# Beside the throne he is an ordinary sandwich on Brandubh...
	g = pos("brandubh", [
		".......",
		".......",
		".......",
		".......",
		"..aK...",
		"....a..",
		"......."])
	g.play(mv(g, 4, 5, 4, 4))
	check(g.result == Tafl.ATTACKERS, "sandwich beside throne")
	# ...but the empty throne is no anvil against him.
	g = pos("brandubh", [
		".......",
		".......",
		".......",
		".......",
		"...K...",
		".......",
		"...a..."])
	g.play(mv(g, 3, 6, 3, 5))
	check(g.result == Tafl.NO_RESULT, "one attacker plus throne does not take the king")
	# Tablut: a sandwich is never enough, four sides are, throne standing in.
	g = pos("tablut", [
		".........",
		".........",
		".........",
		".........",
		".........",
		"...a.a...",
		"....Ka...",
		".........",
		"....a...."])
	g.turn = Tafl.ATTACKERS
	g.play(mv(g, 3, 5, 3, 6))
	check(g.result == Tafl.NO_RESULT, "tablut: not enough around him")
	g.turn = Tafl.ATTACKERS
	g.play(mv(g, 4, 8, 4, 7))
	check(g.result == Tafl.NO_RESULT, "tablut: top still open")
	g.turn = Tafl.ATTACKERS
	g.play(mv(g, 5, 5, 4, 5))
	check(g.result == Tafl.ATTACKERS, "tablut: four sides")
	g = pos("tablut", [
		".........",
		".........",
		".........",
		".........",
		".........",
		"...aKa...",
		".........",
		"....a....",
		"........."])
	g.play(mv(g, 4, 7, 4, 6))
	check(g.result == Tafl.ATTACKERS, "tablut: three plus empty throne")


func test_escape() -> void:
	var g := pos("brandubh", [
		"...K...",
		".......",
		".......",
		".......",
		".......",
		".......",
		"...a..."], Tafl.DEFENDERS)
	check(g.open_routes() == 2, "two routes along the edge")
	g.play(mv(g, 3, 0, 0, 0))
	check(g.result == Tafl.DEFENDERS and g.reason == "king_escaped", "corner escape")
	g = pos("tablut", [
		".........",
		".........",
		".........",
		".........",
		"....K....",
		".........",
		".........",
		".........",
		"a........"], Tafl.DEFENDERS)
	check(g.open_routes() == 4, "tablut: four open edges")
	g.play(mv(g, 4, 4, 4, 0))
	check(g.result == Tafl.DEFENDERS, "edge escape")
	g = pos("brandubh", [
		".......",
		"...K...",
		".......",
		".......",
		".......",
		".......",
		"...a..."], Tafl.DEFENDERS)
	check(g.open_routes() == 0, "brandubh edge is not an exit")


func test_end_rules() -> void:
	# Side with no moves loses: last attacker boxed in beside the corner.
	var g := pos("brandubh", [
		".......",
		"a..d...",
		"d......",
		"...K...",
		".......",
		".......",
		"......."], Tafl.DEFENDERS)
	g.play(mv(g, 3, 1, 1, 1))
	check(g.result == Tafl.DEFENDERS and g.reason == "no_moves", "no moves loses (%s)" % g.reason)
	# Threefold repetition draws, and repeats() predicts it.
	g = Tafl.new("brandubh")
	var a1 := mv(g, 3, 0, 2, 0)
	var a2 := mv(g, 2, 0, 3, 0)
	var d1 := mv(g, 3, 2, 2, 2)
	var d2 := mv(g, 2, 2, 3, 2)
	for i in 2:
		g.play(a1); g.play(d1); g.play(a2)
		if i == 1:
			check(g.repeats(d2), "third repetition predicted")
		g.play(d2)
	check(g.result == Tafl.DRAW and g.reason == "repetition", "threefold draw")
	g.undo()
	check(g.result == Tafl.NO_RESULT, "undo clears the draw")
	# Quiet limit.
	g = Tafl.new("brandubh")
	g.quiet = Tafl.QUIET_LIMIT - 1
	g.play(a1)
	check(g.result == Tafl.DRAW and g.reason == "quiet", "quiet draw")


func test_make_unmake() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	for variant: String in ["brandubh", "tablut"]:
		for game in 30:
			var g := Tafl.new(variant)
			var plies := 0
			while g.result == Tafl.NO_RESULT and plies < 300:
				var moves := g.legal_moves()
				var before := g.cells.duplicate()
				var a := g.attackers_left
				var d := g.defenders_left
				var k := g.king
				var t := g.turn
				for i in moves.size():
					var tok := g.make(moves[i])
					g.unmake(moves[i], tok)
				check(g.cells == before and g.attackers_left == a and g.defenders_left == d and g.king == k and g.turn == t, "make/unmake restores")
				g.play(moves[rng.randi() % moves.size()])
				plies += 1
			var hist: Array = g.moves_played()
			while not g.history.is_empty():
				g.undo()
			var fresh := Tafl.new(variant)
			check(g.cells == fresh.cells and g.turn == fresh.turn and g.result == Tafl.NO_RESULT, "full undo returns to start")
			check(g.seen.get(g._key(), 0) == 1, "seen back to one")
			for m: int in hist:
				g.play(m)
			check(g.moves_played() == hist, "replay matches (save/resume path)")
