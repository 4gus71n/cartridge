extends SceneTree
## Boots the real scene: first-run rules, menu options, a move through the board
## signal, AI reply, undo, save and resume, win/lose/draw screens, 2 players,
## translation coverage. godot --headless --path . --script tests/ui_check.gd

const TEST_PATH := "user://ui_check_test.cfg"

var _pass := 0
var _fail := 0
var main: Control
var settings: Node


func check(cond: bool, msg: String) -> void:
	if cond:
		_pass += 1
	else:
		_fail += 1
		printerr("FAIL: ", msg)


func _initialize() -> void:
	_run()


func _texts(n: Node, out: Array) -> Array:
	if n is CanvasItem and not (n as CanvasItem).is_visible_in_tree():
		return out
	if n is Label or n is Button:
		out.append(n.text)
	for c in n.get_children():
		if not c.is_queued_for_deletion():
			_texts(c, out)
	return out


func has_text(part: String) -> bool:
	for t in _texts(main, []):
		if str(t).contains(part):
			return true
	return false


func press(node_name: String) -> void:
	var live: Array = main.find_children(node_name, "Button", true, false).filter(func(b: Node) -> bool:
		return not b.is_queued_for_deletion() and not _dying(b))
	check(not live.is_empty(), "button %s exists" % node_name)
	if not live.is_empty():
		live[0].pressed.emit()


func _dying(n: Node) -> bool:
	while n != null:
		if n.is_queued_for_deletion():
			return true
		n = n.get_parent()
	return false


func until(cond: Callable, max_frames := 600) -> bool:
	for i in max_frames:
		if cond.call():
			return true
		await process_frame
	return false


func idle() -> bool:
	return main._human_turn() and not main.thinking and not main.busy


func _run() -> void:
	await process_frame
	settings = root.get_node("Settings")
	check(settings.PATH == "user://tafl.cfg", "save file is ours: user:// is shared between games")
	CartridgeStore.remove(TEST_PATH)
	settings.load_from(TEST_PATH)
	settings.set_language("en")
	main = load("res://scenes/main.tscn").instantiate()
	main.min_think_ms = 0
	root.size = Vector2i(720, 1280)
	root.add_child(main)
	await process_frame

	# First launch shows the rules, then they stay dismissed.
	check(has_text("How to play") and has_text("rook"), "rules on first run")
	press("RulesOk")
	await process_frame
	check(settings.seen_rules, "rules remembered")
	check(has_text("TAFL") and has_text("Play"), "menu shown")

	press("TABLUT")
	await process_frame
	check(settings.variant == "tablut", "variant choice sticks")
	press("BRANDUBH")
	await process_frame
	press("TWO_PLAYERS")
	await process_frame
	check(not has_text("Opponent"), "no opponent row for 2 players")
	press("DEFENDERS")
	await process_frame
	press("EASY")
	await process_frame
	check(settings.seat == Tafl.DEFENDERS and settings.level == 0, "seat and level")

	# Human defenders: AI attackers answer first.
	press("Play")
	await process_frame
	check(main.thinking or main.busy, "AI opens")
	check(await until(idle), "AI moved")
	check(main.game.history.size() == 1, "one ply on the board")
	var moves: PackedInt32Array = main.game.legal_moves()
	await main._on_move(moves[0])
	check(await until(idle), "AI answered")
	check(main.game.history.size() == 3, "three plies")
	check(settings.saved.moves.size() == 3, "saved move list")

	press("Undo")
	await process_frame
	check(main.game.history.size() == 1, "undo takes back the pair")
	check(settings.saved.moves.size() == 1, "undo saved")

	press("Hint")
	check(await until(func() -> bool: return main._view.hint_move >= 0), "hint shown")
	check(main.game.legal_moves().has(main._view.hint_move), "hint is legal")

	# Leaving and coming back keeps the game, and a stale AI can't fire.
	main.show_menu()
	await process_frame
	check(has_text("Continue"), "continue offered")
	await process_frame
	var fits: bool = main._screen.get_child(0).get_combined_minimum_size().y + 72 <= 1280
	check(fits, "fullest menu fits a 9:16 phone (%d)" % main._screen.get_child(0).get_combined_minimum_size().y)
	settings.load_from(TEST_PATH)
	press("Continue")
	await process_frame
	check(main.game.history.size() == 1, "resumed from the move list")

	# A real view tap: select then move.
	var view: BoardView = main._view
	var from: int = main.game.legal_moves()[0] / 100
	var to: int = main.game.legal_moves()[0] % 100
	view._press(view._center(from))
	view._release(view._center(from))
	check(view._selected == from, "tap selects")
	view._press(view._center(to))
	view._release(view._center(to))
	check(main.busy, "tap on a dot plays")
	check(await until(idle), "AI replied to tapped move")

	# Result screens.
	check(await finish(Tafl.DEFENDERS, "Victory"), "win screen")
	check(settings.saved.is_empty(), "finished game clears the save")
	check(settings.record[settings.record_key()][0] == 1, "win recorded")
	press("NewGame")
	await process_frame
	check(await until(idle), "new game from result")
	check(await finish(Tafl.ATTACKERS, "Defeat"), "loss screen")
	check(settings.record[settings.record_key()][1] == 1, "loss recorded")
	press("ResultMenu")
	await process_frame
	check(has_text("Wins 1"), "record on the menu")

	settings.seat = Tafl.DRAW
	main.start_game("tablut", Tafl.DRAW, 1)
	await process_frame
	check(idle() and has_text("Attackers to move"), "2 players starts with attackers")
	await main._on_move(main.game.legal_moves()[0])
	check(idle() and has_text("Defenders to move"), "2 players hands over")

	# Spanish and key coverage.
	settings.set_language("es")
	main.show_menu()
	await process_frame
	check(has_text("Jugar"), "spanish menu")
	var csv := FileAccess.open("res://i18n/strings.csv", FileAccess.READ)
	csv.get_csv_line()
	while not csv.eof_reached():
		var row := csv.get_csv_line()
		if row.size() >= 3:
			check(row[1] != "" and row[2] != "", "%s translated" % row[0])
	CartridgeStore.remove(TEST_PATH)
	print("ui_check: %d passed, %d failed" % [_pass, _fail])
	quit(1 if _fail > 0 else 0)


## Forces the game to end with `side` winning by playing the terminal branch.
func finish(side: int, title: String) -> bool:
	var g: Tafl = main.game
	g.result = side
	g.reason = "king_escaped" if side == Tafl.DEFENDERS else "king_captured"
	main._save_progress()
	main._next_turn()
	return await until(func() -> bool: return has_text(title), 120)
