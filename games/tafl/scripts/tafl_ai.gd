class_name TaflAI
extends RefCounted
## Iterative-deepening negamax. GDScript has no threads on web, so the search
## runs one root move per slice: call begin(), then step(ms) once a frame until
## it returns true, then read `best`.

static var LEVELS := [
	{"depth": 1, "noise": 90, "ms": 400}, # easy: sees wins, misses threats
	{"depth": 2, "noise": 15, "ms": 800},
	{"depth": 6, "noise": 0, "ms": 1600},
]
const WIN := 1000000
const INF := 2000000

var best := -1
var nodes := 0
var reached := 0 ## deepest completed depth

var _g: Tafl
var _sign := 1
var _level: Dictionary
var _rng: RandomNumberGenerator
var _root: Array = [] ## [score, move], best first after each iteration
var _partial: Array = []
var _i := 0
var _depth := 1
var _alpha := -INF
var _deadline := 0
var _aborted := false
var _done := false
var _order := PackedInt32Array()
var _guards := PackedInt32Array()


func begin(game: Tafl, level: int, rng: RandomNumberGenerator) -> void:
	_g = game
	_level = LEVELS[level]
	_rng = rng
	_sign = 1 if game.turn == Tafl.DEFENDERS else -1
	_deadline = Time.get_ticks_usec() + _level.ms * 1000
	_root.clear()
	var moves := game.legal_moves()
	for i in moves.size():
		_root.append([0, moves[i]])
	_root.shuffle()
	_i = 0
	_depth = 1
	_alpha = -INF
	_partial = []
	_aborted = false
	nodes = 0
	reached = 0
	best = -1
	_done = _root.is_empty()
	_guards = PackedInt32Array()
	if not game.edge_escape:
		# The three cells that seal a corner: (2,0), (1,1), (0,2) and mirrors.
		var far := game.n - 1
		for p: Vector2i in [Vector2i(2, 0), Vector2i(1, 1), Vector2i(0, 2)]:
			for q: Vector2i in [p, Vector2i(far - p.x, p.y), Vector2i(p.x, far - p.y), Vector2i(far - p.x, far - p.y)]:
				_guards.append(q.y * game.n + q.x)


## Runs root moves for about `ms`. True once `best` is final.
func step(ms: int) -> bool:
	var stop := Time.get_ticks_usec() + ms * 1000
	while not _done:
		_search_next_root()
		if Time.get_ticks_usec() >= stop:
			break
	return _done


func _search_next_root() -> void:
	var entry: Array = _root[_i]
	var m: int = entry[1]
	var score := 0
	if not _g.repeats(m):
		var token := _g.make(m)
		score = -_search(_depth - 1, -INF, -_alpha, 1)
		_g.unmake(m, token)
	if _aborted:
		_finish()
		return
	if _level.noise == 0: # noisy levels need exact scores on every root move
		if _i > 0 and score <= _alpha:
			score = _alpha - 1 # a pruned move's score is only a bound: it must not tie the best
		_alpha = maxi(_alpha, score)
	_partial.append([score, m])
	_i += 1
	if _i < _root.size():
		return
	_root = _partial
	_root.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0])
	_partial = []
	reached = _depth
	_i = 0
	_alpha = -INF
	_depth += 1
	var forced: bool = abs(_root[0][0]) > WIN / 2
	if forced or _depth > _level.depth or Time.get_ticks_usec() > _deadline:
		_finish()


func _finish() -> void:
	_done = true
	if reached == 0: # never completed depth 1: settle for what was searched
		_root = _partial if not _partial.is_empty() else _root
		_root.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0])
	best = _root[0][1]
	if _level.noise > 0 and abs(_root[0][0]) < WIN / 2:
		var top := -INF
		for e: Array in _root:
			if abs(e[0]) > WIN / 2:
				continue # never blunder a forced loss away by noise
			var v: int = e[0] + _rng.randi_range(0, _level.noise)
			if v > top:
				top = v
				best = e[1]


func _search(depth: int, alpha: int, beta: int, ply: int) -> int:
	nodes += 1
	if nodes & 255 == 0 and Time.get_ticks_usec() > _deadline and reached > 0:
		_aborted = true
		return 0
	var g := _g
	if g.result != Tafl.NO_RESULT:
		return ply - WIN # the side to move just lost: every terminal make() is a win for the mover
	if depth == 0:
		return evaluate(g) * (1 if g.turn == Tafl.DEFENDERS else -1)
	var moves := g.legal_moves()
	if moves.is_empty():
		return ply - WIN
	# ponytail: no transposition table or killers; add them if Hard feels shallow on 9×9
	_sort_moves(moves)
	var score := -INF
	var i := moves.size()
	while i > 0:
		i -= 1
		var m: int = moves[i] % 10000
		var token := g.make(m)
		var v := -_search(depth - 1, -beta, -alpha, ply + 1)
		g.unmake(m, token)
		if _aborted:
			return 0
		score = maxi(score, v)
		alpha = maxi(alpha, v)
		if alpha >= beta:
			break
	return score


## Packs an ordering rank above the move so the native int sort does the work.
func _sort_moves(moves: PackedInt32Array) -> void:
	var g := _g
	var k := g.king
	var n := g.n
	for i in moves.size():
		var m := moves[i]
		var rank := 0
		if m / 100 == k:
			rank = 2
		else:
			var to := m % 100
			var d: int = abs(to % n - k % n) + abs(to / n - k / n)
			rank = 1 if d == 1 else 0
		moves[i] = rank * 10000 + m
	moves.sort()


## Static score from the defenders' side.
func evaluate(g: Tafl) -> int:
	var k := g.king
	var score := g.defenders_left * 130 - g.attackers_left * 90
	var open := g.open_routes()
	if open > 0:
		if g.turn == Tafl.DEFENDERS:
			return 50000
		score += 40000 if open >= 2 else 250
	# Squares the king can reach that have a clear run out next move.
	var reach := PackedInt32Array()
	g._slides(k, Tafl.KING, reach)
	score += reach.size() * 6
	for i in reach.size():
		var routes := g.open_routes(reach[i] % 100)
		score += routes * 60
		if routes >= 2:
			score += 900 # a fork: one more king move and only one route can be blocked
	var x := k % g.n
	var y := k / g.n
	var far := g.n - 1
	for d in 4:
		var c := g._nbr[k * 4 + d]
		if c >= 0 and g.cells[c] == Tafl.ATTACKER:
			score -= 35
	if g.edge_escape:
		score -= mini(mini(x, far - x), mini(y, far - y)) * 10
	else:
		score -= (mini(x, far - x) + mini(y, far - y)) * 8
		for i in _guards.size():
			if g.cells[_guards[i]] == Tafl.ATTACKER:
				score -= 30
	return score
