class_name Sfx
extends Node
## Retro blips generated in code (square + noise, like _shared/juice.js).
## Each sound is a list of notes: [wave, f0, f1, start, dur, vol].

const RATE := 22050
const SOUNDS := {
	"dig": [["square", 520, 380, 0.0, 0.05, 0.25]],
	"cascade": [["noise", 0, 0, 0.0, 0.07, 0.18], ["square", 440, 880, 0.0, 0.09, 0.18]],
	"flag": [["square", 880, 880, 0.0, 0.04, 0.2], ["square", 1320, 1320, 0.04, 0.05, 0.2]],
	"unflag": [["square", 660, 440, 0.0, 0.05, 0.18]],
	"boom": [["noise", 0, 0, 0.0, 0.45, 0.5], ["square", 160, 40, 0.0, 0.35, 0.3]],
	"win": [["square", 523, 523, 0.0, 0.08, 0.2], ["square", 659, 659, 0.08, 0.08, 0.2],
		["square", 784, 784, 0.16, 0.08, 0.2], ["square", 1047, 1047, 0.24, 0.2, 0.2]],
	"tap": [["square", 990, 990, 0.0, 0.025, 0.12]],
}

var _players := {}


func play(sound: String) -> void:
	if Settings.muted:
		return
	if not _players.has(sound):
		var p := AudioStreamPlayer.new()
		p.stream = render(SOUNDS[sound])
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
				v = (seed >> 16 & 1) * 2.0 - 1.0
			else:
				phase += lerpf(n[1], n[2], t) / RATE
				v = 1.0 if fmod(phase, 1.0) < 0.5 else -1.0
			mix[start + k] += v * n[5] * (1.0 - t) # linear fade-out
	var data := PackedByteArray()
	data.resize(count * 2)
	for k in count:
		data.encode_s16(k * 2, int(clampf(mix[k], -1.0, 1.0) * 32767))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.data = data
	return wav
