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


## New professional locations: research and ranking (2026-12-02, t114u/t115u)

**Method.** Searched what short-form (TikTok/Reels/Shorts) business, finance, product and health videos and video-call backdrops use most (Blitzcut "Best Background for TikTok", Viryze finance-content guide, UGC brief guides such as creatorspots and Lemonlight's "real, not studio" rule, and the virtual-background catalogues from Custom Virtual Office, MeetBackdrops (398+ conference rooms, 240+ home offices) and BrandWall (office, boardroom, finance, healthcare, wellness)). Findings: the home office/desk and bookshelf and the plain wall are the commonest UGC settings (we already have home-office, office-desk, office, the studio-* plain walls); the conference/boardroom is the single largest professional category; clinics and wellness rooms lead for health; an advisory or finance room leads for money; product demos use a lit table; and brands now ask for "real places with character", not foam-board backdrops. Workplace trades and sites are less common but give a strong contrast for payouts, loans and cash-flow stories.

**Existing 27 locations skipped** (no duplicates): home-office, office, office-desk, podcast-set, cafe, restaurant, hotel-lobby, pharmacy-counter, grocery-aisle, gym, yoga-studio, garage-workshop, public-hall, train-station, city-street, park, beach, forest-trail, car-interior, backyard-patio, living-room, bedroom, bathroom-vanity, dining-table, window-nook, modern-kitchen, cozy-kitchen.

**Ranked new locations** (Oscar asked to keep the count modest, so the first four are built; the rest are queued ideas):

| # | Location | Why | Brands | Status |
|---|---|---|---|---|
| 1 | conference-room | Biggest professional backdrop category; credibility and authority for finance and business explainers | Smart Repayouts, Zynava, Biznuvita | built |
| 2 | construction-site | Oscar asked; gritty contrast for contractor cash-flow and loan stories, real-estate topics; also the Last Guardian's industrial look | Smart Repayouts, Biznuvita, The Last Guardian | built |
| 3 | product-demo-table | Oscar asked (presenting/demonstrating a product); an empty lit hero spot where a product or hands can be added; price-comparison and review shots | Zynava, Biznuvita | built |
| 4 | clinic-consult-room | Leading health and wellness setting; doctor-style explainers | Biznuvita, Zynava | built |
| 5 | financial-advisor-office | Finance advisory room is a named category in backdrop catalogues; trust for money talk | Smart Repayouts | idea |
| 6 | coworking-loft | Startup and product-demo energy; warm and collaborative | Biznuvita, Zynava | idea |
| 7 | retail-shop-floor (boutique or electronics) | Price comparison happens in shops; grocery and pharmacy exist, general retail does not | Zynava | idea |
| 8 | warehouse-fulfilment | Shipping, stock and e-commerce; strong depth lines | Zynava, Smart Repayouts | idea |
| 9 | seminar-room (whiteboard) | Training, workshop and how-to talks | Biznuvita | idea |
| 10 | city-rooftop-dusk | Aspirational success shot; cinematic for The Last Guardian | all, G | idea |

Presenting a product also needs a person: the plates are empty on purpose. The writer adds the actor and the product in the shot, not the plate.

**Guidance followed (Oscar t117u).** [REPOS.md](REPOS.md) lists the Great Repos (DirectorSKILL, Rylaispirit cinematic prompt skill, fal cinematography reference) but none is cloned yet in `Desktop\Great Repos`, and none holds a ComfyUI still-image or Qwen/Z-Image workflow (the only ComfyUI item there is the LTX video nodes, which are for video and need approval). So the method follows what that list and our own guides already agree on: (1) "fix the still before the video": the master is reviewed at full size before any angle is derived; (2) Rylaispirit/fal formula: about eight technical cues, observable results (distance, angle, light direction) rather than adjectives; (3) [06-cinematography](06-cinematography.md) rules: Z-Image-Turbo with no negative prompt, one detailed paragraph, "no readable text or logos"; (4) Qwen-Image-Edit-2511 with the master as the only reference, a fully described target frame and a short keep clause (the pilot showed short prompts move the camera more); (5) the multi-angle LoRA with the 3D camera node from the ComfyUI docs was **not** adopted because it is a new model asset (needs Oscar's approval). No models or custom nodes were added, and the ComfyUI install was not changed.

## Complete-asset notes (what the writer reads)

Each `location.json` now also carries: `whyItWorks` (light, mood and layout in plain words), `brandFit[]` (which brand and why), `angleGuide{}` (which angle suits which shot, using that location's own objects) and `watchOut` (continuity traps and known weak angles). `GET /api/locations`, the Scenes page profile and the plain-text `brief` include them (the brief lists only the angles that exist). The same four fields exist for all 31 locations; they are written by `scripts/scenes-bg/profiles_pro.py`.


## Build status (2026-12-03 02:45 ET)

| Set | State |
|---|---|
| conference-room | full pack (11 plates), reviewed, approved by builder QA at Oscar's instruction (t120u). left45/right45 move only modestly; reverse is a dim glass-partition view |
| construction-site | full pack (11 plates), reviewed; 10 approved, `front` rejected as a near-copy of the wide (kept on disk, not offered) |
| product-demo-table | full pack (11 plates), reviewed, all approved by builder QA (Oscar t120u). Strong set: distinct front/side/reverse/medium/detail/low/high/evening; 45° angles move modestly |
| clinic-consult-room | full pack (11 plates), all approved by builder QA (Oscar t120u) |
| office, office-desk, podcast-set, hotel-lobby, pharmacy-counter, gym, living-room, cozy-kitchen, bedroom | full packs (11 each), all approved. Gym plates have a small red EXIT sign in the background (noted, not rejected). Pharmacy labels look blank at contact-sheet size; check at full res if it matters. |
| bathroom-vanity | 10 approved, `side` rejected (dark blank wall, no real use) |
| dining-table, window-nook, yoga-studio, park, car-interior, garage-workshop | full packs (11 each), all approved by builder QA (Oscar t120u) |
| city-street | 10 approved, `high` rejected (person silhouette in the shop window) |
| forest-trail, grocery-aisle | full packs (11 each), all approved. Grocery aisle has a garbled chalkboard and some jar-label marks (leftover flaw; pack still usable). |
| train-station redo (master v3) | Lettering/boards mostly gone. `master_wide` rejected (distant person on the platform); `evening` rejected (same distant figure). Use `front` as the establishing shot. 9 angles approved. |
| restaurant redo (master v3) | Bar lettering is gone. People appeared in the master and were copied into most wides: rejected master, front, side, left45, right45, low, high. Approved: reverse, medium, detail, evening. |
| home-office, backyard-patio, modern-kitchen, cafe, public-hall | original cinematic packs, now QA'd, all 11 approved |
| beach | 7 approved; rejected front, side, left45, right45 (Qwen invented a concrete room around the sand) |

**Queue finished 2026-12-03 06:55 AM ET.** 31 locations in the library have approved plates. Overall contact sheet: `sheets/all-approved.jpg` (hero = approved master, or the first approved angle if the master was rejected).

The queue is `scripts/scenes-bg/pro_queue.ps1`. It runs `cinema_runner_pro.py` per location. That runner takes the same `%TEMP%\mm-decision\gpu.lock` file as the app, through `scripts/scenes-bg/gpu_lock.py`, and releases it when the still returns. It submits one job at a time to ComfyUI. New plates stay `pending_review` until the builder QA step (`apply_qa.py`, which sets `approved` or `rejected` with a reason in the sidecar); `rejected` plates stay on disk and are not offered by the library.
