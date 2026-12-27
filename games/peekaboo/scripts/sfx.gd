class_name Sfx
extends Node
## Soft toddler sounds synthesised in code (warm sine "voice", no harsh squares).
## A note is [f0, f1, start, dur, vol, vibrato].

const RATE := 22050
const PITCH := {"cat": 900, "dog": 600, "bunny": 1100, "duck": 760, "bear": 430,
	"frog": 520, "pig": 680, "mouse": 1300}

var _players := {}


func play(sound: String) -> void:
	if not _players.has(sound):
		var p := AudioStreamPlayer.new()
		p.stream = render(notes_for(sound))
		add_child(p)
		_players[sound] = p
	_players[sound].play()


static func notes_for(sound: String) -> Array:
	match sound:
		"peek": # pee-ka-BOO!
			return [[700, 730, 0.0, 0.1, 0.3, 0.0], [560, 560, 0.12, 0.08, 0.3, 0.0],
				[880, 1200, 0.24, 0.24, 0.35, 0.02]]
		"hide":
			return [[900, 380, 0.0, 0.26, 0.22, 0.0]]
		"pop":
			return [[320, 900, 0.0, 0.07, 0.3, 0.0]]
		"yay":
			return [[523, 523, 0.0, 0.1, 0.25, 0.0], [659, 659, 0.1, 0.1, 0.25, 0.0],
				[784, 784, 0.2, 0.1, 0.25, 0.0], [1047, 1568, 0.3, 0.4, 0.3, 0.03]]
	# giggle_<animal>: "hee-hee-hee-hee", a little lower each time
	var base: float = PITCH.get(sound.trim_prefix("giggle_"), 800)
	var out := []
	for k in 4:
		out.append([base * (1.3 - 0.08 * k), base * (1.08 - 0.08 * k), k * 0.12, 0.085, 0.3, 0.05])
	return out


static func render(notes: Array) -> AudioStreamWAV:
	var total := 0.0
	for n in notes:
		total = maxf(total, n[2] + n[3])
	var count := int(total * RATE) + 1
	var mix := PackedFloat32Array()
	mix.resize(count)
	for n in notes:
		var start := int(n[2] * RATE)
		var len := int(n[3] * RATE)
		var phase := 0.0
		for k in len:
			var t := float(k) / len
			var f: float = lerpf(n[0], n[1], t) * (1.0 + n[5] * sin(TAU * 22.0 * k / RATE))
			phase += f / RATE
			var v := sin(TAU * phase) + 0.35 * sin(2 * TAU * phase) + 0.12 * sin(3 * TAU * phase)
			var env := minf(1.0, k / (0.008 * RATE)) * pow(1.0 - t, 1.3)
			mix[start + k] += v * 0.7 * n[4] * env
	var data := PackedByteArray()
	data.resize(count * 2)
	for k in count:
		data.encode_s16(k * 2, int(clampf(mix[k], -1.0, 1.0) * 32767))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.data = data
	return wav
