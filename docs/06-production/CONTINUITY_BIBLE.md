# Continuity bible (cast, wardrobe, props, sets, shot locks)

Updated: 2026-12-03 · Code: `src/lib/projects/continuity.ts` (rules), `continuity-store.ts` (save, actor facts), `identity-check.ts`, `generate.ts` (`generateLockedKeyframe`), UI `src/components/shot-locks.tsx`.

Like a film production, every shot is locked to approved references **before** it is made.

| Lock | Where it lives | Hard or swappable |
|---|---|---|
| **Actor** (cast) | `project.cast` → Actors library (master portrait + approved reference angles); optional character sheet in `project.continuity.castSheets` | **Hard.** Never drifts. |
| Wardrobe | `project.continuity.wardrobe` (default) · `shot.lock.wardrobe` (per shot) | Swappable per shot |
| Set | `project.locations` (location library plates) · `shot.lock.setId` (Director SET; null or "" = no project set) | Per shot, named only |
| Props | `project.continuity.props` (name, look, optional product sheet) · `shot.lock.props` (Director PROPS; null or [] = none) | Per shot, named only |
| Lighting, camera size/angle, camera style, pose | `shot.lock.lighting`, `shot.camera`, `shot.lock.cameraStyle` (`handheld-selfie` / `tripod`), `shot.lock.pose` (Director LIGHTING, FRAMING, ANGLE, CAMERA STYLE, POSE) | Per shot; kept across regenerations |
| MUST KEEP / MUST NOT APPEAR | `shot.continuity.mustKeep`, `shot.continuity.mustNotAppear` (Director fields) | Per shot |

## Rules (enforced in code, tested in `continuity.test.ts`, `context.test.ts`, `projects.test.ts`, `reference-angles.test.ts`, `apply.test.ts`)

1. **Cast is per shot.** The actor lock is on exactly when the shot names its `CHARACTER` (`refs.characterId`), unless the owner ticks it on or off (`shot.lock.actor`). A shot without a cast member never gets one by default; graphics never have an actor. There is no project-level default (removed 2026-12-07: it put the presenter into product inserts).
2. **Person routing.** Any shot with the actor lock on renders through **Qwen-Image-Edit-2511**: image 1 = the actor's approved master portrait; when the actor has approved angles, the multi-reference graph adds the **best-matching angle** for the shot's explicit camera size and angle (never the prompt, beat or pose prose) and the **front face**. A prop the shot names that has a product photo takes image 3; no prop photo is sent otherwise. A text-to-image (Z-Image Turbo) or face-lock recipe on a locked shot is re-routed and the change is saved on the shot (`recipe_routed` history). Exception: an owner-ticked Qwen shot without its own `characterId` whose image 1 is a project photo keeps that photo.
3. **Validation before generation.** Missing, invalid or contradictory locks block Regenerate (card button disabled with the reason; the API refuses), and the Director import lists them as warnings: actor lock with no cast / unknown actor / no or unapproved master portrait; talking shot without its actor; unknown set or prop; MUST NOT APPEAR that excludes people in a cast shot or names a prop the shot locks; the same item in MUST KEEP and MUST NOT APPEAR.
4. **Prompts are built from the locks.** The image prompt gets the Director's MUST KEEP and MUST NOT APPEAR, who image 1 is (permanent identity only: clothing and accessories such as glasses are removed from the identity phrase), the wardrobe (which replaces the clothing of the references), the named props, lighting, camera size/angle, camera style, pose, and a **"Do not change: …"** line for the face, skin marks, hair and build and each named prop's shape and colour. A prop photo fixes shape and colour, never size. The motion prompt gets MUST KEEP; MUST NOT APPEAR goes to the negative (the video model cannot negate). Nothing is added by keyword (no brand look, packaging, device or screen lines). LLM writers get a `CONTINUITY LOCKS` block (`continuityWriterBlock`).
5. **Identity check after each render: advisory.** The vision judge (scoring model, same key, through the budget ledger) compares the still with the master portrait: same person, same hair, the cast member present exactly once, and glasses only when this shot names them (MUST NOT APPEAR / MUST KEEP / wardrobe). The verdict is saved on the candidate (`identity`: ok, why, error) for the owner. It never rejects, approves or remakes the image; a judge that could not run is recorded as "not checked", never as a pass. The still check (`stillCheck`) and the clip OCR check (`textCheck`) follow the same rule. No automated check approves anything: `decide()` refuses the automated reviewer, and older decisions by it count as awaiting review (D16).

## UI

- **Storyboard → Continuity bible** panel (top): cast with its reference pack, wardrobe default, props (with product sheet file), character sheet files. *Edit* to change.
- **Every shot card → tag strip** at the bottom: Actor (🔒 when locked), Wardrobe, Set, Props, Light, Camera (size, angle, style), Pose. *Edit locks* opens the per-shot form (actor checkbox, wardrobe, pose, shot size, camera angle, camera style, set, props, lighting). Lock problems show in red and disable Regenerate.

## How to make the sheets (not rendered automatically; ask the owner first)

Same models only (no new models or nodes). Save the result under the project folder (e.g. `refs/<actor-id>-sheet.png`, `refs/<prop-id>-sheet.png`) and enter the path in the Continuity bible panel. Sheets are stored for now; they are not yet fed into the graph (the multi-reference graph has three image slots: master, best angle, front).

- **Character sheet (cast lock):** Qwen-Image-Edit-2511, image 1 = the approved master portrait (plus approved angles). Prompt: "Character reference sheet of the same person from image 1, three panels side by side on flat, shadowless, even studio light and a plain mid-gray background: (1) full body from the neck down showing the complete outfit, head out of frame; (2) full back view; (3) tight face close-up. Keep real imperfections: moles, skin texture, pores, slight asymmetry; not model-perfect. No text." Approve it by eye against the portrait before use.
- **Product sheet (prop lock):** Z-Image Turbo (actor-free) or Qwen-Image-Edit-2511 from an approved product still. Prompt: "Product reference sheet of one identical small amber glass supplement bottle with a black screw cap and a plain blank cream label, six panels in a grid on a plain light-gray background, flat shadowless light: front, back, left side, right side, top-down, three-quarter. Same bottle in every panel. No text, no logos." The clean name label is added in the edit.
