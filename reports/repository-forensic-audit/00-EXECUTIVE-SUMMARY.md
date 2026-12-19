# 00 — Executive summary

**AUDIT COMPLETE — READY FOR REMEDIATION**

Frozen baseline: `b906bb86` on `master`. The audit did not edit application code, tests, or configuration, and it did not revert the uncommitted Master Brief work. Implementation is not authorized by this report.

## How healthy is the repository?

It is a working local studio with one project file, approval gates, and a real generation path through ComfyUI. It is not a repository whose handbook, GPU idle checks, or test suite can be treated as safety controls. The register holds 86 findings, `AUD-001` through `AUD-086`: **44 P2, 41 P3, 1 P4**. There is no P0 and no P1.

Overall score: **67 / 100** (substantial remediation). The arithmetic is in [17-REPOSITORY-SCORECARD.md](17-REPOSITORY-SCORECARD.md).

## How trustworthy is the test suite?

Useful, and not sufficient. On this dirty tree Vitest reported 132 files and 671 tests: 665 passed, 5 failed, 1 skipped. The five failures are all in `src/lib/projects/research.test.ts` and belong to the uncommitted Master Brief work, not to commit `b906bb86`. Typecheck reports three errors in those same dirty files. Lint exits 0 with six warnings.

Separate from those failures, two tests stay green if a production check is removed (`AUD-085`, `AUD-086`). Several other tests call the real function and lock the current defect (`AUD-009`, `AUD-024`, `AUD-037`, `AUD-084`). The GPU curl failure path is not what `gpu-lock.file.test.ts` exercises.

## What is strongest?

- `assertSafeId` and `resolveUnder` already guard actors, projects, scenes, voices, wardrobe, stories, and locations.
- The in-process GPU lock still throws when a second direct `generate`, `angle`, or `portrait` owner arrives while one is held (`AUD-032` is narrower than a missing lock).
- Clip promotion still requires the recipe, the pin, the license, and the owner. One weak file check is `AUD-080`.
- The lip-sync and voice modules are small boundaries. The voice engine refuses an unknown speaker and refuses to generate an import-only profile.
- The generation inspector dry-runs and does not write. Progress chips read the existing gates.
- API bodies that use Zod reject a malformed body before a write.

## What is weakest?

- Queue probes that treat a thrown read as an empty queue (`AUD-011`, `AUD-084`).
- Brand research paths that join the URL id and create the directory (`AUD-067`). A talking-clip body can pass `imagePath` through to `readFile` (`AUD-077`).
- A topic-history file that fails to parse is replaced (`AUD-074`). A project update fills omitted fields with schema defaults, including an empty shot list (`AUD-019`).
- A script save leaves the previous shot audio and shot approval in place (`AUD-064`).
- The handbook disagrees with the code on engines, frame rate, cinematic wording, and which voice providers are allowed (`AUD-005`, `AUD-055`, `AUD-057`, `AUD-058`, `AUD-081`).

## What technical debt exists?

86 confirmed items, grouped into seven correction phases in [18-PRIORITIZED-REMEDIATION-PLAN.md](18-PRIORITIZED-REMEDIATION-PLAN.md). Most of the debt is one missing check, one fail-open catch, or a document that still describes an earlier design. It is not a reason to add a second framework, a compatibility layer, or a new service.

## What requires immediate correction?

Phase 0 only, and only after the owner authorizes implementation:

1. Fail closed when a ComfyUI queue probe throws (`AUD-011`, `AUD-084`).
2. Put `brandDir` and the talking-clip image path through the existing safe-id and root checks (`AUD-067`, `AUD-077`).
3. Refuse to replace an unreadable `topic-history.json` (`AUD-074`).
4. Refuse a project write that would clear shots or brand because the body omitted them (`AUD-019`).

## What can stay unchanged?

- `storiesRoot()` in the working tree (`AUD-049`). It is uncommitted and in use. Do not revert it.
- The face comparison image (`AUD-044`). Do not open it and do not delete it.
- Untracked forensic scratch (`AUD-017`): `flow.forensic.ts`, `vitest.forensic.config.mts`, `scripts/probe-zynava-html.mjs`, and the root story-pipeline note. Do not commit them and do not delete them as part of this audit.
- The platform workspace stubs (`AUD-001`) until the owner drops those platforms. Do not invent adapters for them.
- The B1 talking-clip constants in the production queue. The advanced page is the path that skips them (`AUD-068`).
- The Master Brief files currently dirty in the working tree. Their test and typecheck failures are that work in progress.

## What should be simplified or removed?

- One queue-probe result: failure is busy, never idle. Delete the catch that returns an empty queue.
- One path helper for brand folders, the same `assertSafeId` and `resolveUnder` the other stores use.
- The local `simulateConfirm` copy, once the page handler is what the test calls (`AUD-085`).
- Status rows in `docs/01-foundation/ARCHITECTURE.md` that still say the CLI, the recipes, and local voice are unbuilt (`AUD-005`).
- Do not add a legacy reader, a second lock, or a temporary flag to preserve the fail-open behavior.

## Are there critical or high-priority findings?

No P0. No P1. A challenger asked to raise `AUD-067` to P0 because a crafted brand id could be joined outside the library. The parent confirmed the join and the `mkdir`, and did not send a request, so delivery of that id through the Next router is not demonstrated. It stays P2 and is still in Phase 0.

The high-priority P2 cluster is `AUD-011`, `AUD-084`, `AUD-067`, `AUD-077`, `AUD-074`, `AUD-019`, and `AUD-064`.

## Is the remediation plan ready?

Yes. [18-PRIORITIZED-REMEDIATION-PLAN.md](18-PRIORITIZED-REMEDIATION-PLAN.md) is the sequence for Claude Code. Each phase has a completion gate. Do not start it from this audit.

## Independent challenge

Four read-only challengers re-opened the severity questions. Their disagreements are recorded in [15-RED-TEAM-VERIFICATION.md](15-RED-TEAM-VERIFICATION.md).

- [GPU challenge](e0bee1be-fab4-4cf3-830f-30269558b02f)
- [Test challenge](0481aa70-ac2a-4453-8536-c250f669da35)
- [Data-loss challenge](3cdc1ff2-aa9b-4146-95ce-c18ddc4faf55)
- [Path and approval challenge](6869ce3f-0e0c-4693-adcc-918b92146dad)

Three severities moved down: `AUD-046`, `AUD-079`, and `AUD-080`, all from P2 to P3. Nothing moved up.
