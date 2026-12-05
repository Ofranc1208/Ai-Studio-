# UGC Studio

Status: **IMPLEMENTED (CP3b)**. Default engine: official LTX-2.5 two-stage A2V. All clips start `production_review_pending`. Since D-025, production clips refuse unapproved inputs; `experimental: true` runs are flagged and never approvable. Benchmark: [LTX_BENCHMARK](../06-production/LTX_BENCHMARK.md).

## Use it

- Generate from [UGC Studio](http://127.0.0.1:4000/ugc) (dev; `npm start` uses :3000) or run controlled experiments in the [Production Lab](http://127.0.0.1:4000/lab) (legacy).
- Output: `D:\AI-Movie-Studio\_library\ugc\<id>\` → `clip.mp4`, `clip.json` (v2: quality + repro), `workflow.api.json` (the exact graph sent), `technical_report.json`.
- Clip ids are never reused; nothing is overwritten.

## Code map (orchestrator + focused services)

| Path | Responsibility |
|---|---|
| `src/lib/ugc/generate.ts` | Orchestrator only: recipe → resolve inputs → approval gate → GPU preflight → upload → plan → run → import → validate |
| `src/lib/ugc/gate.ts` | Input gate (actor, scene, voice, take) and clip approval/invalidation ([APPROVAL_GATES](../06-production/APPROVAL_GATES.md)) |
| `src/lib/ugc/inputs.ts` | Resolve/validate the conditioning still (approved scene or master portrait) + voice take, hashes |
| `src/lib/lipsync/engine.ts`, `ltx-a2v.ts` | Lip-sync engine interface/registry and the LTX adapter (values, expected output, repro) |
| `src/lib/comfy/jobs.ts` | Unique uploads, polling, output retrieval |
| `src/lib/ugc/review.ts` | Technical validation and owner review |
| `src/lib/ugc/frames.ts` | Official frame/trim math and stage geometry |
| `recipes/ltx-2.5-a2v-two-stage/` | Active recipe (v2.0.0). `ltx-2.5-talking-clip/` is superseded |

Architecture: [../02-engines/A2V_ARCHITECTURE.md](../02-engines/A2V_ARCHITECTURE.md). Lip sync: [../06-production/LIP_SYNC.md](../06-production/LIP_SYNC.md). Experiments: [../08-checkpoints/CP3B_EXPERIMENTS.md](../08-checkpoints/CP3B_EXPERIMENTS.md).

## Prompt rule

Describe visuals only. Never put the spoken words in the prompt; the frozen audio drives the mouth. Default prompt comes from `actor.presentation` (no hardcoded gender).
