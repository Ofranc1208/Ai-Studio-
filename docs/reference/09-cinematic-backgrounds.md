# 09 Cinematic backgrounds (scene plates)

Updated: 2026-12-02 · Owner: Oscar · Applies to: `D:\AI-Movie-Studio\_library\scenes-bg\<location>\` (Z-Image Turbo masters, Qwen-Image-Edit-2511 angles). Extends [06-cinematography](06-cinematography.md); adds no models.

## Why the first plates (v1) looked bland

Oscar's verdict: "very plain, very bland". On review of the v1 masters and coverage packs, the causes were:

1. **Flat, even light.** The prompts said "natural light, soft daylight" and named no light source. The model lit the whole room evenly, so there are no highlights, no shadow pools, no contrast.
2. **No colour plan.** Grey floors, white walls, light wood. No warm/cool split, nothing dark to make the lit parts glow.
3. **Catalogue staging.** Tidy, centred, eye-level, every object lined up like a furniture-store listing. Nothing looks used.
4. **No atmosphere.** No haze, steam, dust, sun shafts, damp surfaces or glow.
5. **No practical lights.** Lamps and pendants existed but were off or invisible, so the room has no focal glow.
6. **Weak depth.** No foreground element, so foreground, midground and background read as one flat plane. No leading lines.
7. **Neutral digital look.** No lens language, no grain, no grade.
8. **Edits inherited the problem.** Qwen angle edits copy the master's flat light, so every angle was equally bland (and some barely moved).

## The recipe (v2 "cinematic")

Write a shot, not a room. Prompt order (Z-Image follows the early words best):

`Cinematic film still of <place>. Shot from <camera position>. Foreground: <blurred object>. Midground: <hero set dressing>. Background: <far wall with light/window>. Lighting: <one named key source, its direction, what it lights, what stays dark>. Practical lights: <lamps that are ON>. Atmosphere: <haze/steam/dust/mist/damp>. Colour palette: <warm vs cool>. 35mm lens at f/2, shallow depth of field, leading lines, film grain, halation, filmic grade, lived-in set dressing, no people, no readable text, vertical 9:16.`

| Element | Rule |
|---|---|
| **Motivated light** | One named key from a visible source: window sun, golden hour, blue hour dusk, pendant lamps, string lights. Say where it falls and what stays dark. |
| **Warm vs cool** | Tungsten practicals against blue/teal ambient (or amber sun against teal shadow). Always give both sides of the contrast. |
| **Atmosphere** | At least one of: sun shafts with dust, kettle/mug steam, barbecue smoke, evening mist, wet or damp surfaces that catch light. |
| **Palette** | Two or three named colours plus one accent (for example deep green, brass and white marble). Avoid grey and white as the main colours. |
| **Lens** | 24 mm for rooms (room feel), 35 mm default (natural), 50 mm for details and mediums. Shallow depth of field with a soft foreground object. Lens words are style cues, not real optics; review the result. |
| **Set dressing** | Specific, worn, personal objects (open notebook, half-cut lemon, ivy, chipped stone). Never a tidy showroom. |
| **Layers** | Always name foreground (blurred), midground (hero), background (light source). This gives video models parallax. |
| **Leading lines** | Place the camera at a corner or table edge so a counter, table or floor line runs diagonally into the frame. |
| **Grade** | Rich contrast, deep shadows, restrained saturation, fine grain. Last ten percent: light does most of the work. |
| **Avoid** | The word "cinematic" alone; "soft natural daylight"; "clean", "tidy", "modern minimalist" unless you want a catalogue. Big bright things in frame (a lit window) override the light you describe. |

## Angle pack from the master only (Qwen-Image-Edit-2511)

Never chain: every angle uses the location's master wide as the one reference.
Angles: `front` (straight-on, symmetrical one-point perspective), `side` (90° across the room), `left45`, `right45`, `reverse`, `medium` (dolly-in), `detail` (macro with bokeh), `low`, `high`, `evening` (same view, other time of day).
Every edit prompt ends with a KEEP clause: same layout, same objects, same light direction/colour, same contrast, haze, grain and grade; do not flatten or brighten the light.

## Time-of-day variants

Day variants are golden hour or morning sun; the `evening` variant swaps to practical-lights-only (lamps, pendants, string lights against a deep-blue window or sky). Both are derived from the same master.

## Pilot result (2026-12-02)

Home office, backyard patio and kitchen masters were rebuilt with the recipe above. Light, colour, depth and atmosphere improved clearly against v1 on every master. Angle edits were the weak point in the first pass (front, side, 45° and low barely moved from the master because the long "keep everything" clause anchored Qwen to the reference). Attempt 1 of the fix, short "Change the camera view: ..." prompts that describe the resulting view and a one-line keep clause, produced a true straight-on front, a side-on view, a macro detail and a floor-level low angle. 45° left/right still move only modestly (known limit; front, side and reverse carry the big camera changes). The short-prompt set is now the default (`PROMPTSET=2`).

## Writer quick rules (for the LLM that picks and describes scenes)

Authentic, clean, clear, not dull.
1. Pick the location from its profile: `goodFor`, `bestFormats`, `mood`. Read `layoutNote` and `lighting` so shots stay consistent.
2. Name the angle you want from the plate list (wide, front, side, 45° left/right, reverse, medium, detail, low, high, evening). One angle per shot; do not invent a view that is not in the pack.
3. Add story-relevant dressing through the location's elements (props, time of day, weather, mood, extra dressing), not through new rooms.
4. Keep it lived-in and specific: one named light source, one atmosphere cue, one specific worn object. No showroom, no stock-photo smile.
5. Backgrounds hold no readable text, logos or people unless the shot adds an actor.
6. A shot under 3 seconds needs one clear thing in the background, not clutter.

## Scene library metadata (what the models read)

Each location folder `<library>/_library/scenes-bg/<id>/` holds `location.json` (studio.location.v1: displayName, category, mood, goodFor[], bestFormats[], lighting, layoutNote, palette, atmosphere, tags[], elements{props[], timeOfDay, weather, mood, extraDressing}) and `cinematic/<id>_<angle>_v<N>.png` with a `.json` sidecar (prompt, seed, recipe, fromMaster, approval). `GET /api/locations` and `GET /api/locations/<id>` return the profile, the current plates and a plain-text `brief` (includes the user's elements) for prompt builders. `PATCH /api/locations/<id>` saves profile text and elements. The Scenes page (`/scenes`) is the same grid, filters, hover (flips through the angles) and right-hand profile as the Actors page. Wiring the brief into shot generation is the next step (shots do not yet carry a location).

## Status rules

New plates are `pending_review` (nothing approved on Oscar's behalf). v1 plates stay in place and are marked superseded by a `cinematic/` folder per location; none deleted.

## Review of the scoped six packs and preview masters (2026-12-02, 21:00 ET)

All new plates are `pending_review`. Nothing was approved. Old v1 plates were kept (superseded note on the location folder).

**The six full packs** (master + front, side, 45° L/R, reverse, medium, detail, low, high, evening) clearly beat the old bland plates on light, colour, depth and atmosphere.

- Home office, backyard/patio, modern kitchen, public hall, cafe: usable packs. Front, side, reverse, medium, detail, low and evening are distinct; 45° left/right still move only modestly (known Qwen limit).
- Beach: the master and most angles are strong. **beach front** failed: Qwen invented a bare rectangular room around the sand, like a doorway portal. Do not use that angle; redo later. Other beach angles stay on the beach.

**Preview masters (21 locations, wide only):** most are cinematic and empty. Flag for a later redo (do not use as-is if the issue matters):

- Train station v2 still has silhouettes of people on the platform and in the train, plus a garbled departure board.
- Restaurant v2 is empty of people (good) but has readable-ish bar lettering ("RES BOCO").
- Grocery aisle has a scribbled chalkboard; pharmacy boxes are mostly blank but a few marks look like labels. Milder issues.

Full angle packs for the preview locations, and the flagged redos, are later work.
