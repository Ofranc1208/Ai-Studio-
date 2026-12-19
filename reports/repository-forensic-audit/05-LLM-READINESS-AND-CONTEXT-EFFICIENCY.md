# 05 — LLM readiness and context efficiency

An agent that follows the read order in `AGENTS.md` can find the app, the ports, and the safety rules. An agent that also opens `ARCHITECTURE.md`, `PIPELINES.md`, `TROUBLESHOOTING.md`, and the director prompt will receive conflicting instructions and will not know which sentence is current. That is the readiness defect. It is not a missing vector index.

## What an agent can load

| Source | Role | Problem |
|---|---|---|
| `AGENTS.md` | Standing rules. Short enough to load first. | `AUD-055` and `AUD-056` need one precise sentence each. |
| `ENGINEERING_BOARD.md` | Who is editing what. | Dirty. `AUD-083` cites a commit that is not an ancestor of `HEAD`. |
| `CURRENT_STATE.md` | Checkpoint and next action. | Dirty. `AUD-082`. More than one "next" action. |
| `DEVELOPER_GUIDE.md` | Code map. | `AUD-016` names a superseded recipe. |
| `DIRECTOR_PROMPT.md`, `WRITER_PACK.md`, `PROFILES.md` | Sent to the Director, not to coding agents. | `AUD-008`, `AUD-010`, `AUD-057`, `AUD-058`. |
| `docs/08-checkpoints/` | Point-in-time evidence. | Too large to load whole. Two long files remain sectioned. |

Token estimates below use about 4 characters per token. They are estimates, not a tokenizer count.

| File | Lines | Rough tokens | Load? |
|---|---|---|---|
| `AGENTS.md` | about 150 | under 3,000 | Yes, first |
| `ARCHITECTURE.md` | 69 | under 1,500 | Only after `AUD-005` is corrected |
| `DIRECTOR_PROMPT.md` | short | under 2,000 | Creative runs only |
| A checkpoint of 1,000 lines | 800–1,000 | 8,000–15,000 | Do not load whole |

## Context rules that already work

- Creative instructions and engineering instructions are named as different files. Keep that split.
- Brand rules belong in a `## BRAND <id>` section. `healthRulesApply` already refuses to special-case a brand id (`AUD-009` is the word list and the stale name, not a missing brand switch).
- The brief reference note is explicitly not loaded at runtime.

## What to stop loading

- Do not paste `PIPELINES.md` into a coding prompt until `AUD-060` is fixed.
- Do not paste both the cinematography note and the look guide into one Director call until `AUD-058` is one paragraph.
- Do not load `package-lock.json` or recipe `workflow.api.json` for orientation. The TypeScript recipe loader and the manifest are the map.

## Readiness verdict

A new agent can implement a local change if it is pointed at `DEVELOPER_GUIDE.md` and the finding card. A new agent that treats every markdown file as current will "fix" the app back toward a CLI that was never the production path, or will forbid a Gemini WAV the standing rule allows. That is `AUD-005` and `AUD-081`, not a retrieval problem.
