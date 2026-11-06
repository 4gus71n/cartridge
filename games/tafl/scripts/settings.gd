extends Node
## Persistent settings: language, menu choices, record, and the game in progress
## (stored as its move list; replaying it rebuilds the board and undo history).
## Saved via CartridgeStore (app storage bridge; user:// fallback).

## Not settings.cfg: every game in the app shares one origin, so user:// is shared
## too, and other games keep their own [game] saved in that file.
const PATH := "user://tafl.cfg"

var language := "en"
var variant := "brandubh"
var seat := Tafl.DEFENDERS ## Tafl side, or Tafl.DRAW for two players
var level := 1
var seen_rules := false
var record := {} ## "variant/seat/level" -> [wins, losses, draws]
var saved := {} ## {variant, seat, level, moves} or empty
var _path := PATH
var _cfg := ConfigFile.new()


func _ready() -> void:
	load_from(PATH)


func load_from(path: String) -> void:
	_path = path
	_cfg = ConfigFile.new()
	language = _default_language()
	if CartridgeStore.load_cfg(_cfg, path) == OK:
		language = _cfg.get_value("general", "language", language)
		variant = _cfg.get_value("general", "variant", variant)
		seat = _cfg.get_value("general", "seat", seat)
		level = _cfg.get_value("general", "level", level)
		seen_rules = _cfg.get_value("general", "seen_rules", false)
		record = _cfg.get_value("records", "record", {})
		saved = _cfg.get_value("game", "saved", {})
	TranslationServer.set_locale(language)


func _default_language() -> String:
	return "es" if OS.get_locale_language() == "es" else "en"


func set_language(lang: String) -> void:
	language = lang
	TranslationServer.set_locale(lang)
	save()


func record_key() -> String:
	return "%s/%d/%d" % [variant, seat, level]


func add_result(slot: int) -> void: ## 0 win, 1 loss, 2 draw
	var row: Array = record.get(record_key(), [0, 0, 0])
	row[slot] += 1
	record[record_key()] = row
	save()


func save() -> void:
	_cfg.set_value("general", "language", language)
	_cfg.set_value("general", "variant", variant)
	_cfg.set_value("general", "seat", seat)
	_cfg.set_value("general", "level", level)
	_cfg.set_value("general", "seen_rules", seen_rules)
	_cfg.set_value("records", "record", record)
	_cfg.set_value("game", "saved", saved)
	CartridgeStore.save_cfg(_cfg, _path)
