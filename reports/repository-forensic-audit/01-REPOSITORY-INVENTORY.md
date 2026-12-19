# 01 — Repository inventory

## Baseline

| Item | Value |
|---|---|
| Commit | `b906bb86e6bdf4612bc5456fbb34ebb1abca8fef` |
| Branch | `master` |
| Frozen corpus | 911 files |
| Ledger now | 912 files |
| Added after the corpus was built | `docs/reference/13-research-brief-reference.md` (read in full; not loaded at runtime) |
| Unreviewed | 0 |
| Secret excluded, not read | `.env.local` |

The frozen porcelain is `baseline/git-status.porcelain.txt`. The closing porcelain is `baseline/git-status-final-2026-12-14.porcelain.txt`. The frozen file was not overwritten.

## Review status (912)

| Status | Files | What it means |
|---|---|---|
| reviewed | 837 | Read, including the files re-read in this consolidation |
| reviewed-empty | 45 | Zero-length or placeholder, recorded as empty |
| inventory-only | 21 | Binary, bytecode, shortcut, or build info. Contents not interpreted |
| sectioned | 8 | Opened in ranges. Listed below |
| excluded-secret | 1 | `.env.local` |

829 + 8 was an intermediate count. The final code re-read moved eight short or medium modules from sectioned to reviewed. The arithmetic of the frozen 911 is: every original row is still present. The 912th row is the reference note.

## Sectioned files that remain

These were not read line by line. That is a coverage limit, not an unreviewed file.

| File | Why this is enough for its risk |
|---|---|
| `package-lock.json`, `remotion/package-lock.json` | Lockfiles. First lines only. Dependency claims were not re-derived from the whole lock. |
| Three `workflow.api.json` recipe graphs | First 80 lines. The manifests and the TypeScript adapters were read. A node buried later in the graph was not re-checked. |
| `docs/08-checkpoints/evidence/creative-compare-2026-12-09.json` | Evidence dump. Ranges at the start and the end. |
| `INDEPENDENT_AUDIT_2026-12-10.md`, `ZYNAVA_FINAL_VERIFICATION_2026-12-10.md` | Prior audits. Ranges at the start and the end. They are historical. `AUD-082` and `AUD-059` cover the living contradictions. |

`gpu-lock.ts`, `ARCHITECTURE.md`, `parse.ts`, `qwen3-engine.ts`, `progress.ts`, `inspect.ts`, `research-brief.tsx`, and the lip-sync and voice engine files were sectioned earlier and were read in full during this consolidation.

## Inventory-only

Twenty-one paths: `.gitignore` files, `AI Production Studio.lnk`, Python bytecode, `tsconfig.tsbuildinfo`, icons, logos, Remotion input PNGs, and `docs/07-research/hannah_s01_v6_k2x_face_compare.png`. The face image is `AUD-044`. It was not opened.

## Test inventory versus the run

The ledger contains 132 test-like files, all reviewed. Vitest reported 132 files: 130 passed, 1 failed, 1 skipped. The resume pack's figure of 130 was the number still unread at that moment, plus tests already marked reviewed. The counts match. Test *cases* are a different number: 671, of which 5 failed.

## Findings versus the earlier "49"

After agents 01–20 the register had 49 findings: P2 29, P3 19, P4 1. That sum is 49. Resume packs added `AUD-050` through `AUD-086`. The current register is 86 IDs with no gaps and no duplicates. After reassessment: P2 44, P3 41, P4 1.

## Working tree versus the frozen commit

`git diff --name-status b906bb86` (reports excluded) shows Master Brief and studio edits that this audit did not make. Tracked paths include the research modules, `src/lib/storage/roots.ts`, `src/lib/storage/paths.ts`, scene approval, the start-project panels, `src/app/page.tsx`, brand knowledge, director routing, and several handbook files. Nine platform workspace files are deleted in the working tree. Untracked work includes stories code, per-platform trees, and this `reports/` directory.

Findings whose file is in that diff are marked **dirty** on the card in [02-FILE-BY-FILE-ANALYSIS.md](02-FILE-BY-FILE-ANALYSIS.md). Re-read those lines before editing. Do not revert them to make the audit clean.
