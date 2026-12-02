# Quality validation

Statuses (`src/lib/quality/schema.ts`): `generation_completed` → `technical_validation_passed|failed` → `production_review_pending` → `production_approved|rejected`. Logic: `src/lib/quality/gates.ts` (pure, unit-tested). Measurement: `scripts/quality/validate_av.py` run by `src/lib/quality/validator.ts` with ComfyUI's bundled Python (PyAV 19 + numpy; nothing installed).

| Check | Method | How |
|---|---|---|
| audioPreservation | automated | 1 audio track, start 0, duration vs trim ≤ 1 frame + 10 ms, NCC with source ≥ 0.98, offset ≤ 2 ms, window-lag spread ≤ 2 ms, no new clipping |
| videoIntegrity | automated | decoded frames = expected, fps 24, size, start 0 |
| dialogueAccuracy | owner | no local ASR |
| voiceIdentity | owner | listen; speaker `presentation` shown |
| avSync (lip articulation) | owner | Lab A/B, mouth strips |
| facialIdentity | owner | compare to portrait |
| naturalFacialMovement | owner | watch |

Approval requires technical pass and every owner check = pass, and (since D-025) a clip made from approved inputs that are unchanged since generation; experimental clips are never approvable. Stage gates and invalidation: [../06-production/APPROVAL_GATES.md](../06-production/APPROVAL_GATES.md). How to judge identity and sync: [../06-production/QC_PROCEDURE.md](../06-production/QC_PROCEDURE.md). Owners cannot overwrite measured checks. Model quality is never asserted by unit tests.

What the 33 CP3 tests proved: fingerprint stability, partner-node blocking, patch allow-listing, a WAV header, and the CP3 clamp/round frame math — which encoded the defect (video longer than audio, short takes stretched to 5 s). They did not cover audio routing, stage-2 freezing, uploads, output retrieval or metadata. CP3b adds those (71 tests total).
