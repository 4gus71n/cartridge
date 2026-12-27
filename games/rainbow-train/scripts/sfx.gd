class_name Sfx
extends Node
## Soft toy sounds generated in code. Each sound: [wave, f0, f1, start, dur, vol].

const RATE := 22050
const NOTES := [523.0, 587.0, 659.0, 784.0, 880.0, 1047.0] # one per paint pot
const SOUNDS := {
	"toot": [["tri", 587, 600, 0.0, 0.22, 0.22], ["tri", 740, 755, 0.0, 0.22, 0.18],
		["tri", 880, 900, 0.0, 0.22, 0.14], ["tri", 587, 600, 0.28, 0.4, 0.22],
		["tri", 740, 755, 0.28, 0.4, 0.18], ["tri", 880, 900, 0.28, 0.4, 0.14]],
	"splash": [["noise", 0, 0, 0.0, 0.16, 0.16], ["sine", 700, 260, 0.0, 0.18, 0.35]],
	"chug": [["noise", 0, 0, 0.0, 0.07, 0.08]],
	"sparkle": [["sine", 1319, 1319, 0.0, 0.08, 0.2], ["sine", 1760, 1760, 0.07, 0.14, 0.2]],
	"cheer": [["tri", 523, 523, 0.0, 0.12, 0.25], ["tri", 659, 659, 0.12, 0.12, 0.25],
		["tri", 784, 784, 0.24, 0.12, 0.25], ["tri", 1047, 1047, 0.36, 0.35, 0.25],
		["sine", 1319, 1319, 0.36, 0.35, 0.12]],
	"boop": [["sine", 330, 520, 0.0, 0.12, 0.3]],
}

var _players := {}


func play(sound: String) -> void:
	if Settings.muted:
		return
	if not _players.has(sound):
		var p := AudioStreamPlayer.new()
		var notes: Array = SOUNDS.get(sound, [])
		if sound.begins_with("pot"):
			var f: float = NOTES[int(sound.substr(3))]
			notes = [["sine", f, f, 0.0, 0.18, 0.3], ["sine", f * 2, f * 2, 0.0, 0.1, 0.08]]
		p.stream = render(notes)
		add_child(p)
		_players[sound] = p
	_players[sound].play()


static func render(notes: Array) -> AudioStreamWAV:
	var total := 0.0
	for n in notes:
		total = maxf(total, n[3] + n[4])
	var count := int(total * RATE) + 1
	var mix := PackedFloat32Array()
	mix.resize(count)
	var seed := 12345
	for n in notes:
		var start := int(n[3] * RATE)
		var len := int(n[4] * RATE)
		var phase := 0.0
		for k in len:
			var t := float(k) / len
			var v: float
			if n[0] == "noise":
				seed = (seed * 1103515245 + 12345) & 0x7fffffff
				v = float(seed >> 8 & 0xff) / 127.5 - 1.0
			else:
				phase += lerpf(n[1], n[2], t) / RATE
				var ph := fmod(phase, 1.0)
				match n[0]:
					"sine": v = sin(TAU * ph)
					"tri": v = 4.0 * absf(ph - 0.5) - 1.0
					_: v = 1.0 if ph < 0.5 else -1.0
			var env := minf(1.0, k / 120.0) * (1.0 - t) # tiny attack, linear fade
			if start + k < count:
				mix[start + k] += v * n[5] * env
	var data := PackedByteArray()
	data.resize(count * 2)
	for k in count:
		data.encode_s16(k * 2, int(clampf(mix[k], -1.0, 1.0) * 32767))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.data = data
	return wav
