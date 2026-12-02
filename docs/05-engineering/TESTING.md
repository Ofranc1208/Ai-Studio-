# Testing

```bash
npm test
npm run typecheck
npm run lint
npm run preserve-history
```

Tests live next to the code as `*.test.ts` (Vitest). Do not claim a feature works until its tests or a recorded local run say so.

Checkpoint 2 (2026-12-01): 24 tests passed, `tsc --noEmit` clean, `eslint .` clean (`runtimes/**` ignored). History one-shot wrote 1 job; rerun reported `unchanged: 1`. Three Qwen3-TTS takes were generated and saved as pending review.

Checkpoint 3 (2026-12-01): 33 tests passed, tsc --noEmit clean, eslint . clean. Added talking-clip recipe fingerprint, partner-node blocks (LtxApi, GemmaAPI), LTX 8n+1 frame math, and WAV duration tests. See [../03-studios/ugc-studio.md](../03-studios/ugc-studio.md).

Checkpoint 3b (2026-12-01): **71 tests passed** (16 files), `tsc --noEmit` and `eslint .` clean. New: audio routing and both-stage freezing in the patched graph, no audio decode, frame/trim math, cache isolation (unique uploads), poll errors/vanished jobs/timeouts, output retrieval by node+prefix, v1→v2 metadata, quality gates, Range responses, voice speaker validation, fingerprint v2 coverage. Model quality is evaluated separately (Production Lab, [QUALITY_VALIDATION.md](QUALITY_VALIDATION.md)).

Approval gates, D-025 (2026-12-02): **116 tests passed** (23 files) on the Windows PC, `tsc --noEmit` and `eslint .` clean; `next build` compiles all routes (checked on an identical Linux copy; not run on the PC so the running dev server's `.next` is untouched). New: shared pins/invalidation and `enforceGate`; actor, scene, dialogue, clip and final gates; scene regeneration isolation; master-portrait, scene, take and render changes cascading to downstream approvals; experimental outputs never approvable; WAV import and the unchanged Qwen3-TTS default; benchmark B1 reproducing the submitted graph. Store-level tests use a throwaway library (`src/lib/testing/library-fixture.ts`); the ComfyUI client is mocked so no test can reach the GPU. `next build` was fixed by moving the Qwen3 speaker list to `src/lib/voices/qwen3-speakers.ts` (a client form had imported the Node TTS runtime).

Checkpoint t53u (2026-12-02, PC, 9:35 AM ET): **136 tests passed** (29 files), `tsc` and `eslint` clean, `npm run build` exit 0 **in place on the PC** (dev server kept running). HTTP verification: 93/93 checks against the dev server with temporary `zz-gt-*` records (removed afterwards). Evidence and coverage gaps: [../08-checkpoints/CHECKPOINT_UI_VERIFICATION.md](../08-checkpoints/CHECKPOINT_UI_VERIFICATION.md). New: promotion (clip/scene), regeneration requests, scene independence, master import, talking-clip dry run vs B1.
