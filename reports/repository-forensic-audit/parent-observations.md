# Parent observations

These are the coordinator's own reads. They are not consolidated findings yet. Specialists must confirm or reject them. No application file was edited.

## PARENT-OBS-001 — Platform move is a path change of a reserved stub

Confirmed by reading both files.

- New file `src/components/creative-studio/platforms/facebook/components/facebook-workspace.tsx` lines 1–15 renders `ReservedWorkspace` and says "Status: reserved. No Facebook generation is implemented."
- The deleted HEAD copy is the same component. The import of `shared` changed from `../shared` to `../../shared` because the file moved one directory deeper.
- `registry.tsx` lines 18–28 maps all nine slugs to those workspace components. The registry is real. The evaluation, generation, knowledge, prompts, and tests directories are zero-byte `.gitkeep` files.
- Disposition candidate: the new tree is not yet a per-platform generation system. Do not describe it as one.

## PARENT-OBS-002 — Home page swallows story import failure and defaults to one story

Confirmed in `src/app/page.tsx`.

- Line 14: `await ensureGodnoseStoryImported().catch(() => undefined)`.
- Line 25: `initialStoryId` is the `story` query or `GODNOSE_STORY_ID`.
- This is uncommitted behavior in the working tree (page.tsx is modified). Recovery and story-ownership specialists need to trace `ensureGodnoseStoryImported`.

## PARENT-OBS-003 — Foundation architecture doc is older than the tree

`docs/01-foundation/ARCHITECTURE.md` line 3 is dated 2026-11-30. Line 13 says recipes are "none built". The corpus inventory contains a `recipes/` directory with first-party files. Whether those recipes are valid production workflows is not settled here. The sentence "none built" does not describe the current tree.

Line 17 says Qwen3-TTS is "not installed". That claim is not yet checked against `runtimes/`. Do not treat it as confirmed.

## PARENT-OBS-004 — Library directories outside the path table

`D:\AI-Movie-Studio\_library` top level (names only): actors, ai-ledger, brands, productions, projects, props, provenance, scenes, scenes-bg, stories, ugc, voices, wardrobe, `_snapshots`.

`src/lib/storage/roots.ts` `pathTable()` names actors, voices, products, brands, projects, stories, ugc, scenes, productions, approved, history, snapshots. It does not name `ai-ledger`, `props`, `scenes-bg`, or `provenance`. Products and approved are in the path table and were not in this one-level listing. This is a contract mismatch to investigate, not proof those folders are unused.

## PARENT-OBS-005 — Import cycles to verify, not yet judged

Regex graph sample:

- `business-knowledge.ts` → `loader.ts` → `parse.ts` → `director/profiles.ts` → `business-knowledge.ts`
- `lipsync/engine.ts` ↔ `lipsync/ltx-a2v.ts`
- `research-brief.tsx` ↔ `brief-status.ts`

Orphan scan false positives already excluded by the parent: `loading.tsx`, `not-found.tsx`, eslint, postcss, tailwind, remotion config. Real suspects left for the dead-code review: `flow.forensic.ts`, `vitest.forensic.config.mts`, `gpu-lock.probe.ts`, `run-acceptance.mjs`.

## Git baseline correction

32 porcelain lines that are not `??` are 23 modifications and 9 deletions. Untracked application files: 70. An earlier 96 figure was a PowerShell wildcard error.
