extends SceneTree
## AI: tactics, legality, time budget, strength against a random mover.
## godot --headless --path . --script tests/ai_check.gd

var _pass := 0
var _fail := 0
var rng := RandomNumberGenerator.new()


func check(cond: bool, msg: String) -> void:
	if cond:
		_pass += 1
	else:
		_fail += 1
		printerr("FAIL: ", msg)


func think(g: Tafl, level: int) -> int:
	var ai := TaflAI.new()
	ai.begin(g, level, rng)
	while not ai.step(10):
		pass
	return ai.best


func _initialize() -> void:
	rng.seed = 11
	# Takes an immediate escape at every level.
	for level in 3:
		var g := Tafl.new("brandubh")
		g.cells.fill(Tafl.EMPTY)
		g.cells[3] = Tafl.KING
		g.king = 3
		g.cells[48] = Tafl.ATTACKER
		g.attackers_left = 1
		g.defenders_left = 0
		g.turn = Tafl.DEFENDERS
		var m := think(g, level)
		check(m % 100 == 0 or m % 100 == 6, "level %d takes the escape" % level)
	# Medium and Hard block a single open route.
	for level in [1, 2]:
		var g := Tafl.new("brandubh")
		g.cells.fill(Tafl.EMPTY)
		g.cells[9] = Tafl.KING # (2,1), steps up to the top edge below
		g.king = 9
		g.cells[6 * 7 + 3] = Tafl.ATTACKER
		g.cells[5 * 7 + 1] = Tafl.ATTACKER # can reach (1,0) to block
		g.cells[0 * 7 + 4] = Tafl.ATTACKER
		g.attackers_left = 3
		g.defenders_left = 0
		g.turn = Tafl.DEFENDERS
		g.play(Tafl.move_of(9, 2)) # king onto the top edge, corner (0,0) open
		check(g.open_routes() == 1, "setup: one route (%d)" % g.open_routes())
		var m := think(g, level)
		var token := g.make(m)
		check(g.result != Tafl.NO_RESULT or g.open_routes() == 0, "level %d blocks the escape" % level)
		g.unmake(m, token)
	# Never leaves a legal-move set; finishes inside budget + slack.
	for variant: String in ["brandubh", "tablut"]:
		var g := Tafl.new(variant)
		var ai := TaflAI.new()
		var t0 := Time.get_ticks_msec()
		ai.begin(g, 2, rng)
		while not ai.step(10):
			pass
		var ms := Time.get_ticks_msec() - t0
		print("%s hard opening: depth %d, %d nodes, %d ms" % [variant, ai.reached, ai.nodes, ms])
		check(g.legal_moves().has(ai.best), "%s: legal best" % variant)
		check(ms < TaflAI.LEVELS[2].ms + 400, "%s: inside budget (%d ms)" % [variant, ms])
	# Levels beat random play from both seats.
	for variant: String in ["brandubh", "tablut"]:
		for ai_side in 2:
			var wins := 0
			var games := 4
			for i in games:
				if bot_game(variant, ai_side, 1) == ai_side:
					wins += 1
			print("%s medium as %d vs random: %d/%d" % [variant, ai_side, wins, games])
			check(wins >= games - 1, "%s medium beats random as side %d" % [variant, ai_side])
	print("ai_check: %d passed, %d failed" % [_pass, _fail])
	quit(1 if _fail > 0 else 0)


func bot_game(variant: String, ai_side: int, level: int) -> int:
	var g := Tafl.new(variant)
	while g.result == Tafl.NO_RESULT:
		var m: int
		if g.turn == ai_side:
			m = think(g, level)
		else:
			var moves := g.legal_moves()
			m = moves[rng.randi() % moves.size()]
		check(g.legal_moves().has(m), "bot move legal")
		g.play(m)
	return g.result
