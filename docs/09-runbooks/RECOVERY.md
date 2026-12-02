# Recovery

## ComfyUI history lost after a restart

`/history` is in-memory. After a restart, recover jobs from `D:\AI-Movie-Studio\03_Workflows\history_live\jobs\`. If a job predates the live preserver and is not in `history_export_2026-11-30`, treat prompt/seed data as unrecoverable. Media may still exist in `media_preservation_2026-12-01` or ComfyUI `output\`.

## Do not reconstruct

Never invent seeds, prompts, or workflows and present them as original job data.

## App snapshot

Restore source from a folder under `D:\AI-Movie-Studio\_snapshots\`. Exclude-nothing copies already omit `node_modules` and `.next`; run `npm install` after a restore.
