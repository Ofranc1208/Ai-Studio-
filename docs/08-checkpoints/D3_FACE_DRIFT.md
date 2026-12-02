# D3 promo face drift: root cause (2026-12-02)

Status: VERIFIED LOCALLY (still-chain comparison). Rejected output: `D:\AI-Movie-Studio\_experiments\promos\zynava-d3-p4\final.mp4` (preserved for comparison).

## What went wrong

| # | Cause | Effect | Fix (where enforced) |
|---|---|---|---|
| 1 | The scene stills were made by pasting the master face and then running a **whole-image harmonize/blend pass** (denoise ≈ 0.3) | The pass re-rendered the face: identity, proportions and skin texture drifted before animation started | Blend step removed; any identity method must leave the face unchanged; scene approval requires a full-res master comparison (Gate 2) |
| 2 | **Thumbnail-only QC**; "generation succeeded" treated as progress | Drift was not seen until the final edit | [QC_PROCEDURE.md](../06-production/QC_PROCEDURE.md): full-res master/still/raw first-mid-last/edited comparisons |
| 3 | **Expressive prompts and voice**: "warm friendly expression, subtle head movement, slow cinematic push-in, shallow DoF, golden hour"; TTS styled "intrigued/energetic/enthusiastic"; extreme close-up with chin on hand | Exaggerated mouth and face motion, squinting, unstable framing | Benchmark prompt policy (visual only, calm, stationary); calm voice approved per take (Gate 3) |
| 4 | **Post punch-ins** up to 1.48× plus grain and two encodes | Magnified facial artefacts and softened detail | Final check `noAggressiveZoom`; native framing; one encode (Gate 5) |
| 5 | Several variables changed at once versus the accepted B1 clip | No way to attribute the failure | One variable at a time vs [LTX_BENCHMARK.md](../06-production/LTX_BENCHMARK.md) |
| 6 | The app let unapproved stills and voices drive clips; no edit gate | Nothing stopped the chain | Approval gates (D-025, [APPROVAL_GATES.md](../06-production/APPROVAL_GATES.md)) |

Corrected workflow: approved master → scene stills (no blend, face unchanged) compared at full resolution → owner approval → approved take → one short talking clip from B1 settings → full QC → remaining clips → assembly from approved clips only.
