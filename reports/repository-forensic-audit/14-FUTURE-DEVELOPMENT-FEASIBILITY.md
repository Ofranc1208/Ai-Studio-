# 14 — Future development feasibility

The app can take the next production feature without a rewrite. The features that are unsafe to stack on top of the current code are a second GPU caller, a new brand-file writer, and a new "partial update" of `project.json`.

## Feasible now

- Finish the Master Brief on the dirty research files, including the five failing tests and the three type errors. That work is already in the tree.
- Add a field to `project.json` through the existing schema, with a test on the library fixture.
- Add a recipe by the existing manifest and loader, after `AUD-014` uses `assertSafeId`.
- Keep Cast → Story → Storyboard → Production → Render. Review stays on the storyboard.

## Not feasible until Phase 0 and Phase 1

- A second machine or a second process that also generates. The lock file is the right idea and the probe fails open (`AUD-011`).
- Any new route that takes an id and joins it onto a D: folder. Copy `actorDir`, not `brandDir`.
- Unattended script batches (`enrich-actors`, `wardrobe-after`) until their waits have a limit (`AUD-043`, `AUD-079`).

## Do not build

- A compatibility shim that accepts both the fail-open probe and a fail-closed probe.
- A second project store so old clients can omit `shots` and still mean "leave shots alone". Change `updateProject` so omitted keys are not applied. The app is the only client.
- Platform adapters for the reserved workspaces (`AUD-001`).
- A Blender runtime inside the Next server (`AUD-039`, `AUD-041`).
- Cloud generation, a new model, or a paid provider. `AUD-055` stays until the owner changes `AGENTS.md`.

## Owner decisions that block a doc phase, not the code

- Whether OpenAI and Gemini text are allowed when the env flag is on (`AUD-055`).
- Whether the face PNG leaves git (`AUD-044`).
- Which next action `CURRENT_STATE.md` should name (`AUD-082`).
- The one cinematic sentence (`AUD-058`).

Code phases 0, 1, 2, and 5 do not need those decisions.
