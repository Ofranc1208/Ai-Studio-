# Optional Blender set

This folder is not part of the Studio app. Nothing in `src/` imports it. It stays off unless someone runs Blender by hand, and only when that process holds the shared GPU lock.

The first set is one residence: a living room, a kitchen through the north opening, and a hallway to the east. Furniture is a box. Cameras are `wide`, `ots`, and `mcu`. Lights are `day-window` and `practical-lamp`.

```
blender --background --factory-startup --python-exit-code 1 --python blender/scripts/run_set.py -- blender/presets/living-room.json
```

Stills land in `blender/out/`, which is gitignored. They are composition references. They do not replace a location plate, and they are not approved.

A still is worth keeping only if it is a better empty-room guide than the plates already in the location library. Until one is, there is no production adapter.
