# Experimental → production promotion

Updated: 2026-12-02 · Status: IMPLEMENTED for clips and scenes, unit- and HTTP-tested. Code: `src/lib/quality/promotion.ts` (shared checks), `src/lib/ugc/promote.ts`, `src/lib/scenes/promote.ts`.

Experiments stay non-approvable through the normal review (unchanged). An experimental clip or scene reaches production only through promotion, which requires **all** of:

| # | Requirement | Clip | Scene |
|---|---|---|---|
| 1 | Verified source metadata | recipe id, fingerprint, `repro.recipeVersion`, seed, `repro.sha256` input hashes, pins incl. `actor.masterPortrait`, `voice.profile`, `voice.take`, `clip.video`; stored `workflow.api.json`; recipe still has the recorded fingerprint; engine known | model id, seed, recipe id or stored workflow file (file must exist), image hash; talking scenes: hash of the master used |
| 2 | Allowed licensing | every engine/recipe model is in the registry with licence `cleared` | `generation.modelId` in the registry and `cleared` |
| 3 | Valid dependencies | actor, scene (if any), voice profile and take approved **now**, and their current hashes equal the hashes the run used | made against the actor's current approved master |
| 4 | Technical validation | `technical_validation_passed` | image unchanged since registration |
| 5 | Explicit owner approval | ordinary clip review rules (every owner check pass) | ordinary scene review rules (evidence + every check pass) |
| 6 | Provenance | `clip.promotion`: who, when, notes, source facts, licences, re-verified dependency hashes, technical status | `scene.promotion` (same shape) + history event |

Unknown models (no licence metadata), restricted licences, missing fields or changed inputs block promotion; the record is left untouched and stays experimental. Records made before pinning (e.g. clips 01, 02-app, 03-app) cannot be promoted: regenerate them from approved inputs.

API: `GET /api/ugc/<id>/promote` / `GET /api/scenes/<id>/promote` list each requirement and whether it is met (read-only); `POST` with `{ by, notes?, checks }` promotes or returns 400 listing what is missing.
