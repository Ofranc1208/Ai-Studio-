# 09 — Technical debt register

The machine-readable register is `findings.json`. The readable cards, with file, lines, evidence, correction, and acceptance, are in [02-FILE-BY-FILE-ANALYSIS.md](02-FILE-BY-FILE-ANALYSIS.md). This page is the index by correction phase. Severity is after the 2026-12-14 reassessment.

| Phase | Objective | IDs |
|---|---|---|
| 0 | Confine paths. Fail closed on the GPU. | `AUD-006` `AUD-011` `AUD-014` `AUD-032` `AUD-033` `AUD-043` `AUD-048` `AUD-067` `AUD-077` `AUD-079` `AUD-084` |
| 1 | A read or a partial body must not replace a record. | `AUD-019` `AUD-034` `AUD-038` `AUD-045` `AUD-046` `AUD-062` `AUD-069` `AUD-070` `AUD-074` |
| 2 | Approval and generation refer to the current asset. | `AUD-012` `AUD-018` `AUD-026` `AUD-027` `AUD-028` `AUD-029` `AUD-036` `AUD-040` `AUD-047` `AUD-056` `AUD-064` `AUD-065` `AUD-068` `AUD-073` `AUD-075` `AUD-078` `AUD-080` |
| 3 | Evidence labels and prompt rules follow the same facts. | `AUD-002` `AUD-003` `AUD-008` `AUD-009` `AUD-010` `AUD-022` `AUD-023` `AUD-024` `AUD-025` `AUD-037` `AUD-057` `AUD-058` `AUD-061` `AUD-063` `AUD-072` `AUD-076` |
| 4 | The handbook matches the code. | `AUD-005` `AUD-016` `AUD-055` `AUD-059` `AUD-060` `AUD-071` `AUD-081` `AUD-082` `AUD-083` |
| 5 | Tests fail when the safeguard is removed. | `AUD-085` `AUD-086` |
| 6 | Remaining debt. Do these only when the phase above is done, or leave them. | `AUD-001` `AUD-004` `AUD-007` `AUD-013` `AUD-015` `AUD-017` `AUD-020` `AUD-021` `AUD-030` `AUD-031` `AUD-035` `AUD-039` `AUD-041` `AUD-042` `AUD-044` `AUD-049` `AUD-050` `AUD-051` `AUD-052` `AUD-053` `AUD-054` `AUD-066` |

Phase 6 includes items that must not be "cleaned up" by deletion: `AUD-017`, `AUD-044`, `AUD-049`.

## Severity moves in this pass

| ID | Was | Now | Why |
|---|---|---|---|
| `AUD-046` | P2 | P3 | An existing file is refused. The race is two creators of a new path. |
| `AUD-079` | P2 | P3 | The script waits and does not reach `holdGpu`. |
| `AUD-080` | P2 | P3 | The promote body cannot change `workflowFile`. Other checks remain. |

`AUD-009`, `AUD-011`, `AUD-024`, `AUD-037`, `AUD-064`, `AUD-067`, `AUD-084`, `AUD-085`, and `AUD-086` kept the severities named in [15-RED-TEAM-VERIFICATION.md](15-RED-TEAM-VERIFICATION.md).

## Debt that is not this register

The five failing research tests and three typecheck errors are uncommitted Master Brief work. They are not given IDs here.
