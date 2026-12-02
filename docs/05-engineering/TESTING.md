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
