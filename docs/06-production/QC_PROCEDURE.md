# QC procedure (identity and lip sync)

Updated: 2026-12-02 · Applies to every actor and brand. Thumbnails and "generation succeeded" are never evidence. Root cause that made this mandatory: [D3 face drift](../08-checkpoints/D3_FACE_DRIFT.md).

## 1. Always compare against the master

The approved master portrait is the only identity reference. Never compare against, or condition on, another generated derivative (drift accumulates).

## 2. Full-resolution comparison set (per scene, per clip)

| # | Frame | Source | Gate it feeds |
|---|---|---|---|
| 1 | Master portrait | actor reference (native resolution) | — |
| 2 | Scene still | `scene_v<N>.png` | scene check `identityVsMaster` |
| 3 | Raw clip first frame | `clip.mp4` frame 0 | clip `facialIdentity` |
| 4 | Raw clip mid frames (≥3 across the clip) | evenly spaced | clip `facialIdentity`, `naturalFacialMovement` |
| 5 | Raw clip last frame | final frame | clip `facialIdentity` |
| 6 | Edited frames at the same timestamps | final render | final `identityInEditedFrames` |

Show each pair side by side at comparable facial scale (crop face regions to the same pixel size; never upscale the master), plus full frames. Attach the comparison PNGs to the scene (`qc.evidence`). Record where drift, distortion or detail loss first appears (still, raw, or edit) and fix that stage only.

Inspect: eyes and brows, nose and lips, jawline, facial proportions, age, skin texture, hair, hands (count and shape), lighting and perspective, face boundary and neck (composites), colour match.

## 3. Audio and lip sync

- Play each raw clip **with audio at normal speed** (no scrubbing only). Then frame-step the mouth.
- Owner checks `dialogueAccuracy`, `voiceIdentity`, `avSync` require that listen. Automated `audioPreservation` only proves the original take was muxed, not that lips match.
- Voice takes: listen at normal speed before approving a take; calm, not stylised delivery.

## 4. Editing rules (final gate)

- No aggressive digital punch-ins (they magnify facial artefacts); prefer native framing, cuts, B-roll, product stills, text overlays, alternative approved compositions. Record the max zoom in the render's `encode` settings.
- One encode from the approved clips where possible; consistent loudness; captions checked for spelling.

## 5. Experiment discipline

Change one meaningful variable at a time against the [LTX benchmark](LTX_BENCHMARK.md); at most two controlled attempts per unresolved hypothesis, then stop and report. One GPU job at a time. Generate and approve one short talking clip before producing the rest.
