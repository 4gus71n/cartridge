extends SceneTree
## Dev tool (needs a display): stages a hint train half painted and saves the
## feed poster. godot --path . --resolution 720x1280 --script tools/capture.gd -- <out.png>

func _initialize() -> void:
	var out := OS.get_cmdline_user_args()[0] if OS.get_cmdline_user_args().size() > 0 else "poster.png"
	var main: Control = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	for k in 3:
		await process_frame
	root.get_node("Settings").muted = false
	main.rng.seed = 4
	main._new_train(2)
	main._process(3.0)
	var hint: Array = main.logic.hint
	for i in [0, 1, 2]:
		main.logic.select(hint[i])
		main.tap(main._car_rect(i).get_center())
	main.tap(main._pot_rect(hint[3]).get_center())
	for k in 8:
		main._process(1.0 / 30.0)
		await process_frame
	await RenderingServer.frame_post_draw
	root.get_viewport().get_texture().get_image().save_png(out)
	quit()
