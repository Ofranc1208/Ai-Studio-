# Approval gates (hybrid, scene-by-scene production)

Updated: 2026-12-02 · Status: IMPLEMENTED, unit-tested and verified over HTTP on the PC with temporary test records ([evidence](../08-checkpoints/CHECKPOINT_UI_VERIFICATION.md)). Review UI: [APPROVAL_UI.md](APPROVAL_UI.md). Promotion of experiments: [PROMOTION_POLICY.md](PROMOTION_POLICY.md).

**Rule:** every stage consumes only approved inputs. Each approval pins the content hashes of what was judged; if any pinned input changes, the approval stops being effective everywhere downstream. Experimental runs stay available, are stamped `experimental`, and can never be approved.

## 1. The five gates

| # | Gate | Record (D:) | Approve via | Approval requires | Pins |
|---|---|---|---|---|---|
| 1 | Master actor reference | `_library/actors/<id>/actor.json` `approval` | `POST /api/actors/<id>/approve` | portrait file present | `actor.masterPortrait` |
| 2 | Scene image | `_library/scenes/<id>/scene.json` | `POST /api/scenes/<id>/review` | not experimental; image unchanged; ≥1 comparison in `qc.evidence`; every scene check = pass; actor approved and the scene made against the **current** master | `scene.image`, `actor.masterPortrait` |
| 3 | Dialogue audio | `_library/voices/<id>/voice.json` | profile: `POST /api/voices/<id>/approve`; line: `POST /api/voices/<id>/takes/<file>/review` | profile = voice identity; take = the line, listened to at normal speed, bytes unchanged | `voice.profile` (engine + characteristics), `voice.take` |
| 4 | Animated clip | `_library/ugc/<id>/clip.json` | `POST /api/ugc/<id>/review` | not experimental; technical pass; every owner check pass; inputs unchanged since generation | all input pins + `clip.video` |
| 5 | Final render | `projects/<id>/project.json` `renders[]` | `POST /api/projects/<id>/render` (final, not preview) | every shot in the edit approved and current; script approved; every stated claim verified; a usable font when a cut has on-screen text. A stored final stops counting as done if those gates would fail now, or if `renders[].inputs` no longer matches `renderInputsHash` (plan, selected image/clip versions, voice, captions, audio, encode, cuts) | shot approvals, script lines, claim verification, render inputs stamp |

Scene checks: `identityVsMaster, proportionsAndAge, skinAndHair, handsAndBody, lightingAndPerspective, compositingArtifacts, photographicRealism` (B-roll without an actor skips the first three). Final checks: `identityInEditedFrames, audioAtNormalSpeed, lipSyncInEdit, pacingAndCuts, textAndCaptions, noAggressiveZoom, encodeQuality`. Clip checks are unchanged ([QUALITY_VALIDATION](../05-engineering/QUALITY_VALIDATION.md)). How to judge each: [QC_PROCEDURE.md](QC_PROCEDURE.md).

## 2. Enforcement points

- **Talking clip** (`POST /api/ugc`): before any GPU preflight, `gateTalkingInputs` checks the master reference, the scene (if `sceneId`), the voice profile and the take. Any failure → HTTP 400 naming each input. `experimental: true` runs anyway, records `repro.unapprovedInputs`, and sets `clip.experimental`.
- **Final render** (`POST /api/projects/<id>/render`): `buildEdl` then `enforceGate`. A preview is marked and never counts as the final. The Render step stays "done" only while the same gates still pass and the stored `inputs` stamp still matches the project (`progress.ts`, `renderInputsHash`).
- **Invalidation** is computed at every gate from the pins (`src/lib/quality/approval.ts`), so an edited or replaced file is caught even if it changed outside the app. Stored statuses are not rewritten; scene and clip reads return the live gate state.
- Approvals recorded before pinning (no `pins`) count as invalidated and need re-approval. Legacy clips made while the portrait or voice was pending are treated as experimental.

## 3. Scene assets (independent regeneration)

One folder per scene: `scene_v<N>.png` (never overwritten), optional `scene_v<N>.workflow.api.json`, `evidence_v<N>_*.png`, `scene.json` with: id, kind (`talking`/`broll`), projectId (free label), actorId + `actorRef` (master file + sha256), description, generation (model, recipe id/version/fingerprint, workflow file, prompt, negative, seed, settings, identityMethod), dialogue (text, voiceId, takeFile), experimental, qc, approval, history.

- Register: `POST /api/scenes` (multipart `meta` JSON + `image` [+ `workflow`]).
- Regenerate one scene: `POST /api/scenes/<id>/image` → version N+1, that scene's approval and QC reset; other scenes untouched; clips/productions that pinned the old image become invalid.
- Evidence: `POST /api/scenes/<id>/evidence` (multipart `file`). Metadata edits (dialogue, description): `PATCH /api/scenes/<id>`; they do not affect the image approval.
- A clip from a scene: `POST /api/ugc` with `actorId`, `sceneId` (voice/take default to the scene's dialogue reference).

## 4. Voice providers

Providers are interchangeable. Local Qwen3-TTS generates in-app as before. Audio from any other provider (e.g. Google Gemini TTS, rendered outside the app) is imported verbatim: create an import-only profile (`POST /api/voices` with `engineId: "external-import"` and `external: { provider, model, license }`), then `POST /api/voices/<id>/import` (multipart `file` WAV, `text`, `provider`, `model`, `voice`, `license`, `usageRights`). Imported takes start `pending_review`. Confirm charges and usage rights with the owner before generating new paid audio (D-022).

## 4a. Who decided (2026-12-11)

Each approval records `authority`: owner, delegated (with the delegation) or automated. An automated decision never counts as approval; automation cannot call `decide()`; no route defaults a reviewer name. Actor and voice records written before this were classified from their reviewer labels by the v2 migration without promoting anything to the owner. Rules and the review queue: [actor-studio.md](../03-studios/actor-studio.md#approvals).

## 5. Code map

| Path | Role |
|---|---|
| `src/lib/quality/approval.ts` | Shared record, pins, `effectiveApproval`, `enforceGate`, `decide` (pure) |
| `src/lib/actors/approval.ts` | Gate 1 |
| `src/lib/scenes/{schema,store,register,approval}.ts` | Scene record, versioned storage, Gate 2 |
| `src/lib/voices/{approval,import}.ts` | Gate 3, WAV import |
| `src/lib/ugc/{gate,generate,review}.ts` | Gate 4 (inputs and clip approval) |
| `src/lib/editor/render.ts`, `src/lib/projects/progress.ts`, `src/lib/production/contract.ts` `renderInputsHash` | Gate 5: the project Render step. A stored final stays "done" only while script, claims, shot readiness and the render-input stamp still pass |

## Added at the UI checkpoint (2026-12-02)

- **Master import:** `POST /api/actors/<id>/reference` (multipart `image`, `by`, `provider`, `license`, optional `modelId`, `licenseStatus`, `notes`). Writes `master_v<N>.<ext>` + `master_v<N>.json` (sha, source, previous file), never overwrites, resets approval to pending; everything pinned to the old master becomes invalid.
- **Regeneration request:** `POST /api/scenes/<id>/regenerate` `{by, notes}` rejects the current version and records `pendingRegeneration {version: N+1}`; the next `POST /api/scenes/<id>/image` fills it. No GPU job; other scenes unaffected.
- **Dry run:** `POST /api/ugc/plan` takes the `POST /api/ugc` body, runs the same gate, and returns pins, unapproved inputs and the exact patched graph (placeholder upload names). Nothing is uploaded or written.
- **Re-approval after outside edits:** an actor stored as approved whose portrait changed now reads as invalidated and can be re-reviewed.
