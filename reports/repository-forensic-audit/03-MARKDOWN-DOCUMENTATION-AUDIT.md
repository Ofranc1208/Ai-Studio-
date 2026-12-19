# 03 — Markdown documentation audit

The handbook is usable as a map and unreliable as a status board. `AGENTS.md` is the standing engineering file. `DECISIONS.md` is the only policy register. Runtime creative text lives in `DIRECTOR_PROMPT.md`, `WRITER_PACK.md`, and `PROFILES.md`. Several dated chapters still describe the November 2026 design.

## Disposition

| Treatment | Examples | Finding |
|---|---|---|
| Keep as the authority | `AGENTS.md`, `DECISIONS.md`, `DEVELOPER_GUIDE.md` (after the stale recipe name is fixed) | `AUD-016`, `AUD-055` |
| Rewrite the status table | `docs/01-foundation/ARCHITECTURE.md` still says recipes are unbuilt, the studio CLI is unbuilt, and local voice is not installed. The Next app submits Comfy graphs and Qwen3-TTS runs. | `AUD-005` |
| Mark historical, do not delete | `docs/06-production/PIPELINES.md` (2026-11-30) says every pipeline is proposed. The accepted path is the B1 two-stage recipe. | `AUD-060` |
| Fix one sentence | `docs/09-runbooks/TROUBLESHOOTING.md` says Gemini and ElevenLabs are not authorized. `AGENTS.md` allows a Gemini voice WAV after the owner confirms charges and rights. | `AUD-081` |
| Fix the frame-rate line | `DIRECTOR_PROMPT.md` and the checklist say 1080×1920 at 30 fps. The benchmark is 1088×1920 at 24 fps, and `PIPELINES.md` says not to resample LTX to 30. | `AUD-057` |
| Pick one look | Cinematography notes ban the word cinematic and ask for negative space. The look guide and the director prompt require "Cinematic film still" and forbid leaving negative space for text. | `AUD-058` |
| Drop the unused name | `PROFILES.md` cites `HEALTH_BRANDS`. The function takes the subject text. | `AUD-009` |
| Do not commit | Root `STORY_PIPELINE_FINDINGS_2026-12-10.md` still states title weights the code no longer uses. | `AUD-059`, `AUD-017` |
| Re-read before quoting | `CURRENT_STATE.md` and `ENGINEERING_BOARD.md` are dirty. The board cites `efbc86c`, which exists and is not an ancestor of `HEAD`. `eaf2400` is the ancestor with the same subject. | `AUD-082`, `AUD-083` |
| Not a runtime prompt | `docs/reference/13-research-brief-reference.md` says Protocol 13 is the instruction the brief model receives. The note itself is a source record. | none |

`documentation-inventory.json` holds per-file review status for the files the packs touched. It is not a second disposition system. Where a card above and that JSON disagree, the finding ID wins.

Checkpoint markdown under `docs/08-checkpoints/` is evidence of a date. The 2026-12-07 audit and architecture report remain the current checkpoint pair named by `AGENTS.md`. Later checkpoint files that still describe old title weights or an unfinished compare procedure were not promoted to new IDs when they repeated `AUD-059` or `AUD-042`.
