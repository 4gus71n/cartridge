extends SceneTree
## Game-flow logic: the daily mapping, save/resume through CartridgeStore and
## tolerance of saves from an older build.

var _pass := 0
var _fail := 0


func check(cond: bool, msg: String) -> void:
	if cond:
		_pass += 1
	else:
		_fail += 1
		printerr("FAIL: ", msg)


func _settings_at(name: String):
	var st = load("res://scripts/settings.gd").new()
	var path := OS.get_environment("TMPDIR").path_join("crossword-work/" + name)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	DirAccess.remove_absolute(path)
	st.path = path
	st.load_settings()
	return st


func _initialize() -> void:
	var packs := {}
	for lang in ["en", "es"]:
		packs[lang] = Pack.load_pack(lang)

	for lang in ["en", "es"]:
		var pack: Array[Puzzle] = packs[lang]
		check(pack.size() > 1, "%s pack loaded" % lang)
		# the daily walks the whole pack before repeating
		var seen := {}
		for day in range(20000, 20000 + pack.size()):
			seen[Pack.daily_index(pack, day)] = true
		check(seen.size() == pack.size(), "%s daily covers all %d puzzles (saw %d)" % [lang, pack.size(), seen.size()])
		check(Pack.daily_index(pack, 20123) == Pack.daily_index(pack, 20123), "%s daily is deterministic" % lang)

	# --- save / resume ----------------------------------------------------
	var pack_en: Array[Puzzle] = packs["en"]
	var p: Puzzle = pack_en[0]
	var st3 = _settings_at("flow_save.cfg")
	var b := Board.new(p)
	b.type_letter("A")
	b.elapsed = 12.0
	st3.save_progress(p.id, b.to_dict())
	var st4 = load("res://scripts/settings.gd").new()
	st4.path = st3.path
	st4.load_settings()
	check(st4.progress.has(p.id), "progress survives a reload (force-stop)")
	var r := Board.from_dict(p, st4.progress[p.id])
	check(r.filled_count() == 1 and is_equal_approx(r.elapsed, 12.0), "board resumes where it was")

	# --- saves from an older build ---------------------------------------
	st4.progress["en-01"] = {"letters": "....."}        # v1 id, gone from this build
	st4.last["en"] = "en-01"
	st4.best["en-99"] = 12.0
	var ids := {}
	for q in pack_en:
		ids[q.id] = true
	st4.drop_unknown(ids)
	check(not st4.progress.has("en-01"), "unknown in-progress id is dropped")
	check(not st4.last.has("en"), "unknown 'last played' id is dropped")
	check(st4.progress.has(p.id), "known id is kept")
	check(st4.best.has("en-99"), "unknown best times are harmless and kept")
	# garbage in the save file must not crash
	var st5 = _settings_at("flow_junk.cfg")
	var cfg := ConfigFile.new()
	cfg.set_value("general", "language", 7)
	cfg.set_value("records", "best", "not a dictionary")
	cfg.set_value("records", "progress", [1, 2, 3])
	CartridgeStore.save_cfg(cfg, st5.path)
	st5.load_settings()
	check(st5.best.is_empty() and st5.progress.is_empty(), "corrupt save loads as empty")
	check(st5.best_time("nope") < 0, "missing records read as -1")
	st3.free()
	st4.free()
	st5.free()
	print("flow_check: %d passed, %d failed" % [_pass, _fail])
	quit(1 if _fail > 0 else 0)
