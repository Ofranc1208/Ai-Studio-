# Phase 0 baseline · 2026-12-07

Frozen evidence for the A0 (current engine) comparison, taken before any Phase 1 change. Read-only; nothing in the library was modified.

| Item | Value |
|---|---|
| Branch / commit | `master` at `1aaad50` (code), `9c0a6c5` (pending docs committed first) |
| Working tree | clean apart from the untracked `AI Production Studio.lnk` (never committed) |
| `npm test` | 73 files, 372/372 passed (VERIFIED LOCALLY) |
| `npm run typecheck` | clean |
| `npm run lint` | clean |
| Source size | 21,464 lines in `src/**/*.ts(x)` excluding tests |
| Project data snapshot | `D:\AI-Movie-Studio\_backups\2026-12-07-phase0-baseline\` — copies of all 15 `project.json` files, `SHA256SUMS.txt`, commit id |
| Generation history | `D:\AI-Movie-Studio\03_Workflows\history_live` (incremental, unchanged); recipes and workflow JSON are in git at the commit above |
| Metrics | [metrics.json](metrics.json), from `npx tsx scripts/baseline-metrics.ts` (read-only) |

## What the metrics show (VERIFIED LOCALLY, from project records)

- **Every approved shot image or clip in the library was approved by automation:** 32 approvals, all by a "Studio auto-check" reviewer, none by the owner (D16).
- Still remakes are frequent: `is-cheap-magnesium-really-better-value` 69 candidates for 20 shots; `multivitamin-working-against-you` 47 for 17; `vitamin-morning-story-v2` 33 for 17.
- Automatic rejections: 28 shots rejected by the still or identity check across projects; identity-check failures recorded on 12 candidates.
- Manual corrections (owner `shot_edited` events): 95 in `multivitamin-working-against-you`, 31 in `vitamin-morning-story`, 30 in `vitamin-d-guessing-game-v2`.
- Clip generation times are recorded only for b-roll takes with a sidecar (`elapsedMs`): median 4.3 min (H3) in `multivitamin-working-against-you`, 1.9 min in `vitamin-morning-story-v2`.
- **No AI cost was recorded anywhere** before Phase 0: the Director draft returned an estimate that was not stored, and still checks, identity checks, suggestions and TTS had no cost tracking at all.

Not available: per-call AI latency and cost before Phase 0, keyframe render times (not stored on candidates), owner viewing time.
