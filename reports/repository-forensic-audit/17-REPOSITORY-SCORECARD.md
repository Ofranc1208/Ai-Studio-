# 17 — Repository scorecard

Score: **67 / 100**. Band: **60–74, substantial remediation**. Confidence: **medium**.

The score is not lowered because 665 tests pass, and it is not raised for the same reason. Passing tests that lock a defect do not add points.

## Weights

| Category | Weight | Score | Points | Why this score |
|---|---|---|---|---|
| Architectural integrity | 15 | 72 | 10.80 | Stores, engines, and the project file are separated. Brand paths, partial project writes, and one import cycle break the pattern. `AUD-015`, `AUD-019`, `AUD-067`. |
| LLM comprehension | 15 | 64 | 9.60 | `AGENTS.md` has a read order. Architecture, pipelines, troubleshooting, and current state contradict it. `AUD-005`, `AUD-055`, `AUD-082`. |
| Documentation accuracy | 12 | 58 | 6.96 | The largest gap. Frame rate, recipe name, provider rule, and pipeline status are wrong in files an agent will open. |
| Code quality | 10 | 70 | 7.00 | Zod, `StudioError`, and small engine modules. Fail-open catches and whole-file writes are local and repeated. |
| Testing | 10 | 66 | 6.60 | Broad unit suite. Two safeguards can be deleted without a red test. Five failures are in-progress Master Brief work. |
| Security | 10 | 71 | 7.10 | Localhost, secret excluded, most ids checked. `AUD-067` and `AUD-077` are the holes. No demonstrated remote write. |
| Technical debt | 8 | 63 | 5.04 | 44 P2 items. They cluster. They are not a rewrite. |
| Performance | 5 | 74 | 3.70 | No measured waste. Probe and script waits are the issue. `AUD-021` is minor. |
| Repository organization | 5 | 68 | 3.40 | Folders match the architecture. Platform stubs, a nested worktree, and forensic scratch add noise. |
| Future feasibility | 5 | 73 | 3.65 | The next feature fits the current modules once Phase 0 and Phase 1 land. |
| AI integration | 5 | 67 | 3.35 | One lip-sync engine and a real brief record. Prompt files disagree, and quote support overstates a string match. |

Points: 10.80 + 9.60 + 6.96 + 7.00 + 6.60 + 7.10 + 5.04 + 3.70 + 3.40 + 3.65 + 3.35 = **67.20**, reported as **67**.

## What would move the score

- Phase 0 and Phase 1 landing, with tests that fail on the old behavior: architecture, security, and debt move together. A score in the high 70s is plausible. A score above 85 is not, until the handbook matches the code.
- Rewriting the app to raise the score would lower it. The missing pieces are checks that already exist in `paths.ts`.

## Limitations

Workflow graphs and two long checkpoint files were not read line by line. The working tree moved during the audit. Scores for documentation and AI integration use the dirty copies of `CURRENT_STATE.md` and the research modules only where the card says dirty.
