# Continuity bible (cast, wardrobe, props, sets, shot locks)

Updated: 2026-12-03 · Code: `src/lib/projects/continuity.ts` (rules), `continuity-store.ts` (save, actor facts), `identity-check.ts`, `generate.ts` (`generateLockedKeyframe`), UI `src/components/shot-locks.tsx`.

Like a film production, every shot is locked to approved references **before** it is made.

| Lock | Where it lives | Hard or swappable |
|---|---|---|
| **Actor** (cast) | `project.cast` → Actors library (master portrait + approved reference angles); optional character sheet in `project.continuity.castSheets` | **Hard.** Never drifts. |
| Wardrobe | `project.continuity.wardrobe` (default) · `shot.lock.wardrobe` (per shot) | Swappable per shot |
| Set | `project.locations` (location library plates) · `shot.lock.setId` (null = auto, "" = own scene) | Swappable per shot |
| Props | `project.continuity.props` (name, look, optional product sheet) · `shot.lock.props` (null = all) | Swappable per shot |
| Lighting, camera size/angle, camera style, pose | `shot.lock.lighting`, `shot.camera`, `shot.lock.cameraStyle` (`handheld-selfie` / `tripod`), `shot.lock.pose` | Per shot; kept across regenerations |

## Rules (enforced in code, tested in `continuity.test.ts`, `projects.test.ts`, `reference-angles.test.ts`)

1. **Actor lock on/off.** Project default `continuity.actorLock` (null = on when the project has a cast). Per-shot checkbox `shot.lock.actor` (null = project default; shots the Director marked people-free start off; graphics never have an actor). Off = no actor, no person-routing, no identity check (product-only or empty-set shots).
2. **Person routing.** Any shot with the actor lock on renders through **Qwen-Image-Edit-2511**: image 1 = the actor's approved master portrait; when the actor has approved angles, the multi-reference graph adds the **best-matching angle** for the shot's camera angle/pose and the **front face**. A text-to-image (Z-Image Turbo) or face-lock recipe on a locked shot is re-routed and the change is saved on the shot (`recipe_routed` history). Z-Image Turbo stays only for actor-free shots. Exception: a Qwen shot without its own `characterId` whose image 1 is a project photo (an edit of an approved still of the actor) keeps that photo and is still identity-checked.
3. **Validation before generation.** Missing or invalid locks block Regenerate (card button disabled with the reason; the API refuses): actor lock with no cast / unknown actor / no or unapproved master portrait; talking shot without its actor; a prompt that describes a person with the actor lock off; unknown set or prop.
4. **Prompts are built from the locks.** The image prompt gets: who image 1 is (identity without clothing), wardrobe, props, lighting, camera size/angle, camera style, pose, and a **"Do not change: …"** line restating which reference parts must stay (face, moles, skin texture, hair, glasses, build; the product's shape, cap and label). Locked props keep labels plain/blank in the model output; the clean name label is added by the Remotion LabelStill overlay. LLM writers get a `CONTINUITY LOCKS` block (`continuityWriterBlock`).
5. **Identity check after each render.** The existing still-check vision judge (small "scoring" model, same key) compares the still with the master portrait (same person, hair, glasses, one person). A failure is saved on the candidate (`identity`) and rejects the image with the reason; it is remade **once** within the existing hard cap (`remakeAllowed`: first image + one remake over all versions). Old versions are never deleted.

## UI

- **Storyboard → Continuity bible** panel (top): cast with its reference pack, wardrobe default, props (with product sheet file), character sheet files, actor lock default. *Edit* to change.
- **Every shot card → tag strip** at the bottom: Actor (🔒 when locked), Wardrobe, Set, Props, Light, Camera (size, angle, style), Pose. *Edit locks* opens the per-shot form (actor checkbox, wardrobe, pose, shot size, camera angle, camera style, set, props, lighting). Lock problems show in red and disable Regenerate.

## How to make the sheets (not rendered automatically; ask the owner first)

Same models only (no new models or nodes). Save the result under the project folder (e.g. `refs/<actor-id>-sheet.png`, `refs/<prop-id>-sheet.png`) and enter the path in the Continuity bible panel. Sheets are stored for now; they are not yet fed into the graph (the multi-reference graph has three image slots: master, best angle, front).

- **Character sheet (cast lock):** Qwen-Image-Edit-2511, image 1 = the approved master portrait (plus approved angles). Prompt: "Character reference sheet of the same person from image 1, three panels side by side on flat, shadowless, even studio light and a plain mid-gray background: (1) full body from the neck down showing the complete outfit, head out of frame; (2) full back view; (3) tight face close-up. Keep real imperfections: moles, skin texture, pores, slight asymmetry; not model-perfect. No text." Approve it by eye against the portrait before use.
- **Product sheet (prop lock):** Z-Image Turbo (actor-free) or Qwen-Image-Edit-2511 from an approved product still. Prompt: "Product reference sheet of one identical small amber glass supplement bottle with a black screw cap and a plain blank cream label, six panels in a grid on a plain light-gray background, flat shadowless light: front, back, left side, right side, top-down, three-quarter. Same bottle in every panel. No text, no logos." The clean name label is added in the edit.
