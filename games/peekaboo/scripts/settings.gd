extends Node
## Persistent settings: language (device locale) + how many rounds were played,
## so the explore -> find progression survives closing the app.

const PATH := "user://settings.cfg"

var language := "en"
var rounds := 0
var _cfg := ConfigFile.new()


func _ready() -> void:
	language = "es" if OS.get_locale_language() == "es" else "en"
	if CartridgeStore.load_cfg(_cfg, PATH) == OK:
		rounds = _cfg.get_value("progress", "rounds", 0)
	TranslationServer.set_locale(language)


func save() -> void:
	_cfg.set_value("progress", "rounds", rounds)
	CartridgeStore.save_cfg(_cfg, PATH)
