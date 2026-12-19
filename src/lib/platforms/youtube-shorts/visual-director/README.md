# Visual Director

Turns approved spoken beats into a shot outline and a visual proposal.

This README is for developers and coding agents. Luna receives `instructions/methodology.md` and `instructions/visual.md`. It does not receive this file.

## 1. Purpose

Decide what the viewer sees for each beat, and build the timeline cuts that hold those words.

## 2. Responsibilities

Visual storytelling and scene direction. Visual planning. Narrative-to-visual interpretation. Shot outline. Visual contract. Visual instructions.

## 3. Non-responsibilities

Spoken lines, claim checks, motion prompts, resource files, and GPU generation. Do not rewrite narration.

## 4. File map

| File | Purpose |
|---|---|
| `instructions.ts` | Loads `methodology.md` and `visual.md` |
| `context.ts` | Approved title, creative direction, lines, beats, timeline, a 12-row sample, and the capability sentences |
| `contract.ts` | Picture schema, coverage checks, and the note written onto a shot |
| `outline.ts` | Builds shots and cuts from beats. `rebuildOutline` keeps shots that already have media. New notes are empty |
| `plan.ts` | One Astra `shortsVisual` call, then Approve & apply onto the named shots. A stale story or timeline is refused. The handoff pin is documented in [../production-manager/README.md](../production-manager/README.md) |

## 5. Instructions

`instructions/methodology.md` must contain "Visual Director methodology". `instructions/visual.md` must contain "YouTube Shorts visual direction". The loader sends only that pair.

## 6. Inputs and outputs

Input: the approved spoken lines and beats, the selected title, the creative direction, the existing shots, a suggest sample, and five capability sentences. A mock story cannot become a visual proposal. The sample is not the library.

Output: shots and cuts on `project.json`, and `platforms/youtube-shorts/visual-plan.v1.json` plus `visual-plan.previous.json`.

## 7. Permitted dependencies

Project store, this department's instruction, context, and contract, `../timing.ts` for spoken duration, `readShortsBrief`, and the shared suggest functions with no model. Do not import Motion Director, Production Manager, recipe graphs, or the compiler.

## 8. Persistence and revisions

`outline.ts` writes shots and cuts. `plan.ts` writes the proposal file. Approve & apply then writes the same note onto every shot a picture names, and pins `visual.revision` on `project.visualDirection`, in one project save. The proposal file stays `pending_review`. Several shot ids on one picture are one still. An approved shot with `selectedTakeId` blocks the whole apply when the new note would replace it. A changed content-brief revision, selected title, spoken line, or shot id, beat, or duration blocks the apply. A proposal that changes after the review read and before that save is not written. Media on a shot is kept when the outline is rebuilt. The handoff is [../production-manager/README.md](../production-manager/README.md).

## 9. Model and expenditure

`writeVisualPlan` uses Astra for `shortsVisual` through the structured-output path, at medium effort and standard processing, with a 4,000-token output ceiling and a $0.50 reserve ceiling. The provider $1 budget guard still applies. Tests pass a fake chat. A new proposal copies the current and previous files to `visual-plan.rev.<stamp>.json` before replacing them.

## 10. Tests

Covered by `coverage.test.ts`, `../integration.test.ts`, and `../departments.test.ts`.

## 11. Status

Implemented with a fake chat: outline from beats, visual proposal, explicit shot coverage, and a stale-proposal refusal.

Deferred: still generation, exact asset choice, and motion. This department does not call ComfyUI.

## 12. For the next agent

Production Manager Phase 1 records the accepted revision and opens that department inside Creative Studio. Resource matching and generation stay planned. The map is [../production-manager/README.md](../production-manager/README.md). Do not load this README into the model.
