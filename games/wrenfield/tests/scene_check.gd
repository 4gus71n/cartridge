extends SceneTree
## Boots the real main scene headless, starts a game and plays a few frames,
## so parse/runtime errors in the view/UI fail the gate.

func _initialize() -> void:
	var main: Control = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	for i in 5:
		await process_frame
	main._new_game()
	await process_frame
	main._close_modal()
	main._set_playing(true)
	main.g.events.append({"t": "room"})
	for room in WrenRooms.DATA.keys():
		main.g._enter(room, WrenRooms.DATA[room].doors[0].spawn, 0.0)
		for i in 3:
			main.g.step(0.05, 1.0, 0.3)
			await process_frame
	main._open_inventory()
	await process_frame
	main._close_modal()
	main._open_clock()
	await process_frame
	main._close_modal()
	main._open_menu()
	await process_frame
	main._close_modal()
	main._open_dead("fall")
	await process_frame
	main._close_modal()
	main._show_title()
	await process_frame
	print("scene_check: ok")
	quit(0)
