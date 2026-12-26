class_name WrenRooms
## Room data for Wrenfield House. Coordinates are metres in each room's local
## floor plane: x east, z south, origin at the north-west corner.
## Heading: forward = (cos a, sin a); east 0, south PI/2, west PI, north -PI/2.
##
## blocks: [x0, z0, x1, z1, height, kind]  (collide + drawn)
## gaps:   [x0, z0, x1, z1]                (holes in the floor, jump over)
## doors:  {at, r, to, spawn, face, need}  need: "" | "key" | "cellar"
## spots:  {id, p, r, look, listen, kick}  text keys (special ones handled in WrenGame)
## cams:   [{zone: [x0,z0,x1,z1], pos, look}]  zones overlap for hysteresis.
##         Walls between a camera and the room are cut away (not drawn).

const N := -PI / 2
const S := PI / 2
const E := 0.0
const W := PI

const DATA := {
	"foyer": {
		"size": Vector2(10, 8), "floor": "checker", "wall": "green", "listen": "foyer_listen",
		"blocks": [
			[3.5, 0.0, 6.5, 2.0, 1.6, "stairs"],
			[0.2, 0.2, 1.4, 0.9, 1.9, "cabinet"],
			[7.9, 5.6, 8.9, 6.4, 0.8, "table_small"],
			[9.2, 0.8, 9.8, 1.5, 2.3, "gclock"],
			[2.3, 3.4, 2.7, 3.8, 3.2, "pillar"],
			[7.3, 3.4, 7.7, 3.8, 3.2, "pillar"],
		],
		"doors": [
			{"at": Vector2(5, 2.0), "r": 1.0, "to": "upper_hall", "spawn": Vector2(0.9, 2.5), "face": E, "need": "", "stairs": true},
			{"at": Vector2(0, 4), "r": 0.75, "to": "library", "spawn": Vector2(8.1, 4.5), "face": W, "need": "", "listen": "library_door_listen"},
			{"at": Vector2(10, 4), "r": 0.75, "to": "dining", "spawn": Vector2(0.9, 3.5), "face": E, "need": ""},
		],
		"spots": [
			{"id": "cabinet", "p": Vector2(0.8, 1.4), "r": 1.0},
			{"id": "letter", "p": Vector2(8.4, 5.1), "r": 0.9},
			{"id": "gclock", "p": Vector2(8.8, 1.2), "r": 1.0, "look": "gclock_look", "listen": "gclock_listen"},
			{"id": "front_door", "p": Vector2(5, 7.6), "r": 1.0, "look": "front_look", "listen": "front_listen", "kick": "front_kick"},
		],
		"cams": [{"zone": [-1, -1, 5.6, 99], "pos": Vector3(6.2, 5.0, 8.8), "look": Vector3(3.0, 0.0, 3.8)},
			{"zone": [4.4, -1, 99, 99], "pos": Vector3(3.8, 5.0, 8.8), "look": Vector3(7.0, 0.0, 3.8)}],
		"lights": [Vector3(5, 2.6, 4.5)],
	},
	"library": {
		"size": Vector2(9, 9), "floor": "wood", "wall": "red", "listen": "library_listen",
		"blocks": [
			[3.8, 0.0, 8.8, 0.5, 2.8, "shelf"],
			[0.0, 3.0, 0.5, 8.8, 2.8, "shelf"],
			[0.9, 0.7, 2.7, 1.5, 0.85, "desk"],
			[6.0, 6.0, 7.0, 7.0, 1.0, "chair"],
		],
		"doors": [
			{"at": Vector2(9, 4.5), "r": 0.75, "to": "foyer", "spawn": Vector2(0.9, 4), "face": E, "need": ""},
		],
		"spots": [
			{"id": "desk", "p": Vector2(1.8, 2.0), "r": 0.9},
			{"id": "book", "p": Vector2(7.6, 0.9), "r": 1.0},
		],
		"enemies": [{"id": "hound", "kind": "hound", "p": Vector2(3.7, 1.6), "face": W}],
		"cams": [{"pos": Vector3(6.4, 5.4, 9.6), "look": Vector3(3.6, 0.0, 4.2)}],
		"lights": [Vector3(2.5, 2.4, 2.5), Vector3(6.5, 2.6, 6.0)],
	},
	"dining": {
		"size": Vector2(12, 7), "floor": "wood", "wall": "blue", "listen": "dining_listen",
		"blocks": [
			[3.0, 2.6, 9.0, 4.4, 0.8, "table"],
			[4.5, 6.4, 8.0, 7.0, 1.0, "sideboard"],
			[5.2, 0.0, 6.8, 0.4, 1.4, "fireplace"],
		],
		"doors": [
			{"at": Vector2(0, 3.5), "r": 0.75, "to": "foyer", "spawn": Vector2(9.1, 4), "face": W, "need": ""},
			{"at": Vector2(12, 5.6), "r": 0.75, "to": "cellar", "spawn": Vector2(1.2, 1.5), "face": S, "need": "cellar", "listen": "cellar_listen"},
		],
		"spots": [
			{"id": "sideboard", "p": Vector2(6.2, 5.9), "r": 0.9},
			{"id": "table", "p": Vector2(2.5, 3.5), "r": 0.8, "look": "table_look"},
			{"id": "cellar_door", "p": Vector2(11.5, 5.6), "r": 1.0, "listen": "cellar_listen"},
		],
		"enemies": [
			{"id": "g1", "kind": "gnawer", "p": Vector2(7, 1.2), "face": W},
			{"id": "g2", "kind": "gnawer", "p": Vector2(9.8, 5.6), "face": W},
		],
		"cams": [{"zone": [-1, -1, 6.6, 99], "pos": Vector3(7.3, 4.7, 8.0), "look": Vector3(3.0, 0.0, 3.6)},
			{"zone": [5.4, -1, 99, 99], "pos": Vector3(4.7, 4.7, 8.1), "look": Vector3(9.0, 0.0, 3.8)}],
		"lights": [Vector3(6, 2.6, 3.5)],
	},
	"cellar": {
		"size": Vector2(8, 8), "floor": "stone", "wall": "stone", "listen": "cellar_room_listen", "dark": true,
		"blocks": [
			[0.0, 0.0, 2.2, 0.5, 1.2, "stairs"],
			[4.8, 5.0, 6.6, 6.6, 1.0, "crate"],
			[0.4, 6.8, 1.4, 7.8, 1.1, "barrel"],
			[7.4, 1.0, 8.0, 4.5, 2.0, "shelf_c"],
			[2.4, 7.3, 4.6, 8.0, 0.9, "bench"],
		],
		"doors": [
			{"at": Vector2(1.1, 0.5), "r": 0.75, "to": "dining", "spawn": Vector2(10.9, 5.6), "face": W, "need": "", "stairs": true},
		],
		"spots": [
			{"id": "crate", "p": Vector2(5.7, 4.5), "r": 1.0},
			{"id": "shelf_c", "p": Vector2(6.9, 2.6), "r": 1.0},
			{"id": "bench", "p": Vector2(3.5, 6.8), "r": 1.0},
		],
		"enemies": [
			{"id": "c1", "kind": "gnawer", "p": Vector2(4, 3.5), "face": W},
			{"id": "c2", "kind": "gnawer", "p": Vector2(3.0, 5.8), "face": N},
		],
		"cams": [{"pos": Vector3(5.6, 5.0, 8.9), "look": Vector3(3.2, 0.0, 4.0)}],
		"lights": [],
	},
	"upper_hall": {
		"size": Vector2(13, 5), "floor": "carpet", "wall": "green", "listen": "upper_listen",
		"blocks": [
			[2.0, 4.4, 3.0, 5.0, 0.9, "table_small"],
		],
		"gaps": [[9.2, 0.0, 10.8, 5.0]],
		"doors": [
			{"at": Vector2(0, 2.5), "r": 0.75, "to": "foyer", "spawn": Vector2(5, 3.3), "face": S, "need": "", "stairs": true},
			{"at": Vector2(6, 0), "r": 0.75, "to": "nursery", "spawn": Vector2(3.5, 5.9), "face": N, "need": "key", "listen": "nursery_listen"},
			{"at": Vector2(13, 2.5), "r": 0.75, "to": "clock_room", "spawn": Vector2(1.0, 4), "face": E, "need": "", "listen": "clock_listen"},
		],
		"spots": [
			{"id": "nursery_door", "p": Vector2(6, 0.5), "r": 0.9, "listen": "nursery_listen", "kick": "nursery_kick"},
			{"id": "portrait", "p": Vector2(2.5, 0.5), "r": 0.9, "look": "portrait_look"},
			{"id": "gap", "p": Vector2(8.9, 2.5), "r": 1.3, "look": "gap_look", "listen": "gap_listen"},
		],
		"enemies": [{"id": "maid", "kind": "maid", "p": Vector2(8.4, 1.3), "face": W,
			"patrol": [Vector2(3.2, 1.3), Vector2(8.4, 1.3)]}],
		"cams": [{"zone": [-1, -1, 6.8, 99], "pos": Vector3(7.0, 4.0, 6.7), "look": Vector3(3.0, 0.0, 2.6)},
			{"zone": [5.8, -1, 99, 99], "pos": Vector3(5.8, 4.0, 6.7), "look": Vector3(10.5, 0.0, 2.8)}],
		"lights": [Vector3(3.5, 2.6, 2.5), Vector3(11.5, 2.6, 2.5)],
	},
	"nursery": {
		"size": Vector2(7, 7), "floor": "wood", "wall": "pink", "listen": "nursery_room_listen",
		"blocks": [
			[0.4, 0.4, 2.0, 2.8, 0.7, "bed"],
			[5.0, 1.0, 6.0, 1.8, 1.0, "horse"],
			[5.8, 4.0, 6.6, 5.6, 2.2, "wardrobe"],
		],
		"doors": [
			{"at": Vector2(3.5, 7), "r": 0.75, "to": "upper_hall", "spawn": Vector2(6, 1.05), "face": S, "need": ""},
		],
		"spots": [
			{"id": "elsie", "p": Vector2(3.6, 2.4), "r": 1.4, "listen": "nursery_room_listen"},
			{"id": "musicbox", "p": Vector2(5.3, 4.8), "r": 0.9, "look": "musicbox_look"},
			{"id": "bed", "p": Vector2(2.4, 1.6), "r": 0.8, "look": "bed_look"},
		],
		"cams": [{"pos": Vector3(4.9, 4.7, 8.0), "look": Vector3(3.2, 0.0, 3.6)}],
		"lights": [Vector3(3.5, 2.4, 3.0)],
	},
	"clock_room": {
		"size": Vector2(8, 8), "floor": "stone", "wall": "brown", "listen": "clock_listen",
		"blocks": [
			[2.8, 0.6, 5.6, 2.8, 3.5, "mech"],
			[0.6, 0.6, 1.6, 1.6, 1.2, "chair"],
		],
		"doors": [
			{"at": Vector2(0, 4), "r": 0.75, "to": "upper_hall", "spawn": Vector2(12.1, 2.5), "face": W, "need": ""},
		],
		"spots": [
			{"id": "mech", "p": Vector2(4.2, 3.4), "r": 1.1, "listen": "clock_listen"},
			{"id": "wren", "p": Vector2(1.6, 2.2), "r": 1.0},
		],
		"cams": [{"pos": Vector3(5.7, 4.8, 8.4), "look": Vector3(3.6, 0.6, 3.6)}],
		"lights": [Vector3(4.2, 3.0, 4.0)],
	},
}


static func get_room(id: String) -> Dictionary:
	return DATA[id]
