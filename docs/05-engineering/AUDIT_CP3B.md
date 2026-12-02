# Architecture audit — Checkpoint 3b

Scope: whole app (`src/`, `recipes/`, `scripts/`, `runtimes/qwen3-tts/generate.py`), 4,604 lines before → 5,597 after (incl. +~450 lines of tests). Pattern: thin orchestrators coordinating focused services; files that were fine were left alone (owner guidance: no fragmentation for its own sake).

## Findings and actions

| ID | File (lines before → after) | Finding | Action |
|---|---|---|---|
| A-01 | `src/lib/ugc/generate.ts` (202 → 133) | God function: licence, models, inputs, queue, uploads, patch, poll, import, metadata, actor history | Now orchestrator only. Split out `ugc/inputs.ts` (62), `comfy/jobs.ts` (97), `lipsync/ltx-a2v.ts` (51), `ugc/review.ts` (63), `recipes/preflight.ts` (37) |
| A-02 | same | Dialogue appended to prompt; 704×1280 and recipe/model ids hardcoded | Removed; geometry from engine; prompt from `actor.presentation` |
| A-03 | `src/lib/actors/generate-portrait.ts` (98 → 69) | Duplicate poll loop; overwrote the previous portrait | Uses `jobs.ts` + `preflight.ts`; old portrait moved aside via `supersedeFile` |
| A-04 | `src/lib/comfy/client.ts` (151 → 153) | Uploads with `overwrite: true` and fixed names (stale-input/collision risk) | Default no-overwrite; `uploadUnique` per-job names, fails on rename |
| A-05 | `client.ts` `firstOutputImage` | Took any node's first file | Deprecated; `pickOutput(node, prefix)` checks ownership |
| A-06 | `src/lib/ugc/frames.ts` (53 → 62) | round() + 5–8 s clamp (video longer than audio) | Official floor rule; reject <1 s / >10 s |
| A-07 | `src/lib/recipes/fingerprint.ts` (42 → 62) | Hashed only model/sampler keys; missed sigmas, strengths, wiring | v2 hashes whole graph minus run-time inputs; all manifests re-stamped |
| A-08 | `src/lib/voices/generate.ts` (126 → 66) + `generate.py` | Subprocess plumbing mixed with profile logic; silent Serena default; no seed/SHA | `voices/engine.ts` (46, interface+registry) and `qwen3-engine.ts` (82); speaker required; seed + SHA-256 recorded |
| A-09 | `src/components/create-voice-form.tsx` | Defaulted to Serena | Required explicit choice; shows presentation/native language |
| A-10 | `src/lib/models/registry.ts` (197 → 200) | Talking clips on the I2V record; A2V record listed a non-existent node and was "unverified" | A2V record owns the recipe and all 5 files |
| A-11 | UGC media route | No HTTP Range (seeking) | `http/responses.ts` (52) with 206 support, shared by voice and UGC media |
| A-12 | `src/lib/ugc/schema.ts` (56 → 82) | Single approval flag; render looked like success | v2 schema with `quality` + `repro`; v1 clips upgrade on read |
| A-13 | `storage/atomic.ts` (18 → 48) | No guard against overwriting assets | `writeBufferExclusive`, `supersedeFile` |

## Reviewed, left as is

`storage/roots.ts` (136; owner-specific defaults are env-overridable), `history/preserve.ts` (263; one job, hardcoded historical export paths are records), `health/inspect.ts` (160; checks only the portrait recipe — low risk, noted), `comfy/errors.ts`, `actors/store.ts`, `voices/store.ts`, pages. API routes are thin (≤41 lines); new routes use the shared `errorResponse`, older ones still repeat a 3-line catch (low value to change). No unneeded dependencies (next, react, zod only). No circular runtime imports (engine ↔ implementation imports are type-only). Mocks: none presented as real; CP3 tests were real but narrow (see QUALITY_VALIDATION.md).

## New modules (single responsibility)

`lipsync/engine.ts` interface+registry · `lipsync/ltx-a2v.ts` LTX plan · `comfy/jobs.ts` job lifecycle · `quality/schema.ts` statuses · `quality/gates.ts` pass/fail rules · `quality/validator.ts` runs the measurer · `scripts/quality/validate_av.py` (138) measures · `media/wav.ts` header parsing · `ugc/inputs.ts` · `ugc/review.ts` · `recipes/preflight.ts` · `http/responses.ts` · `app/lab/page.tsx` (85) + `components/lab/{clip-panel,review-form,run-form}.tsx` (54/62/64).
