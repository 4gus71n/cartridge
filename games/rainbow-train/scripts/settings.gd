extends Node
## Persistent settings: mute + trains painted. Saved via CartridgeStore.

const PATH := "user://settings.cfg"

var muted := false
var trains := 0
var _cfg := ConfigFile.new()


func _ready() -> void:
	if CartridgeStore.load_cfg(_cfg, PATH) == OK:
		muted = _cfg.get_value("general", "muted", false)
		trains = _cfg.get_value("general", "trains", 0)


func save() -> void:
	_cfg.set_value("general", "muted", muted)
	_cfg.set_value("general", "trains", trains)
	CartridgeStore.save_cfg(_cfg, PATH)
