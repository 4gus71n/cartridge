extends Node
## Settings + the saved game, both through CartridgeStore (app bridge; user:// fallback).

const PATH := "user://settings.cfg"
const SAVE_PATH := "user://wrenfield_save.cfg"

var language := "en"
var muted := false
var seen_how := false
var _cfg := ConfigFile.new()


func _ready() -> void:
	if CartridgeStore.load_cfg(_cfg, PATH) == OK:
		language = _cfg.get_value("general", "language", _default_language())
		muted = _cfg.get_value("general", "muted", false)
		seen_how = _cfg.get_value("general", "seen_how", false)
	else:
		language = _default_language()
	WrenText.lang = language


func _default_language() -> String:
	return "es" if OS.get_locale_language() == "es" else "en"


func set_language(lang: String) -> void:
	language = lang
	WrenText.lang = lang
	save()


func save() -> void:
	_cfg.set_value("general", "language", language)
	_cfg.set_value("general", "muted", muted)
	_cfg.set_value("general", "seen_how", seen_how)
	CartridgeStore.save_cfg(_cfg, PATH)


func has_game() -> bool:
	return CartridgeStore.exists(SAVE_PATH)


func load_game() -> Dictionary:
	var c := ConfigFile.new()
	if CartridgeStore.load_cfg(c, SAVE_PATH) != OK:
		return {}
	var d: Variant = c.get_value("game", "state", {})
	return d if d is Dictionary else {}


func save_game(state: Dictionary) -> void:
	var c := ConfigFile.new()
	c.set_value("game", "state", state)
	CartridgeStore.save_cfg(c, SAVE_PATH)


func clear_game() -> void:
	CartridgeStore.remove(SAVE_PATH)
