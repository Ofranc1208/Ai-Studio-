"""Optional composition stills. The Studio app never imports this.

    blender --background --factory-startup --python-exit-code 1 --python blender/scripts/run_set.py -- blender/presets/living-room.json

Repeatability is the camera coordinates and the preset version, not identical PNG bytes.
These stills are blocking references. They are not location plates and they are not approved.
"""
import json
import os
import sys

try:
    import bpy
except ImportError:
    sys.exit("This file runs inside Blender. The Studio app does not import it.")

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sets.living_room import build  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
preset_path = args[0] if args else os.path.join(HERE, "..", "presets", "living-room.json")
with open(preset_path, encoding="utf-8") as fh:
    preset = json.load(fh)
if preset.get("set") != "living-room":
    sys.exit(f"Unknown set {preset.get('set')}.")

sc = build(bpy)
engine = "BLENDER_EEVEE" if preset.get("engine") == "eevee" else "BLENDER_WORKBENCH"
try:
    sc.render.engine = engine
except (TypeError, ValueError):
    sc.render.engine = "BLENDER_WORKBENCH"
print("engine", sc.render.engine)
sc.render.resolution_x, sc.render.resolution_y = preset.get("size", [1280, 720])
sc.render.image_settings.file_format = "PNG"
if hasattr(sc, "eevee") and hasattr(sc.eevee, "taa_render_samples"):
    sc.eevee.taa_render_samples = int(preset.get("samples", 16))

out_dir = os.path.join(HERE, "..", "out")
os.makedirs(out_dir, exist_ok=True)
for light in preset.get("lights", ["day-window"]):
    bpy.data.objects["day-window"].hide_render = light != "day-window"
    bpy.data.objects["practical-lamp"].hide_render = light != "practical-lamp"
    for name in preset.get("cameras", ["wide"]):
        sc.camera = bpy.data.objects[name]
        w, h = sc.render.resolution_x, sc.render.resolution_y
        sc.render.filepath = os.path.join(out_dir, f"living-room_{w}x{h}_{name}_{light}.png")
        bpy.ops.render.render(write_still=True)
        print("wrote", sc.render.filepath)
