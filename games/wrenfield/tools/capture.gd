extends SceneTree
## Dev tool (needs a display): stages real game states in the real main scene and
## saves screenshots. godot --path . --resolution 720x1280 --script tools/capture.gd -- <outdir> [es]
## The first shot (upper hall, maid alerted) is the feed poster.

var main: Control
var out := "/tmp"


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		out = args[0]
	main = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await _frames(3)
	root.get_node("Settings").set_language("es" if args.has("es") else "en")
	main._close_modal()
	main._set_playing(true)
	var g: WrenGame = main.g
	g.new_game()
	g.inv = ["lamp", "tonic", "crank"]
	g.docs = ["letter", "journal1", "treatise", "journal2", "elsie"]
	g.flags = {"cabinet": true, "desk": true, "nursery_open": true, "elsie": true}
	# 1 poster: upper hall, maid hears Iris at the gap edge
	g._enter("upper_hall", Vector2(6.2, 3.4), PI - 0.5)
	g.mood = WrenGame.Mood.DISCREET
	g.hp = 4
	await _frames(2)
	g.enemies[0].pos = Vector2(4.3, 1.9)
	g.enemies[0].state = "chase"
	g.enemies[0].timer = 6.0
	g.enemies[0].heading = 0.5
	g.events.clear()
	main.caption.modulate.a = 0.0
	main._show_msg(WrenText.t("maid_hears"), 30)
	await _shot("poster")
	# 2 library sneak
	g._enter("library", Vector2(4.6, 3.1), PI + 0.4)
	g.mood = WrenGame.Mood.DISCREET
	await _frames(2)
	g.events.clear()
	main._show_msg(WrenText.t("library_listen"), 30)
	await _shot("library")
	# 3 cellar fight
	g._enter("cellar", Vector2(3.4, 3.0), 0.3)
	g.mood = WrenGame.Mood.AGGRESSIVE
	g.kick_t = 0.2
	await _frames(2)
	g.events.clear()
	await _shot("cellar")
	# 4 nursery
	g._enter("nursery", Vector2(3.5, 4.0), -PI / 2)
	g.mood = WrenGame.Mood.NORMAL
	await _frames(2)
	g.events.clear()
	await _shot("nursery")
	# 5 reader, 6 clock, 7 inventory, 8 dead, 9 ending card
	main._open_reader("letter")
	await _shot("reader")
	g._enter("clock_room", Vector2(4.2, 3.5), -PI / 2)
	await _frames(2)
	g.events.clear()
	main._open_clock()
	await _shot("clock")
	main._close_modal()
	main._open_inventory()
	await _shot("inventory")
	main._open_dead("killed")
	await _shot("dead")
	g.elapsed = 754
	main._show_ending()
	for i in 3:
		_press_last_button(main.modal)
		await _frames(1)
	await _shot("end")
	quit(0)


func _press_last_button(n: Node) -> void:
	var bs := n.find_children("*", "Button", true, false)
	if bs.size() > 0:
		bs[-1].pressed.emit()


func _frames(n: int) -> void:
	for i in n:
		await process_frame


func _shot(name: String) -> void:
	await _frames(4)
	root.get_texture().get_image().save_png("%s/%s.png" % [out, name])
