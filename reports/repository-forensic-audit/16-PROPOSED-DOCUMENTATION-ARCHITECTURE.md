# 16 — Proposed documentation architecture

Do not add a new documentation tree. Keep the files that already have a job, and stop treating dated chapters as current.

| File | Job after the doc phase |
|---|---|
| `AGENTS.md` | Standing rules, ports, safety. One sentence on OpenAI and Gemini that matches the owner's decision (`AUD-055`). One sentence that names promotion as the way an experimental clip becomes reviewable (`AUD-056`). |
| `DECISIONS.md` | The only policy IDs. No new decision unless the owner approves one. |
| `DEVELOPER_GUIDE.md` | Code map. Name `ltx-2.5-a2v-two-stage` as the talking recipe (`AUD-016`). |
| `CURRENT_STATE.md` | One checkpoint and one next action (`AUD-082`). The file is dirty. Edit it in the Master Brief work, not as a drive-by. |
| `ENGINEERING_BOARD.md` | Who is editing. Cite `eaf2400` instead of `efbc86c` (`AUD-083`). |
| `DIRECTOR_PROMPT.md`, `WRITER_PACK.md`, `PROFILES.md` | The only creative instructions sent to the model. One frame size, one fps, one cinematic sentence (`AUD-057`, `AUD-058`). Delete the `HEALTH_BRANDS` name (`AUD-009`). |
| `docs/01-foundation/ARCHITECTURE.md` | Replace the status table with the app that exists (`AUD-005`). Keep the storage table. |
| `docs/06-production/PIPELINES.md` | Say B1 is the accepted talking path, or mark the page historical (`AUD-060`). |
| `docs/09-runbooks/TROUBLESHOOTING.md` | Match `AGENTS.md` on imported Gemini WAV (`AUD-081`). |
| `docs/08-checkpoints/` | Evidence. Do not load it as instructions. Do not delete it. |
| `docs/reference/13-research-brief-reference.md` | Source note. Not runtime. Leave it out of the Director prompt. |

## What not to write

- A second architecture document that restates this audit.
- A glossary of the 86 IDs inside `AGENTS.md`. Link the developer guide at most.
- A migration guide for clients that depended on fail-open probes. There is one app.

## Owner text that code must not invent

The cinematic sentence, the provider rule, and the single next action are the owner's. Phase 4 lists them and does not guess the wording.
