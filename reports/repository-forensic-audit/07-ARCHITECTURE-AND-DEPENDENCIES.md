# 07 — Architecture and dependencies

The studio is one Next.js app on `127.0.0.1`, one `project.json` per production, and ComfyUI as the generation engine. That split is intact. The weaknesses are checks that some stores use and others do not.

## Boundaries that are clear

| Boundary | Where it lives | What stays out |
|---|---|---|
| Project record | `src/lib/projects/store.ts` | Routes stay thin and call the store |
| Actor, scene, voice, location, story, wardrobe ids | `assertSafeId` + `resolveUnder` | Path escape on those ids |
| Lip-sync | `src/lib/lipsync/engine.ts` | One registered local engine. The adapter plans; it does not own the queue |
| Voice | `src/lib/voices/engine.ts` | Import-only profiles cannot synthesize. Unknown speakers throw |
| GPU intent | `holdGpu` / `claimGpu` | A second direct owner in the same process throws (`AUD-032` limits which owners sneak through) |
| Inspector | `inspect.ts` | Dry run, no write |
| Progress | `progress.ts` | Reads gates. Does not approve |

Import graph from the earlier mechanical pass: about 2,405 edges. Hubs are `responses.ts`, `projects/store.ts`, and `schema.ts`. Real cycle: `business-knowledge` → loader → `parse.ts` → `director/profiles.ts` → business knowledge (`AUD-015`). The lipsync pair and the brief-status pair are type-only cycles, not runtime loops.

## Boundaries that leak

- **Brand research paths** (`AUD-067`). `brandDir` is `path.join(brandsRoot(), brandId)` and `savePendingResearch` calls `mkdir` on it. `readBrandProfile` does not reject an unknown id.
- **Talking-clip image** (`AUD-077`). `req.imagePath` is read as a filesystem path. The project-shot path uses `resolveUnder`. The direct UGC body does not.
- **Recipe id** (`AUD-014`). `loadRecipe` joins the id without the single-segment check.
- **Actor id inside the document** (`AUD-033`). The folder is the id stored in the JSON.
- **Whole-file project write** (`AUD-019`, `AUD-038`). `updateProject` parses a full input schema, so omitted fields become defaults, and `writeProject` replaces the file with no revision check.
- **Two writers of the story** (`AUD-007`). The story page and the advanced page both mount the director paste and the plan editor.

## Blender

Nothing under `src/` imports Blender. `scripts/blender-compare.ts` looks for a filename `run_set.py` does not write (`AUD-039`). `cinema_pro.py` imports a module that is absent (`AUD-041`). `apply_qa.py` would write `approved` onto plates and is not executed (`AUD-040`). Leave Blender outside the app until a production needs it. Do not add a Blender service to paper over those scripts.

## ComfyUI

The app posts graphs to `127.0.0.1:8188`. Output picking uses `startsWith` on the filename prefix, so `board-v2` matches `board` (`AUD-075`). Queue probes are the fail-open pair in Phase 0. The workflow JSON graphs were opened only at the head; the TypeScript plan is the contract the app actually sends.

## Data ownership

`project.json` is the production record. `story.json` under `storiesRoot()` is a separate library. `master-brief.v1.json` is a separate project file (`AUD-061`). `production-intent.ts` reads the brief file, not `story.json`. That split is correct. The defect is unlabeled discoveries and limits inserted when the brief is not approved, and `writeStory` restoring locations from the copy it read before the model returned (`AUD-062`).

## What not to add

Do not introduce a repository layer, a message bus, or a second lock file. Extend `assertSafeId` and `resolveUnder` to the brand directory and the image path. Make the queue probe throw. Keep one project writer.
