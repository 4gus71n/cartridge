class_name Pack
extends RefCounted
## Loads the bundled puzzle pack for a language and picks the daily puzzle.

const PATHS := {
	"en": "res://data/classic_en.json",
	"es": "res://data/puzzles_es.json",
}


static func load_pack(lang: String) -> Array[Puzzle]:
	var out: Array[Puzzle] = []
	var f := FileAccess.open(PATHS[lang], FileAccess.READ)
	if f == null:
		return out
	var data = JSON.parse_string(f.get_as_text())
	if data is Array:
		for d in data:
			out.append(Puzzle.from_dict(d))
	return out


## Local calendar day number (days since 1970-01-01).
static func today() -> int:
	var t: float = Time.get_unix_time_from_system() + float(Time.get_time_zone_from_system().get("bias", 0)) * 60.0
	return int(floor(t / 86400.0))


## The day's puzzle. A stride coprime with the pack size visits every puzzle
## before any repeats, without serving neighbours on consecutive days.
static func daily_index(pack: Array, day: int) -> int:
	var n := pack.size()
	for s in range(n / 2, 0, -1):
		if _coprime(s, n):
			return posmod(day * s, n)
	return 0


static func _coprime(a: int, b: int) -> bool:
	while b != 0:
		var r := a % b
		a = b
		b = r
	return a == 1


## Formats seconds as m:ss.
static func format_time(seconds: float) -> String:
	var s := int(seconds)
	return "%d:%02d" % [s / 60, s % 60]
