class_name WrenModels
## Flat-shaded low-poly models built from primitives. Every model faces +X with
## its origin at the feet. Animated parts are named pivots (see WrenView.animate).

static var _mats := {}


static func mat(c: Color, glow := 0.0, alpha := 1.0) -> StandardMaterial3D:
	var key := "%s/%s/%s" % [c.to_html(), glow, alpha]
	if _mats.has(key):
		return _mats[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(c, alpha)
	m.roughness = 1.0
	m.metallic_specular = 0.1
	if glow > 0.0:
		m.emission_enabled = true
		m.emission = c
		m.emission_energy_multiplier = glow
	if alpha < 1.0:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_mats[key] = m
	return m


## Deindex + regenerate normals: every face gets its own normal (faceted look).
static func facet(mesh: PrimitiveMesh) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.create_from(mesh, 0)
	st.deindex()
	st.generate_normals()
	return st.commit()


static func box(parent: Node3D, size: Vector3, c: Color, at: Vector3, rot := Vector3.ZERO, name := "") -> MeshInstance3D:
	var m := BoxMesh.new()
	m.size = size
	return _add(parent, m, c, at, rot, name)


static func cyl(parent: Node3D, top: float, bottom: float, h: float, segs: int, c: Color, at: Vector3, rot := Vector3.ZERO) -> MeshInstance3D:
	var m := CylinderMesh.new()
	m.top_radius = top
	m.bottom_radius = bottom
	m.height = h
	m.radial_segments = segs
	m.rings = 0
	return _add(parent, facet(m), c, at, rot)


static func ball(parent: Node3D, r: float, c: Color, at: Vector3, segs := 6, scale := Vector3.ONE) -> MeshInstance3D:
	var m := SphereMesh.new()
	m.radius = r
	m.height = r * 2
	m.radial_segments = segs
	m.rings = 3
	var mi := _add(parent, facet(m), c, at)
	mi.scale = scale
	return mi


static func _add(parent: Node3D, mesh: Mesh, c: Color, at: Vector3, rot := Vector3.ZERO, name := "") -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat(c)
	mi.position = at
	mi.rotation = rot
	if name != "":
		mi.name = name
	parent.add_child(mi)
	return mi


static func pivot(parent: Node3D, name: String, at: Vector3) -> Node3D:
	var p := Node3D.new()
	p.name = name
	p.position = at
	parent.add_child(p)
	return p


# --- characters ---------------------------------------------------------------

const SKIN := Color(0.86, 0.68, 0.55)
const COAT := Color(0.42, 0.33, 0.22)
const COAT_DARK := Color(0.30, 0.23, 0.15)


static func iris() -> Node3D:
	var root := Node3D.new()
	var body := pivot(root, "body", Vector3.ZERO)
	for side in [-1, 1]:
		var leg := pivot(body, "leg_l" if side < 0 else "leg_r", Vector3(0, 0.8, 0.09 * side))
		box(leg, Vector3(0.12, 0.62, 0.11), Color(0.55, 0.45, 0.40), Vector3(0, -0.4, 0))
		box(leg, Vector3(0.2, 0.08, 0.11), Color(0.12, 0.08, 0.06), Vector3(0.04, -0.76, 0))
	cyl(body, 0.17, 0.26, 0.5, 6, COAT, Vector3(0, 0.78, 0))
	box(body, Vector3(0.24, 0.44, 0.36), COAT, Vector3(0, 1.22, 0))
	box(body, Vector3(0.05, 0.4, 0.06), COAT_DARK, Vector3(0.12, 1.2, 0))
	box(body, Vector3(0.2, 0.08, 0.3), COAT_DARK, Vector3(0, 1.02, 0))  # belt
	box(body, Vector3(0.18, 0.09, 0.26), Color(0.9, 0.9, 0.85), Vector3(0, 1.45, 0), Vector3.ZERO, "scarf")
	for side in [-1, 1]:
		var arm := pivot(body, "arm_l" if side < 0 else "arm_r", Vector3(0, 1.4, 0.22 * side))
		box(arm, Vector3(0.1, 0.5, 0.1), COAT, Vector3(0, -0.24, 0))
		box(arm, Vector3(0.08, 0.08, 0.08), SKIN, Vector3(0, -0.52, 0))
	var head := pivot(body, "head", Vector3(0, 1.58, 0))
	ball(head, 0.11, SKIN, Vector3(0.0, 0, 0), 6, Vector3(1.0, 1.15, 0.95))
	box(head, Vector3(0.14, 0.16, 0.26), Color(0.22, 0.12, 0.08), Vector3(-0.06, -0.02, 0))  # bob hair
	cyl(head, 0.1, 0.14, 0.1, 7, Color(0.45, 0.12, 0.14), Vector3(0, 0.1, 0))  # cloche
	cyl(head, 0.17, 0.17, 0.02, 7, Color(0.38, 0.1, 0.12), Vector3(0.02, 0.05, 0))
	return root


static func hound() -> Node3D:
	var wax := Color(0.86, 0.8, 0.62)
	var root := Node3D.new()
	var body := pivot(root, "body", Vector3(0, 0.0, 0))
	box(body, Vector3(0.8, 0.32, 0.3), wax, Vector3(0, 0.5, 0))
	box(body, Vector3(0.3, 0.36, 0.32), wax.darkened(0.08), Vector3(0.28, 0.56, 0))
	var head := pivot(body, "head", Vector3(0.45, 0.66, 0))
	box(head, Vector3(0.28, 0.22, 0.22), wax, Vector3(0.1, 0.04, 0))
	box(head, Vector3(0.18, 0.12, 0.14), wax.darkened(0.1), Vector3(0.28, -0.02, 0))
	box(head, Vector3(0.08, 0.16, 0.06), wax.darkened(0.2), Vector3(0.02, 0.12, 0.1), Vector3(0.3, 0, 0))
	box(head, Vector3(0.08, 0.16, 0.06), wax.darkened(0.2), Vector3(0.02, 0.12, -0.1), Vector3(-0.3, 0, 0))
	var eyes := box(head, Vector3(0.03, 0.04, 0.16), Color(1, 0.2, 0.1), Vector3(0.24, 0.08, 0), Vector3.ZERO, "eyes")
	eyes.material_override = mat(Color(1, 0.25, 0.1), 3.0)
	box(body, Vector3(0.3, 0.06, 0.06), wax, Vector3(-0.5, 0.6, 0), Vector3(0, 0, 0.5))
	var i := 0
	for x in [0.3, -0.3]:
		for z in [0.1, -0.1]:
			var leg := pivot(body, "leg%d" % i, Vector3(x, 0.42, z))
			box(leg, Vector3(0.08, 0.42, 0.08), wax.darkened(0.05), Vector3(0, -0.2, 0))
			i += 1
	return root


static func gnawer() -> Node3D:
	var fur := Color(0.30, 0.25, 0.22)
	var root := Node3D.new()
	var body := pivot(root, "body", Vector3.ZERO)
	box(body, Vector3(0.42, 0.2, 0.22), fur, Vector3(0, 0.16, 0))
	cyl(body, 0.0, 0.1, 0.2, 4, fur.darkened(0.1), Vector3(0.28, 0.17, 0), Vector3(0, 0, -PI / 2))
	var eyes := box(body, Vector3(0.03, 0.03, 0.12), Color(1, 0.2, 0.1), Vector3(0.24, 0.22, 0), Vector3.ZERO, "eyes")
	eyes.material_override = mat(Color(1, 0.2, 0.1), 3.0)
	box(body, Vector3(0.06, 0.06, 0.06), Color(0.8, 0.6, 0.6), Vector3(-0.08, 0.3, 0.08))
	box(body, Vector3(0.06, 0.06, 0.06), Color(0.8, 0.6, 0.6), Vector3(-0.08, 0.3, -0.08))
	var tail := pivot(body, "tail", Vector3(-0.21, 0.14, 0))
	box(tail, Vector3(0.4, 0.03, 0.03), Color(0.7, 0.5, 0.5), Vector3(-0.2, 0, 0))
	for x in [0.12, -0.12]:
		for z in [0.1, -0.1]:
			box(body, Vector3(0.05, 0.08, 0.05), fur.darkened(0.2), Vector3(x, 0.04, z))
	root.scale = Vector3.ONE * 1.25
	return root


static func maid() -> Node3D:
	var brass := Color(0.78, 0.58, 0.26)
	var root := Node3D.new()
	var body := pivot(root, "body", Vector3.ZERO)
	cyl(body, 0.14, 0.34, 0.9, 8, Color(0.16, 0.14, 0.16), Vector3(0, 0.45, 0))
	box(body, Vector3(0.04, 0.66, 0.3), Color(0.85, 0.83, 0.78), Vector3(0.2, 0.52, 0), Vector3(0, 0, 0.18))  # apron
	box(body, Vector3(0.24, 0.42, 0.32), brass, Vector3(0, 1.12, 0))
	cyl(body, 0.05, 0.06, 0.14, 6, brass.darkened(0.3), Vector3(0, 1.38, 0))
	for side in [-1, 1]:
		var arm := pivot(body, "arm_l" if side < 0 else "arm_r", Vector3(0, 1.28, 0.21 * side))
		box(arm, Vector3(0.08, 0.56, 0.08), brass.darkened(0.15), Vector3(0, -0.27, 0))
		ball(arm, 0.05, brass, Vector3(0, -0.57, 0), 5)
	var head := pivot(body, "head", Vector3(0, 1.56, 0))
	ball(head, 0.14, brass, Vector3.ZERO, 6, Vector3(0.95, 1.2, 0.9))
	box(head, Vector3(0.06, 0.06, 0.3), Color(0.95, 0.95, 0.92), Vector3(-0.02, 0.15, 0))  # cap
	var eyes := box(head, Vector3(0.03, 0.04, 0.16), Color(1, 0.85, 0.4), Vector3(0.12, 0.03, 0), Vector3.ZERO, "eyes")
	eyes.material_override = mat(Color(1, 0.85, 0.4), 3.0)
	cyl(body, 0.03, 0.03, 0.22, 5, brass.darkened(0.3), Vector3(-0.2, 1.15, 0), Vector3(0, 0, PI / 2))  # wind-up key
	box(body, Vector3(0.02, 0.18, 0.06), brass.darkened(0.3), Vector3(-0.32, 1.15, 0))
	return root


static func elsie() -> Node3D:
	var root := Node3D.new()
	var body := pivot(root, "body", Vector3.ZERO)
	var ghost := mat(Color(0.75, 0.88, 1.0), 0.0, 0.55)
	var parts: Array[MeshInstance3D] = [
		cyl(body, 0.12, 0.26, 0.75, 6, Color.WHITE, Vector3(0, 0.55, 0)),
		box(body, Vector3(0.16, 0.24, 0.24), Color.WHITE, Vector3(0, 1.0, 0)),
		ball(body, 0.1, Color.WHITE, Vector3(0, 1.22, 0), 6, Vector3(1, 1.15, 1)),
		box(body, Vector3(0.12, 0.26, 0.24), Color.WHITE, Vector3(-0.05, 1.14, 0)),
		box(body, Vector3(0.07, 0.36, 0.07), Color.WHITE, Vector3(0.02, 0.9, 0.16), Vector3(0.25, 0, 0)),
		box(body, Vector3(0.07, 0.36, 0.07), Color.WHITE, Vector3(0.02, 0.9, -0.16), Vector3(-0.25, 0, 0)),
	]
	for p in parts:
		p.material_override = ghost
	return root


static func wren() -> Node3D:
	var wax := Color(0.88, 0.84, 0.74)
	var root := Node3D.new()
	box(root, Vector3(0.4, 0.2, 0.4), Color(0.18, 0.16, 0.2), Vector3(0.12, 0.6, 0))  # lap
	for z in [0.1, -0.1]:
		box(root, Vector3(0.12, 0.5, 0.12), Color(0.18, 0.16, 0.2), Vector3(0.3, 0.3, z))
	box(root, Vector3(0.26, 0.5, 0.38), Color(0.18, 0.16, 0.2), Vector3(-0.08, 0.95, 0), Vector3(0, 0, 0.12))
	ball(root, 0.13, wax, Vector3(-0.04, 1.32, 0), 6, Vector3(1, 1.2, 0.95))
	box(root, Vector3(0.1, 0.06, 0.26), Color(0.8, 0.8, 0.8), Vector3(-0.08, 1.45, 0))  # white hair
	box(root, Vector3(0.16, 0.02, 0.12), Color(0.92, 0.88, 0.75), Vector3(0.2, 0.72, 0))  # page
	for z in [0.24, -0.24]:
		box(root, Vector3(0.36, 0.09, 0.09), Color(0.18, 0.16, 0.2), Vector3(0.12, 0.85, z), Vector3(0, 0, -0.5))
	return root
