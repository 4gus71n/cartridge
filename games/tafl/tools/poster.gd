extends SceneTree
## Poster and end-screen capture (needs a display, not --headless):
##   godot --path . --script tools/poster.gd -- out.png [poster|result] [lang]
## Stages a real game: AI self-play to a mid-game Tablut position, then selects
## a piece so the move dots show.

const TEST_PATH := "user://poster_capture.cfg"


func _initialize() -> void:
	_run()


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	var out: String = args[0]
	var mode: String = args[1] if args.size() > 1 else "poster"
	var lang: String = args[2] if args.size() > 2 else "en"
	root.size = Vector2i(720, 1280)
	await process_frame
	var settings := root.get_node("Settings")
	settings.load_from(TEST_PATH)
	settings.seen_rules = true
	settings.set_language(lang)
	var main: Control = load("res://scenes/main.tscn").instantiate()
	main.min_think_ms = 0
	root.add_child(main)
	await process_frame
	var rng := RandomNumberGenerator.new()
	rng.seed = 21
	var g := Tafl.new("tablut")
	while g.history.size() < 12:
		var ai := TaflAI.new()
		ai.begin(g, 1, rng)
		while not ai.step(50):
			pass
		g.play(ai.best)
	main.start_game("tablut", Tafl.DEFENDERS, 1, g.moves_played())
	await process_frame
	if main.game.turn != Tafl.DEFENDERS:
		await main._ai_turn()
	await process_frame
	main._view._select(main.game.king)
	# The feed crops the sides and puts Play dead centre: keep the board inside the
	# central 80 % and lift the king above the button.
	var box: Node = main._view.get_parent()
	box.get_child(0).modulate.a = 0.0
	box.get_child(1).visible = false
	main._view.custom_minimum_size.y = 590
	if mode == "result":
		main.game.result = Tafl.DEFENDERS
		main.game.reason = "king_escaped"
		main._next_turn()
		await create_timer(1.0).timeout
	for i in 5:
		await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(out)
	CartridgeStore.remove(TEST_PATH)
	quit()
