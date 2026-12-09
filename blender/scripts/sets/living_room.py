"""One procedural residence: living room, connected kitchen, hallway.

Boxes stand in for furniture. Nothing here is a finished plate, and the Studio
app does not load this file.
"""


def build(bpy):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    world = bpy.data.worlds.new("sky")
    sc.world = world
    world.use_nodes = True
    background = world.node_tree.nodes.get("Background")
    if background:
        background.inputs["Color"].default_value = (0.55, 0.72, 0.90, 1)
        background.inputs["Strength"].default_value = 1.2

    def box(name, loc, scale, color):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        ob = bpy.context.active_object
        ob.name = name
        ob.scale = scale
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = (*color, 1)
        if hasattr(mat, "use_nodes") and mat.use_nodes and mat.node_tree:
            node = mat.node_tree.nodes.get("Principled BSDF")
            if node:
                node.inputs["Base Color"].default_value = (*color, 1)
        ob.data.materials.append(mat)
        return ob

    # Living room 7m x 5m, kitchen through the north wall, hallway to the east.
    box("floor", (0, 1.2, -0.05), (8, 7, 0.1), (0.72, 0.68, 0.62))
    box("wall-south", (0, -2.4, 1.4), (8, 0.15, 2.8), (0.90, 0.88, 0.84))
    box("wall-west", (-3.9, 1.2, 1.4), (0.15, 7, 2.8), (0.90, 0.88, 0.84))
    box("wall-north-left", (-2.4, 4.6, 1.4), (3, 0.15, 2.8), (0.90, 0.88, 0.84))
    box("wall-north-right", (2.6, 4.6, 1.4), (2.6, 0.15, 2.8), (0.90, 0.88, 0.84))
    box("window-sky", (0.2, 4.55, 1.55), (1.05, 0.02, 1.15), (0.64, 0.78, 0.92))
    box("kitchen-floor", (0.2, 6.4, -0.05), (4.2, 3.2, 0.1), (0.78, 0.76, 0.72))
    box("kitchen-counter", (-1.2, 7.4, 0.45), (2.2, 0.6, 0.9), (0.45, 0.42, 0.38))
    box("hall-floor", (5.2, 1.0, -0.05), (2.2, 6, 0.1), (0.70, 0.66, 0.60))
    box("sofa", (-1.4, 0.2, 0.4), (2.1, 0.9, 0.7), (0.35, 0.38, 0.40))
    box("table", (-0.2, 1.5, 0.25), (1.1, 0.6, 0.4), (0.55, 0.42, 0.30))
    box("person-mark", (-1.4, 0.6, 0.75), (0.45, 0.3, 1.5), (0.62, 0.58, 0.52))

    sun = bpy.data.lights.new("day-window", "SUN")
    sun.energy = 4
    sun_ob = bpy.data.objects.new("day-window", sun)
    sc.collection.objects.link(sun_ob)
    sun_ob.rotation_euler = (0.9, 0.1, 0.6)
    lamp = bpy.data.lights.new("practical-lamp", "POINT")
    lamp.energy = 400
    lamp_ob = bpy.data.objects.new("practical-lamp", lamp)
    sc.collection.objects.link(lamp_ob)
    lamp_ob.location = (1.6, 0.4, 1.7)

    cams = {
        "wide": ((0.2, -1.6, 1.5), (1.25, 0, 0)),
        "ots": ((-0.6, -0.4, 1.45), (1.35, 0, 0.4)),
        "mcu": ((-0.8, 0.05, 1.35), (1.45, 0, 0.15)),
    }
    for name, (loc, rot) in cams.items():
        cam = bpy.data.cameras.new(name)
        cam.lens = 28 if name == "wide" else 40
        ob = bpy.data.objects.new(name, cam)
        sc.collection.objects.link(ob)
        ob.location = loc
        ob.rotation_euler = rot
    sc.camera = bpy.data.objects["wide"]
    return sc
