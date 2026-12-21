extends SceneTree
## Sign data integrity: every sign has an image, a known kind and action, a
## valid category, a distractor pool of real actions, and non-empty EN + ES name / action /
## explanation. Actions must be unique per language (a question can never
## show two identical buttons). Every tr("KEY") used by the UI must exist.

var _pass := 0
var _fail := 0


func check(cond: bool, msg: String) -> void:
	if cond:
		_pass += 1
	else:
		_fail += 1
		printerr("FAIL: ", msg)


func _initialize() -> void:
	var rows := _load_csv()
	_catalog()
	_texts(rows)
	_ui_keys(rows)
	print("signs_check: %d passed, %d failed" % [_pass, _fail])
	quit(1 if _fail > 0 else 0)


func _load_csv() -> Dictionary:
	var f := FileAccess.open("res://i18n/strings.csv", FileAccess.READ)
	check(f != null, "strings.csv readable")
	var rows := {}
	var header := f.get_csv_line()
	check(header == PackedStringArray(["keys", "en", "es"]), "csv header keys,en,es")
	while not f.eof_reached():
		var line := f.get_csv_line()
		if line.size() == 1 and line[0] == "":
			continue
		check(line.size() == 3, "csv row has 3 columns: %s" % [line])
		if line.size() >= 3:
			check(not rows.has(line[0]), "duplicate key " + line[0])
			rows[line[0]] = {"en": line[1], "es": line[2]}
	return rows


func _catalog() -> void:
	check(SignCatalog.count() == 227, "all 227 signs (%d)" % SignCatalog.count())
	var seen := {}
	var actions := {}
	for s in SignCatalog.SIGNS:
		var id: String = s.id
		check(not seen.has(id), "unique id " + id)
		seen[id] = true
		check(SignCatalog.KINDS.has(s.kind), "%s has a known kind" % id)
		var action := SignCatalog.action_of(id)
		actions[action] = true
		check(SignCatalog.CATEGORIES.has(SignCatalog.category_of(id)), "%s has a valid category" % id)
		check(load(SignCatalog.texture_path(id)) is Texture2D, "%s has an image" % id)
	for f in ResourceLoader.list_directory("res://signs"):
		check(seen.has(f.get_basename()), "orphan image " + f)
	for a in SignCatalog.ACTIONS:
		check(actions.has(a), "action %s is used" % a)
		var pool: Array = SignCatalog.ACTIONS[a].pool
		check(pool.size() >= 3, "%s pool has >= 3 distractors" % a)
		var pool_seen := {a: true}
		for p in pool:
			check(SignCatalog.ACTIONS.has(p), "%s pool entry %s exists" % [a, p])
			check(not pool_seen.has(p), "%s pool entry %s is itself or duplicated" % [a, p])
			pool_seen[p] = true
	for cat in SignCatalog.CATEGORIES:
		check(SignCatalog.by_category(cat).size() >= 4, "category %s has >= 4 signs" % cat)
	check(not SignCatalog.has_sign("nope"), "unknown id is rejected")


func _texts(rows: Dictionary) -> void:
	var used := {}
	for lang in ["en", "es"]:
		for id in SignCatalog.ids():
			var keys := [SignCatalog.name_key(id), SignCatalog.explain_key(id)]
			if SignCatalog.country_key(id) != "":
				keys.append(SignCatalog.country_key(id))
			for key in keys:
				used[key] = true
				check(rows.has(key), "missing key " + key)
				if rows.has(key):
					var t: String = rows[key][lang]
					check(t.strip_edges() != "", "%s has %s text" % [key, lang])
					check(t.length() <= 140, "%s %s text short enough (%d)" % [key, lang, t.length()])
		var texts := {}
		for a in SignCatalog.ACTIONS:
			var key := SignCatalog.action_key(a)
			used[key] = true
			var t: String = rows.get(key, {}).get(lang, "")
			check(t != "", "%s has %s text" % [key, lang])
			check(t.length() <= 44, "%s %s action fits a button (%d chars)" % [a, lang, t.length()])
			check(not texts.has(t), "%s action '%s' unique (clashes with %s)" % [lang, t, texts.get(t, "")])
			texts[t] = a
	# No orphan sign texts left behind.
	for key in rows:
		if key.length() > 2 and key[1] == "_" and key[0] in ["S", "A", "E", "C"]:
			check(used.has(key), "orphan sign text " + key)
	# Translations actually load.
	for lang in ["es", "en"]:
		TranslationServer.set_locale(lang)
		check(TranslationServer.translate("A_STOP") == rows["A_STOP"][lang], lang + " translation loads")


func _ui_keys(rows: Dictionary) -> void:
	var src := FileAccess.get_file_as_string("res://scripts/main.gd")
	var re := RegEx.create_from_string("tr\\(\"([A-Z_]+)\"\\)")
	var n := 0
	for m in re.search_all(src):
		n += 1
		check(rows.has(m.get_string(1)), "UI key %s in strings.csv" % m.get_string(1))
	check(n > 20, "found UI keys in main.gd (%d)" % n)
	# printf-style keys keep their placeholders in both languages.
	for key in rows:
		var en: String = rows[key].en
		var es: String = rows[key].es
		check(en.count("%d") == es.count("%d") and en.count("%s") == es.count("%s"), "placeholders match in " + key)
