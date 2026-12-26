class_name Sfx
extends Node
## Sounds generated in code. Each sound is a list of notes:
## [wave, f0, f1, start, dur, vol]; wave = square | sine | noise | lownoise.

const RATE := 22050
const SOUNDS := {
	"step": [["lownoise", 0, 0, 0.0, 0.07, 0.35]],
	"step_soft": [["lownoise", 0, 0, 0.0, 0.05, 0.08]],
	"tick": [["square", 2400, 2200, 0.0, 0.015, 0.06], ["sine", 900, 900, 0.0, 0.04, 0.1]],
	"door": [["lownoise", 0, 0, 0.0, 0.25, 0.4], ["sine", 120, 70, 0.0, 0.25, 0.4]],
	"stairs": [["lownoise", 0, 0, 0.0, 0.07, 0.3], ["lownoise", 0, 0, 0.18, 0.07, 0.3], ["lownoise", 0, 0, 0.36, 0.07, 0.3]],
	"pickup": [["sine", 660, 660, 0.0, 0.1, 0.25], ["sine", 990, 990, 0.08, 0.18, 0.25]],
	"thud": [["lownoise", 0, 0, 0.0, 0.12, 0.6], ["sine", 110, 50, 0.0, 0.12, 0.6]],
	"whoosh": [["noise", 0, 0, 0.0, 0.12, 0.12]],
	"crash": [["noise", 0, 0, 0.0, 0.4, 0.45], ["lownoise", 0, 0, 0.0, 0.5, 0.6], ["sine", 90, 40, 0.0, 0.4, 0.5]],
	"growl": [["lownoise", 0, 0, 0.0, 0.8, 0.5], ["square", 70, 55, 0.0, 0.8, 0.15]],
	"squeak": [["sine", 2200, 2800, 0.0, 0.06, 0.15], ["sine", 2500, 3100, 0.1, 0.05, 0.12]],
	"clang": [["sine", 880, 870, 0.0, 0.6, 0.35], ["sine", 1320, 1300, 0.0, 0.5, 0.2], ["noise", 0, 0, 0.0, 0.04, 0.3]],
	"hurt": [["square", 300, 120, 0.0, 0.2, 0.25], ["lownoise", 0, 0, 0.0, 0.15, 0.5]],
	"jump": [["noise", 0, 0, 0.0, 0.1, 0.15], ["sine", 200, 400, 0.0, 0.15, 0.15]],
	"land": [["lownoise", 0, 0, 0.0, 0.12, 0.5]],
	"mood": [["sine", 520, 520, 0.0, 0.06, 0.15]],
	"unlock": [["square", 1500, 1500, 0.0, 0.03, 0.15], ["square", 1100, 1100, 0.12, 0.04, 0.18]],
	"drink": [["sine", 300, 500, 0.0, 0.3, 0.2]],
	"chime": [["sine", 523, 523, 0.0, 1.6, 0.3], ["sine", 659, 659, 0.5, 1.6, 0.25], ["sine", 392, 392, 1.0, 1.8, 0.25], ["sine", 523, 523, 1.5, 2.2, 0.3]],
	"grind": [["square", 60, 40, 0.0, 0.7, 0.25], ["noise", 0, 0, 0.0, 0.7, 0.2]],
	"alert": [["sine", 140, 100, 0.0, 0.9, 0.35], ["sine", 147, 104, 0.0, 0.9, 0.3]],
	"page": [["noise", 0, 0, 0.0, 0.08, 0.1]],
	"tap": [["sine", 700, 700, 0.0, 0.03, 0.1]],
}

var _players := {}
var _drone: AudioStreamPlayer


func play(sound: String) -> void:
	if Settings.muted or not SOUNDS.has(sound):
		return
	if not _players.has(sound):
		var p := AudioStreamPlayer.new()
		p.stream = render(SOUNDS[sound])
		p.max_polyphony = 3
		add_child(p)
		_players[sound] = p
	_players[sound].play()


func drone(on: bool) -> void:
	if _drone == null:
		_drone = AudioStreamPlayer.new()
		_drone.stream = _render_drone()
		_drone.volume_db = -10.0
		add_child(_drone)
	if on and not Settings.muted:
		if not _drone.playing:
			_drone.play()
	else:
		_drone.stop()


static func _render_drone() -> AudioStreamWAV:
	var secs := 6.0
	var count := int(secs * RATE)
	var data := PackedByteArray()
	data.resize(count * 2)
	for k in count:
		var t := float(k) / RATE
		var env := 0.6 + 0.4 * sin(TAU * t / secs)
		var v := 0.22 * sin(TAU * 55.0 * t) + 0.14 * sin(TAU * 82.5 * t + sin(TAU * t / 3.0)) + 0.05 * sin(TAU * 110.5 * t)
		data.encode_s16(k * 2, int(clampf(v * env, -1, 1) * 32767))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.data = data
	wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
	wav.loop_end = count
	return wav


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
		var low := 0.0
		for k in len:
			var t := float(k) / len
			var v: float
			if n[0] == "noise" or n[0] == "lownoise":
				seed = (seed * 1103515245 + 12345) & 0x7fffffff
				v = (seed >> 16 & 1) * 2.0 - 1.0
				if n[0] == "lownoise":
					low += (v - low) * 0.08
					v = low * 3.0
			else:
				phase += lerpf(n[1], n[2], t) / RATE
				v = sin(phase * TAU) if n[0] == "sine" else (1.0 if fmod(phase, 1.0) < 0.5 else -1.0)
			mix[start + k] += v * n[5] * (1.0 - t)
	var data := PackedByteArray()
	data.resize(count * 2)
	for k in count:
		data.encode_s16(k * 2, int(clampf(mix[k], -1.0, 1.0) * 32767))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.data = data
	return wav
