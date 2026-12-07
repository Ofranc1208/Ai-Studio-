# Benchmark: The Wrong Car and Before the Doors Open

Status (2026-12-07): **The Wrong Car run once** (arms A1 and B, 33 keyframes, nothing approved): [runs/wrong-car-2026-12-07.md](runs/wrong-car-2026-12-07.md). Before the Doors Open is not run. Each run needs the owner's separate authorisation for paid OpenAI calls and for GPU time.

## What is fixed

| File | What it holds |
|---|---|
| [briefs/wrong-car.json](briefs/wrong-car.json) | Mini-drama: the project to create, its frozen reference plan (one story scene, a scene master and three shots with start and end states), seeds, acceptance criteria |
| [briefs/doors-open.json](briefs/doors-open.json) | Documentary: two story scenes joined by a time jump, a verified claim, three shots, seeds, acceptance criteria |
| [reports/](reports/) | The frozen dry run of each brief: routing, reference slots and their roles, compiled image and motion prompts, negative use, sampler settings, the seed check, and the worst-case planning cost per arm |

The briefs are data. `src/lib/benchmark/harness.ts` has no story-specific code: any brief file added to `briefs/` is planned the same way.

`src/lib/benchmark/harness.test.ts` rebuilds every report in the test library and fails when it no longer matches the frozen copy. A change to the planner, compiler, references or recipes therefore shows as a diff. Re-freeze only after a deliberate change:

```powershell
$env:UPDATE_BENCHMARK = "1"; npx vitest run src/lib/benchmark; Remove-Item Env:UPDATE_BENCHMARK
```

## Arms

| Arm | Planning | Then |
|---|---|---|
| **A0** frozen original | The Director prompt and engine at the Phase 0 baseline commit `1aaad50`, one writer pass. Reproduce it from a checkout of that commit. | That commit's engine |
| **A1** corrected single pass | `director/llm.ts`: writer (Terra), scoring (Luna), at most one revision, applied with Preview then Apply | The current engine |
| **B** modular tasks | Story step, "Plan in steps": concept and story (Sol), scenes and shots (Terra), review (Luna), applied with Preview then Apply | The current engine |

A1 and B share everything after planning: the same import, contract, compiler, reference resolver, recipes and seeds. So the comparison isolates the planning. A0 against A1 on the **frozen reference plan** (the plan in each brief) isolates the engine changes; Phase 1 did that for the prompts (see [PHASE1_REPORT](../08-checkpoints/PHASE1_REPORT_2026-12-07.md) §6).

## Seeds

Each brief lists three seeds:
- Wrong Car: 11, 23, 37.
- Doors Open: 5, 19, 41.

Every arm makes every keyframe at every seed. The report's seed check confirms that between seeds only the seed changes in the submitted graph. Any difference between arms at the same seed therefore comes from the plan, not from hidden settings.

## Cost (worst case before any call; from the frozen reports)

| | A1 | B | B, every task retried once |
|---|---|---|---|
| Wrong Car | $0.38 | $0.34 | $0.68 |
| Doors Open | $0.38 | $0.34 | $0.68 |

- Budget per video: target $0.50, maximum $1.00.
- The guard reserves the worst case before each call, records the real cost, and refuses a call that could pass the maximum.
- A0 recorded no cost at the baseline, because no ledger existed then.
- GPU time is not a cost here. The baseline's recorded clip times were a median of 1.9 to 4.3 minutes per B-roll clip ([baseline metrics](../08-checkpoints/baseline-2026-12-07/README.md)).

## Protocol for the first authorised run

1. Cast approved actors for the stand-in roles named in each brief (`standIns`), and create each project from its brief.
2. **A1:** draft with the Director, then Preview and Apply. **B:** press Check models (free), then Run all steps, Preview and Apply. Record the ledger totals of each.
3. Make every keyframe at each of the three seeds; one GPU job at a time.
4. The owner judges each picture against the brief's acceptance criteria, blind to the arm where possible.
5. The owner approves the stills they accept; only then are clips, voice and the edit made for the winning plan.

An agent's grade is advice. Only the owner approves.

## What the dry runs cannot show

- Picture quality, identity likeness, motion and voice delivery. These are untested until the authorised run.
- The scene master's reference role: no master image exists yet, so later shots are planned without it. Each report names what is missing ("needs a start image") instead of guessing.
