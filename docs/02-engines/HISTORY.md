# ComfyUI history preservation

Status: IMPLEMENTED and tested 2026-12-01 (VERIFIED LOCALLY).

ComfyUI `/history` is in-memory and clears on restart. The studio writes incremental, non-destructive per-job files to D: so later jobs survive a Desktop restart.

## Location

`D:\AI-Movie-Studio\03_Workflows\history_live\` (`STUDIO_HISTORY_ROOT`)

- `jobs/<prompt_id>.json` — raw history entry plus a conservative summary (prompt id, status, seed, prompt, model names, input/output refs). Missing fields stay `null`. Nothing is reconstructed.
- `INDEX.json` — last scan counts.
- `LOST_HISTORY.json` — accurate record of the 2026-12-01 gap.

## How it runs

- App-side poller: `src/instrumentation.ts` starts `startHistoryPreserver()` every 15 seconds when `npm run dev` is running, unless `STUDIO_HISTORY_PRESERVE=false`.
- One-shot or watch: `npm run preserve-history` and `npm run preserve-history:watch`.
- Implementation: `src/lib/history/preserve.ts`. Tests: `src/lib/history/preserve.test.ts`.

Writes are atomic and idempotent. A second scan of an unchanged job is reported as `unchanged`.

## Lost history (do not invent data)

On 2026-12-01 at 6:22 PM America/New_York, Comfy Desktop 1.2.3 installed over 1.2.2 and the app restarted. `/history` was empty. Jobs after the 2026-11-30 9:30 PM ET export have no recoverable seeds, prompts, or workflow JSON from the API. Media from that period was preserved by SHA-256 copy at `D:\AI-Movie-Studio\03_Workflows\media_preservation_2026-12-01`. The 93-job export at `history_export_2026-11-30` remains the last recoverable prompt history.

## Evidence

- First live run: scanned 1, written 1 (`abdadc12-b187-448b-9422-7aa4f6810b03`, the Checkpoint 1 Z-Image portrait). Queue empty.
- Immediate rerun: scanned 1, written 0, updated 0, unchanged 1.
