extends SceneTree
## Dev tool (needs a display): renders every room camera with the player at a few
## spots in its zone, to tune framing. godot --path . --script tools/camshots.gd -- <outdir>

func _initialize() -> void:
	var out: String = OS.get_cmdline_user_args()[0] if OS.get_cmdline_user_args().size() > 0 else "/tmp"
	root.size = Vector2i(240, 390)
	var view := WrenView.new()
	root.add_child(view)
	await process_frame
	var shots: Array[Image] = []
	var g := WrenGame.new()
	g.new_game()
	for room in WrenRooms.DATA:
		g._enter(room, WrenRooms.DATA[room].doors[0].spawn, 0.0)
		var r: Dictionary = g.R()
		view.build(g)
		for ci in r.cams.size():
			var z: Array = r.cams[ci].get("zone", [-1, -1, 99, 99])
			var x0: float = maxf(z[0], 0.5)
			var x1: float = minf(z[2], r.size.x - 0.5)
			var spots := [Vector2(x0, 0.6), Vector2(x1, r.size.y - 0.5), Vector2((x0 + x1) / 2, r.size.y / 2)]
			for k in spots.size():
				g.pos = spots[k]
				g._cam = ci
				view.cam_i = -1
				view.sync(g, 0.0)
				for f in 3:
					await process_frame
				shots.append(root.get_texture().get_image())
	var w := shots[0].get_width()
	var h := shots[0].get_height()
	var sheet := Image.create(w * 6, h * ceili(shots.size() / 6.0), false, shots[0].get_format())
	for i in shots.size():
		sheet.blit_rect(shots[i], Rect2i(0, 0, w, h), Vector2i((i % 6) * w, (i / 6) * h))
	sheet.save_png(out + "/sheet.png")
	quit(0)
