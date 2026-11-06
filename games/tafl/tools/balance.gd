extends SceneTree
## Self-play balance report (not part of the gate, it takes minutes):
##   godot --headless --path . --script tools/balance.gd -- <variant> <attacker_level> <defender_level> <games> [hard_ms]
## hard_ms overrides Hard's budget; 400 keeps runs short (the WebView runs about half desktop speed).

func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var variant: String = args[0]
	var levels := [int(args[1]), int(args[2])]
	var games := int(args[3])
	if args.size() > 4:
		TaflAI.LEVELS[2].ms = int(args[4])
	var rng := RandomNumberGenerator.new()
	rng.seed = 5
	var tally := [0, 0, 0]
	var plies := 0
	for i in games:
		var g := Tafl.new(variant)
		# Two random plies so deterministic levels don't replay one game.
		for r in 2:
			var moves := g.legal_moves()
			g.play(moves[rng.randi() % moves.size()])
		while g.result == Tafl.NO_RESULT:
			var ai := TaflAI.new()
			ai.begin(g, levels[g.turn], rng)
			while not ai.step(50):
				pass
			g.play(ai.best)
		tally[g.result] += 1
		plies += g.history.size()
	print("%s att L%d vs def L%d, %d games: attackers %d, defenders %d, draws %d, avg %d plies" % [
		variant, levels[0], levels[1], games, tally[0], tally[1], tally[2], plies / games])
	quit()
