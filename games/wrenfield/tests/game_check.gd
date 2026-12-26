extends SceneTree
## Headless rules suite: godot --headless --path . --script tests/game_check.gd
## A walking bot plays the whole game with real tank-control input (no teleports
## on the main path), so blocked routes or broken puzzles fail here.

const DT := 1.0 / 30.0
const M := WrenGame.Mood

var _pass := 0
var _fail := 0


func check(cond: bool, msg: String) -> void:
	if cond:
		_pass += 1
	else:
		_fail += 1
		printerr("FAIL: ", msg)


func _initialize() -> void:
	_full_playthrough()
	_hound_wakes_in_normal()
	_cellar_gates()
	_gap_rules()
	_maid_hearing()
	_death_and_retry()
	_save_roundtrip()
	_clock_wrong()
	_texts_complete()
	print("game_check: %d passed, %d failed" % [_pass, _fail])
	quit(1 if _fail > 0 else 0)


# --- bot helpers -------------------------------------------------------------

func _events(g: WrenGame, t: String) -> Array:
	return g.events.filter(func(e): return e.t == t)


func _keys(g: WrenGame) -> Array:
	return g.events.filter(func(e): return e.t == "msg" or e.t == "note").map(func(e): return e.k)


## Turn toward `target` and walk until close. Returns false on timeout or room change.
func walk(g: WrenGame, target: Vector2, tol := 0.15) -> bool:
	var start_room := g.room
	for i in 30 * 30:
		if g.dead or g.room != start_room:
			return g.room != start_room
		var to := target - g.pos
		if to.length() < tol:
			return true
		var diff := wrapf(to.angle() - g.heading, -PI, PI)
		var turn := clampf(diff * 4.0, -1.0, 1.0)
		var fwd := 1.0 if absf(diff) < 0.35 else 0.0
		g.step(DT, fwd, turn)
	printerr("  walk stuck: room %s pos %s target %s hp %d" % [g.room, g.pos, target, g.hp])
	return false


func path(g: WrenGame, pts: Array, tol := 0.15) -> bool:
	for p in pts:
		if not walk(g, p, tol):
			return false
	return true


func face(g: WrenGame, angle: float) -> void:
	for i in 120:
		var diff := wrapf(angle - g.heading, -PI, PI)
		if absf(diff) < 0.03:
			return
		g.step(DT, 0.0, clampf(diff * 4.0, -1.0, 1.0))


func wait(g: WrenGame, seconds: float) -> void:
	for i in int(seconds / DT):
		g.step(DT, 0.0, 0.0)


func fight(g: WrenGame) -> bool:
	g.set_mood(M.AGGRESSIVE)
	for i in 30 * 40:
		if g.dead:
			return false
		var live := g.enemies.filter(func(e): return e.kind != "maid")
		if live.is_empty():
			return true
		live.sort_custom(func(a, b): return a.pos.distance_to(g.pos) < b.pos.distance_to(g.pos))
		var e: Dictionary = live[0]
		var to: Vector2 = e.pos - g.pos
		var diff := wrapf(to.angle() - g.heading, -PI, PI)
		if to.length() < 1.0 and absf(diff) < 0.5:
			g.action()
			g.step(DT, 0.0, 0.0)
		else:
			g.step(DT, 1.0 if absf(diff) < 0.4 and to.length() > 0.7 else 0.0, clampf(diff * 4.0, -1.0, 1.0))
	printerr("  fight failed: pos %s hp %d dead %s enemies %s" % [g.pos, g.hp, g.dead, g.enemies])
	return false


func maid(g: WrenGame) -> Dictionary:
	for e in g.enemies:
		if e.kind == "maid":
			return e
	return {}


# --- tests -------------------------------------------------------------------

func _full_playthrough() -> void:
	var g := WrenGame.new()
	g.new_game()
	check(g.room == "foyer" and g.hp == 6, "starts in foyer")
	# Foyer: lamp from the cabinet, the housekeeper's letter.
	check(path(g, [Vector2(1.6, 4.6), Vector2(1.0, 1.6)]), "walk to cabinet")
	g.events.clear(); g.action()
	check(g.inv.has("lamp"), "lamp taken")
	check(path(g, [Vector2(4, 4.6), Vector2(8.4, 4.8)]), "walk to letter")
	g.action()
	check(g.docs.has("letter"), "letter read")
	# Library: sneak past the sleeping hound, search the desk standing still.
	check(path(g, [Vector2(1.5, 4.6), Vector2(0.1, 4.0)]), "door to library")
	check(g.room == "library", "in library")
	g.set_mood(M.DISCREET)
	check(path(g, [Vector2(5, 3.4), Vector2(1.8, 2.15)]), "sneak to desk")
	g.set_mood(M.NORMAL)
	g.action()
	check(g.inv.has("key") and g.docs.has("journal1"), "key + journal from desk")
	g.set_mood(M.DISCREET)
	check(path(g, [Vector2(5, 3.6), Vector2(8.9, 4.5)]), "sneak out of library")
	check(not g.flags.has("hound_awake"), "hound never woke")
	check(g.room == "foyer", "back in foyer")
	# Dining: fight the gnawers, tonic, kick the cellar door open.
	g.set_mood(M.NORMAL)
	check(path(g, [Vector2(2, 4.6), Vector2(8.5, 4.6), Vector2(9.95, 4.0)]), "door to dining")
	check(g.room == "dining", "in dining")
	check(fight(g), "kill dining gnawers")
	print("  hp after dining fight: %d" % g.hp)
	g.set_mood(M.NORMAL)
	check(path(g, [Vector2(2, 5.6), Vector2(6.2, 5.85)]), "walk to sideboard")
	g.action()
	check(g.inv.has("tonic"), "tonic from sideboard")
	check(walk(g, Vector2(11.1, 5.6)), "walk to cellar door")
	face(g, 0.0)
	g.events.clear(); g.action()
	check(not g.flags.has("cellar_open"), "normal mode only looks at the jammed door")
	g.set_mood(M.AGGRESSIVE)
	g.action()
	check(g.flags.has("cellar_open"), "kick opens the cellar door")
	wait(g, 0.5)
	check(walk(g, Vector2(11.95, 5.6)), "into cellar")
	check(g.room == "cellar", "in cellar")
	# Cellar: gnawers, crate (kick) -> crank, shelf tonic, journal 2.
	check(fight(g), "kill cellar gnawers")
	print("  hp after cellar fight: %d" % g.hp)
	check(walk(g, Vector2(5.7, 4.45)), "walk to crate")
	face(g, PI / 2)
	g.set_mood(M.AGGRESSIVE)
	g.action()
	check(g.inv.has("crank"), "crank from broken crate")
	g.set_mood(M.NORMAL)
	wait(g, 0.5)
	check(path(g, [Vector2(6.9, 2.6)]), "walk to shelf")
	g.action()
	check(g.inv.count("tonic") >= 1, "shelf tonic")
	check(path(g, [Vector2(3.5, 4.0), Vector2(3.5, 6.8)]), "walk to bench")
	g.action()
	check(g.docs.has("journal2"), "journal2")
	check(path(g, [Vector2(1.2, 2.0), Vector2(1.1, 0.6)]), "up the cellar stairs")
	check(g.room == "dining", "back in dining")
	check(g.enemies.is_empty(), "dead gnawers stay dead")
	check(path(g, [Vector2(6, 5.6), Vector2(2, 5.2), Vector2(0.1, 3.5)]), "dining -> foyer")
	check(path(g, [Vector2(8.5, 4.6), Vector2(5, 4.6), Vector2(5, 2.7)]), "up the stairs")
	check(g.room == "upper_hall", "upper hall")
	# Upper hall: sneak past the brass maid, unlock the nursery standing still.
	g.set_mood(M.DISCREET)
	check(path(g, [Vector2(3, 3.8), Vector2(7.5, 3.8)]), "sneak along the hall")
	var mw := 0
	while not (maid(g).pos.x < 4.5 and maid(g).patrol_i == 0) and mw < 600:
		g.step(DT, 0, 0)
		mw += 1
	check(walk(g, Vector2(6, 1.0)), "sneak to nursery door")
	check(maid(g).state != "chase", "maid did not hear the sneak")
	g.set_mood(M.NORMAL)
	g.action()
	check(g.flags.has("nursery_open") and not g.inv.has("key"), "key unlocks nursery")
	g.set_mood(M.DISCREET)
	check(walk(g, Vector2(6, 0.2)), "into nursery")
	check(g.room == "nursery", "in nursery")
	g.set_mood(M.NORMAL)
	check(walk(g, Vector2(3.6, 3.6)), "walk to Elsie")
	g.action()
	check(g.docs.has("elsie"), "Elsie tells the hour")
	check(walk(g, Vector2(3.5, 6.9)), "leave nursery")
	check(g.room == "upper_hall", "hall again")
	# Running leap over the rotten floor.
	g.set_mood(M.DISCREET)
	check(path(g, [Vector2(6, 3.8), Vector2(8.85, 3.0)]), "to the gap edge")
	face(g, 0.0)
	g.set_mood(M.SPORTY)
	g.action()
	wait(g, 1.0)
	check(not g.dead and g.pos.x > 10.8, "jumped the gap")
	check(walk(g, Vector2(12.95, 2.6)), "to tower door")
	check(g.room == "clock_room", "clock room")
	g.set_mood(M.NORMAL)
	check(walk(g, Vector2(4.2, 3.5)), "to the mechanism")
	g.events.clear(); g.action()
	check(_events(g, "clock_ui").size() == 1, "clock UI opens with the crank")
	g.set_clock(4, 15)
	check(g.ended and _events(g, "end").size() == 1, "4:15 ends the game")
	print("  playthrough: %.0f s game time, hp %d, deaths %d" % [g.elapsed, g.hp, g.deaths])


func _hound_wakes_in_normal() -> void:
	var g := WrenGame.new()
	g.new_game()
	g._enter("library", Vector2(8.1, 4.5), PI)
	walk(g, Vector2(5, 3.4))
	walk(g, Vector2(1.8, 2.15))
	check(g.flags.has("hound_awake"), "walking in normal wakes the hound")
	check(fight(g), "an awake hound can be kicked to death")
	check(g.killed.has("library/hound"), "hound recorded as killed")


func _cellar_gates() -> void:
	var g := WrenGame.new()
	g.new_game()
	g._enter("dining", Vector2(11.1, 5.6), 0.0)
	g.killed["dining/g1"] = true
	g.killed["dining/g2"] = true
	g._spawn_enemies()
	g.events.clear()
	walk(g, Vector2(11.95, 5.6))
	check(g.room == "dining" and _keys(g).has("cellar_jammed"), "jammed door blocks")
	g.flags["cellar_open"] = true
	g.pos = Vector2(11.0, 5.6)
	g._msg_cd = 0.0
	g.events.clear()
	walk(g, Vector2(11.95, 5.6))
	check(g.room == "dining" and _keys(g).has("cellar_dark"), "no lamp, no cellar")
	g.inv.append("lamp")
	walk(g, Vector2(11.95, 5.6))
	check(g.room == "cellar", "lamp lets you down")


func _gap_rules() -> void:
	var g := WrenGame.new()
	g.new_game()
	g._enter("upper_hall", Vector2(8.6, 4.2), 0.0)
	g.enemies.clear()
	walk(g, Vector2(10.0, 4.2))
	check(g.pos.x < 9.2 and not g.dead, "walking can't enter the gap")
	g.pos = Vector2(7.5, 4.2)
	g.set_mood(M.SPORTY)
	g.action()
	wait(g, 1.0)
	check(g.dead and _events(g, "dead")[0].k == "fall", "a short leap falls")
	g.retry()
	check(not g.dead and g.room == "upper_hall", "retry after a fall")
	g.pos = Vector2(8.6, 4.2)
	g.heading = 0.0
	g.set_mood(M.NORMAL)
	g.action() # normal = search the gap edge
	check(not g.dead and g.jump_t == 0.0, "normal action doesn't jump")


func _maid_hearing() -> void:
	var g := WrenGame.new()
	g.new_game()
	g._enter("upper_hall", Vector2(5.0, 3.8), PI)
	wait(g, 2.0)
	g.set_mood(M.DISCREET)
	walk(g, Vector2(3.0, 3.8))
	check(maid(g).state == "patrol", "sneaking 2.5 m away is silent")
	g.set_mood(M.NORMAL)
	walk(g, Vector2(5.0, 3.8))
	walk(g, Vector2(3.0, 3.8))
	check(maid(g).state == "chase", "walking near the maid alerts her")
	var hp := g.hp
	g.set_mood(M.AGGRESSIVE)
	for i in 120:
		var to: Vector2 = maid(g).pos - g.pos
		g.step(DT, 0, clampf(wrapf(to.angle() - g.heading, -PI, PI) * 4, -1, 1))
		if to.length() < 1.0:
			g.action()
	check(maid(g).size() > 0, "the maid can't be killed")
	check(g.hp < hp, "the maid hurts")


func _death_and_retry() -> void:
	var g := WrenGame.new()
	g.new_game()
	g.inv.append("tonic")
	g._enter("cellar", Vector2(1.2, 1.5), PI / 2)
	var cp_inv: int = g.checkpoint.inv.size()
	g.hp = 1
	for i in 30 * 20:
		g.step(DT, 0, 0)
		if g.dead:
			break
	check(g.dead and g.deaths == 1, "gnawers can kill you")
	g.retry()
	check(g.room == "cellar" and g.hp == 6 and g.inv.size() == cp_inv, "retry restores checkpoint")
	check(g.deaths == 1, "deaths survive retry")
	g.use_item("tonic")
	check(_keys(g).has("tonic_full"), "tonic refused at full health")
	g.hp = 2
	g.use_item("tonic")
	check(g.hp == 5 and not g.inv.has("tonic"), "tonic heals 3")


func _save_roundtrip() -> void:
	var g := WrenGame.new()
	g.new_game()
	g.inv = ["lamp", "key"]
	g.flags["cellar_open"] = true
	g.killed["dining/g1"] = true
	g._enter("dining", Vector2(3, 5.5), 0.0)
	var cfg := ConfigFile.new()
	cfg.set_value("game", "state", g.to_dict())
	var path := "user://wren_test.cfg"
	cfg.save(path)
	var c2 := ConfigFile.new()
	c2.load(path)
	var h := WrenGame.new()
	h.from_dict(c2.get_value("game", "state"))
	check(h.room == "dining" and h.inv == ["lamp", "key"] and h.flags.has("cellar_open"), "save roundtrip")
	check(h.enemies.size() == 1, "killed enemies stay dead after load")
	var bad := WrenGame.new()
	bad.from_dict({"room": "nowhere", "hp": 99})
	check(bad.room == "foyer" and bad.hp == 6, "corrupt save falls back safely")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func _clock_wrong() -> void:
	var g := WrenGame.new()
	g.new_game()
	g.inv.append("crank")
	g._enter("clock_room", Vector2(4.2, 3.5), 0.0)
	g.set_clock(11, 59)
	check(not g.ended and g.hp == 5, "wrong time hurts, no ending")
	g.set_clock(4, 15)
	check(g.ended, "right time ends")


func _texts_complete() -> void:
	# Every text key the rules can emit exists in both languages.
	var src := FileAccess.get_file_as_string("res://scripts/game.gd") + FileAccess.get_file_as_string("res://scripts/rooms.gd")
	var re := RegEx.new()
	re.compile("\"([a-z0-9]+_[a-z0-9_]+)\"")
	var missing := []
	for m in re.search_all(src):
		var k := m.get_string(1)
		if k.ends_with("_listen") or k.ends_with("_look") or k.ends_with("_kick") or k.ends_with("_take") \
				or k.ends_with("_empty") or k.begins_with("cellar_") or k.begins_with("nursery_") \
				or k.begins_with("hound_") or k.begins_with("maid_") or k.begins_with("mech_") \
				or k.begins_with("clock_") or k.begins_with("tonic_") or k.begins_with("crate_"):
			if k in ["clock_room", "clock_ui", "nursery_door", "nursery_open", "cellar_door", "cellar_open", "hound_awake", "shelf_c"]:
				continue
			if not WrenText.S.has(k):
				missing.append(k)
	for k in ["letter", "journal1", "journal2", "journal3", "treatise", "elsie", "door_locked", "inv_full",
			"nothing_here", "upper_enter", "cellar_enter", "clock_enter", "item_lamp_use", "item_key_use", "item_crank_use"]:
		if not WrenText.S.has(k):
			missing.append(k)
	check(missing.is_empty(), "missing texts: %s" % [missing])
	var bad := []
	for k in WrenText.S:
		var v: Array = WrenText.S[k]
		if v.size() != 2 or str(v[0]) == "" or str(v[1]) == "":
			bad.append(k)
	check(bad.is_empty(), "texts need en+es: %s" % [bad])
