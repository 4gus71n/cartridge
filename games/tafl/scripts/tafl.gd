class_name Tafl
extends RefCounted
## Tafl rules, no scene dependency. Attackers move first and try to catch the
## king; defenders try to get him to an escape square. See README for rules.
##
## Moves are ints (from * 100 + to). make()/unmake() are the fast path the AI
## searches with; play()/undo() add the game-level bits on top (history,
## repetition, quiet-move draw, no-moves loss).

const EMPTY := 0
const ATTACKER := 1
const DEFENDER := 2
const KING := 3

const ATTACKERS := 0 ## also the result value when they win
const DEFENDERS := 1 ## also the result value when they win
const DRAW := 2
const NO_RESULT := -1

const QUIET_LIMIT := 80 ## plies without a capture before the game is drawn

const VARIANTS := {
	"brandubh": {
		"edge_escape": false,
		"strong_king": false,
		"rows": [
			"...a...",
			"...a...",
			"...d...",
			"aadKdaa",
			"...d...",
			"...a...",
			"...a...",
		],
	},
	"tablut": {
		"edge_escape": true,
		"strong_king": true,
		"rows": [
			"...aaa...",
			"....a....",
			"....d....",
			"a...d...a",
			"aaddKddaa",
			"a...d...a",
			"....d....",
			"....a....",
			"...aaa...",
		],
	},
}

var variant: String
var n: int
var throne: int
var edge_escape: bool
var cells := PackedByteArray()
var king := -1
var turn := ATTACKERS
var attackers_left := 0
var defenders_left := 0
var result := NO_RESULT
var reason := "" ## king_escaped | king_captured | no_moves | repetition | quiet
var quiet := 0
var history: Array[Dictionary] = []
var seen := {} ## position key -> times reached

var _nbr := PackedInt32Array() ## cell * 4 + dir -> neighbour cell or -1 (0 up, 1 right, 2 down, 3 left)
var _restricted := PackedByteArray() ## only the king may stop here
var _hostile := PackedByteArray() ## captures against it when empty
var _escape := PackedByteArray() ## the king wins by reaching it
var _four_sided := PackedByteArray() ## king needs four attackers around him here


func _init(variant_name: String) -> void:
	variant = variant_name
	var spec: Dictionary = VARIANTS[variant_name]
	var rows: Array = spec.rows
	n = rows.size()
	edge_escape = spec.edge_escape
	throne = n * n / 2
	var total := n * n
	cells.resize(total)
	_restricted.resize(total)
	_hostile.resize(total)
	_escape.resize(total)
	_four_sided.resize(total)
	_nbr.resize(total * 4)
	var steps := [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]
	for c in total:
		var x := c % n
		var y := c / n
		for d in 4:
			var p: Vector2i = Vector2i(x, y) + steps[d]
			var inside := p.x >= 0 and p.y >= 0 and p.x < n and p.y < n
			_nbr[c * 4 + d] = p.y * n + p.x if inside else -1
		var on_edge := x == 0 or y == 0 or x == n - 1 or y == n - 1
		var corner := (x == 0 or x == n - 1) and (y == 0 or y == n - 1)
		var special := corner and not edge_escape
		_restricted[c] = 1 if special or c == throne else 0
		_hostile[c] = _restricted[c]
		_escape[c] = 1 if (on_edge if edge_escape else corner) else 0
		match String(rows[y])[x]:
			"a":
				cells[c] = ATTACKER
				attackers_left += 1
			"d":
				cells[c] = DEFENDER
				defenders_left += 1
			"K":
				cells[c] = KING
				king = c
	if spec.strong_king:
		_four_sided.fill(1)
	_four_sided[throne] = 1
	seen[_key()] = 1


static func move_of(from: int, to: int) -> int:
	return from * 100 + to


static func side_of(piece: int) -> int:
	return ATTACKERS if piece == ATTACKER else DEFENDERS


func is_escape(cell: int) -> bool:
	return _escape[cell] == 1


func is_restricted(cell: int) -> bool:
	return _restricted[cell] == 1


func legal_moves() -> PackedInt32Array:
	var out := PackedInt32Array()
	if result != NO_RESULT:
		return out
	for c in cells.size():
		var p := cells[c]
		if p != EMPTY and side_of(p) == turn:
			_slides(c, p, out)
	return out


func moves_from(cell: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	var p := cells[cell]
	if result == NO_RESULT and p != EMPTY and side_of(p) == turn:
		_slides(cell, p, out)
	return out


func _slides(from: int, piece: int, out: PackedInt32Array) -> void:
	for d in 4:
		var c := _nbr[from * 4 + d]
		while c >= 0 and cells[c] == EMPTY:
			if piece == KING or _restricted[c] == 0:
				out.append(from * 100 + c)
			c = _nbr[c * 4 + d]


## Applies a legal move. Returns the undo token: one 9-bit slot per captured
## piece (cell + 1 | piece << 7); at most three captures fit a single move.
func make(m: int) -> int:
	var to := m % 100
	var piece := cells[m / 100]
	var mine := turn
	cells[m / 100] = EMPTY
	cells[to] = piece
	if piece == KING:
		king = to
		if _escape[to] == 1:
			result = DEFENDERS
			reason = "king_escaped"
	var token := 0
	var shift := 0
	for d in 0 if piece == KING else 4: # the king is unarmed
		var a := _nbr[to * 4 + d]
		if a < 0:
			continue
		var victim := cells[a]
		if victim == EMPTY or victim == KING or side_of(victim) == mine:
			continue
		var b := _nbr[a * 4 + d]
		if b < 0:
			continue
		var far := cells[b]
		if (far == EMPTY and _hostile[b] == 1) or (far != EMPTY and far != KING and side_of(far) == mine):
			token |= (a + 1 | victim << 7) << shift
			shift += 9
			cells[a] = EMPTY
			if victim == ATTACKER:
				attackers_left -= 1
			else:
				defenders_left -= 1
	if mine == ATTACKERS and _king_taken(to):
		result = ATTACKERS
		reason = "king_captured"
	turn = 1 - mine
	return token


func unmake(m: int, token: int) -> void:
	var from := m / 100
	var to := m % 100
	var piece := cells[to]
	cells[to] = EMPTY
	cells[from] = piece
	if piece == KING:
		king = from
	while token != 0:
		var victim := (token >> 7) & 3
		cells[(token & 127) - 1] = victim
		if victim == ATTACKER:
			attackers_left += 1
		else:
			defenders_left += 1
		token >>= 9
	turn = 1 - turn
	result = NO_RESULT


## On a strong-king board or on the throne he needs four attackers (the empty
## throne can stand in for one); otherwise two on opposite sides, or one against
## a corner. The throne is no anvil for those: a single attacker beside it would
## catch him. `to` is the attacker that just moved.
func _king_taken(to: int) -> bool:
	if _four_sided[king] == 1:
		for d in 4:
			var c := _nbr[king * 4 + d]
			if c != throne and cells[c] != ATTACKER:
				return false
		return true
	for d in 4:
		if _nbr[king * 4 + d] == to:
			var other := _nbr[king * 4 + (d + 2) % 4]
			if other < 0 or other == throne:
				return false
			return cells[other] == ATTACKER or _hostile[other] == 1
	return false


## Directions in which the king has a clear run to an escape square.
func open_routes(from := -1) -> int:
	var count := 0
	var start := king if from < 0 else from
	for d in 4:
		var c := _nbr[start * 4 + d]
		while c >= 0 and (cells[c] == EMPTY or c == king):
			if _escape[c] == 1:
				count += 1
				break
			c = _nbr[c * 4 + d]
	return count


func would_capture(m: int) -> bool:
	var token := make(m)
	var won := result == ATTACKERS
	unmake(m, token)
	return token != 0 or won


## make() + game-level bookkeeping. Returns the captured [cell, piece] pairs.
func play(m: int) -> Array:
	var prev := {"m": m, "quiet": quiet}
	var token := make(m)
	prev.token = token
	history.append(prev)
	var captured := []
	var t := token
	while t != 0:
		captured.append([(t & 127) - 1, (t >> 7) & 3])
		t >>= 9
	quiet = 0 if token != 0 else quiet + 1
	var key := _key()
	seen[key] = seen.get(key, 0) + 1
	if result == NO_RESULT:
		if legal_moves().is_empty():
			result = 1 - turn
			reason = "no_moves"
		elif seen[key] >= 3:
			result = DRAW
			reason = "repetition"
		elif quiet >= QUIET_LIMIT:
			result = DRAW
			reason = "quiet"
	return captured


func undo() -> void:
	var prev: Dictionary = history.pop_back()
	seen[_key()] -= 1
	unmake(prev.m, prev.token)
	quiet = prev.quiet


func moves_played() -> Array:
	return history.map(func(h: Dictionary) -> int: return h.m)


## Would playing `m` reach a position already seen twice (third repetition)?
func repeats(m: int) -> bool:
	var token := make(m)
	var hit: bool = seen.get(_key(), 0) >= 2
	unmake(m, token)
	return hit


func _key() -> String:
	return cells.hex_encode() + str(turn)
