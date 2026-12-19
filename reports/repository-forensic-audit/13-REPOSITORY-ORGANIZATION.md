# 13 — Repository organization

## What is in the right place

- `src/app/api` routes call `src/lib`. Logic is not supposed to grow inside the route file. Several routes still pass a raw id or a raw body through (`AUD-067`, `AUD-019`). That is a missing call, not a wrong folder.
- `src/lib/<area>/` with the original file kept as the entry matches the project rule. `business-knowledge.ts` re-exports the folder. The cycle in `AUD-015` is the import of `mdSection` from `profiles.ts`, not a second barrel.
- Recipes live in `recipes/`. Scripts that are one-off live in `scripts/`. Blender is not on the request path.
- Docs have one decisions file and one agent file. The problem is stale chapters, not too many folders (`AUD-005`, `AUD-060`).

## What is noise

| Item | Treatment |
|---|---|
| Nine deleted platform workspace files in the working tree, and `AUD-001` stubs | Owner decision. Do not rebuild them as empty adapters. |
| Nested `.claude/worktrees/actor-studio` | Not the product. `eslint .` still lints it. Ignore that tree in eslint when someone next touches the config. Not a finding to fix inside a product phase. |
| `flow.forensic.ts`, `vitest.forensic.config.mts`, `scripts/probe-zynava-html.mjs`, root story-pipeline note | `AUD-017`. Do not commit. Do not delete during this audit. |
| `reports/repository-forensic-audit/` | This audit. Not gitignored. Do not load it as agent instructions. |
| Face PNG in docs | `AUD-044`. Owner decision before any git removal. |

## Duplicate implementations

- Confirm logic copied into `simulateConfirm` (`AUD-085`).
- Queue idle implemented as curl in the lock, as a fetch probe in Finish, and as a wait loop in two scripts (`AUD-011`, `AUD-084`, `AUD-043`, `AUD-079`). One function should own "is the queue idle?".
- Story editing mounted twice (`AUD-007`).
- `mdSection` lives in `profiles.ts` and is imported by the brand parser, which pulls the profile loader back (`AUD-015`). Move the heading helper to a file that imports nothing from brands.

Do not create a `shared/` framework to hold these. Move the heading helper. Point the probes at one function. Delete the test copy when the test calls the page or the extracted guard.
