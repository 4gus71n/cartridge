class_name PeekRound
extends RefCounted
## One round of Peekaboo: a scene, its hiding spots and who hides where.
## Rounds 0-1 are free exploring (reveal everyone); later rounds ask for one
## animal ("find me!"). Wrong spots still reveal a friend; nothing ever fails.

const ANIMALS := ["cat", "dog", "bunny", "duck", "bear", "frog", "pig", "mouse"]
const SCENE_ORDER := ["garden", "house", "forest", "pond"]
const SCENES := {
	"garden": ["bush", "box", "rock", "tree", "bush", "rock"],
	"house": ["door", "curtain", "box", "curtain", "door", "box"],
	"forest": ["tree", "bush", "rock", "tree", "bush", "rock"],
	"pond": ["rock", "bush", "tree", "rock", "bush", "box"],
}
const EXPLORE_ROUNDS := 2

var number := 0
var scene := ""
var find_mode := false
var covers: Array = []
var animals: Array = []
var target := ""
var opened: Array = []
var seen: Array = []
var done := false


func _init(n: int) -> void:
	number = n
	var rng := RandomNumberGenerator.new()
	rng.seed = n * 7919 + 17
	scene = SCENE_ORDER[n % SCENE_ORDER.size()]
	find_mode = n >= EXPLORE_ROUNDS
	var count := spot_count(n)
	var pool: Array = SCENES[scene].duplicate()
	_shuffle(pool, rng)
	covers = pool.slice(0, count)
	pool = ANIMALS.duplicate()
	_shuffle(pool, rng)
	animals = pool.slice(0, count)
	if find_mode:
		target = animals[rng.randi_range(0, count - 1)]
	for i in count:
		opened.append(false)
		seen.append(false)


static func spot_count(n: int) -> int:
	return 4 if n < EXPLORE_ROUNDS else [4, 5, 6][(n - EXPLORE_ROUNDS) % 3]


static func _shuffle(a: Array, rng: RandomNumberGenerator) -> void:
	for i in range(a.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t: Variant = a[i]
		a[i] = a[j]
		a[j] = t


## Returns what happened: "reveal", "again" (tapped an open friend),
## "hide" (explore: tuck a friend back), "complete" (explore: everyone seen),
## "found" (find: the wanted animal), or "ignored" (round already over).
func tap(i: int) -> String:
	if done or i < 0 or i >= opened.size():
		return "ignored"
	if find_mode:
		if opened[i]:
			return "again"
		opened[i] = true
		seen[i] = true
		if animals[i] == target:
			done = true
			return "found"
		return "reveal"
	if opened[i]:
		opened[i] = false
		return "hide"
	opened[i] = true
	seen[i] = true
	if not seen.has(false):
		done = true
		return "complete"
	return "reveal"


## Square spot rects: 2 columns, rows of 2 (odd counts put a lone spot in the
## middle row), filling the area below `top`.
static func layout(count: int, size: Vector2, top: float) -> Array:
	var rows: Array = {4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2]}[count]
	var gap := 24.0
	var area_h := size.y - top - gap
	var cell_h := (area_h - gap * (rows.size() - 1)) / rows.size()
	var cell_w := (size.x - gap * 3) / 2.0
	var s := minf(cell_w, cell_h)
	var rects := []
	var y := top
	for cols in rows:
		for c in cols:
			var x: float = size.x / 2.0 - s / 2.0 if cols == 1 \
				else gap + c * (cell_w + gap) + (cell_w - s) / 2.0
			rects.append(Rect2(x, y + (cell_h - s) / 2.0, s, s))
		y += cell_h + gap
	return rects
