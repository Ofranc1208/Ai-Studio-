# Visual Director

Turns approved spoken beats into a shot outline and a visual proposal.

This README is for developers and coding agents. Luna receives only `instructions/visual.md`.

## 1. Purpose

Decide what the viewer sees for each beat, and build the timeline cuts that hold those words.

## 2. Responsibilities

Visual planning. Narrative-to-visual interpretation. Shot outline. Visual contract. Visual instructions.

## 3. Non-responsibilities

Spoken lines, claim checks, motion prompts, resource files, and GPU generation. Do not rewrite narration.

## 4. File map

| File | Purpose |
|---|---|
| `instructions.ts` | Loads `instructions/visual.md` |
| `contract.ts` | Visual proposal schema (`pictures[]`) |
| `outline.ts` | Builds shots and cuts from beats. `rebuildOutline` keeps shots that already have media |
| `plan.ts` | One Luna call, then apply onto shots that are not an approved selected take |

## 5. Instructions

`instructions/visual.md` — title must contain "YouTube Shorts visual direction".

## 6. Inputs and outputs

Input: `project.script.lines` and `project.beats` with `script.source === "youtube-shorts"`. A mock story cannot become a visual proposal.

Output: shots and cuts on `project.json`, and `platforms/youtube-shorts/visual-plan.v1.json` plus `visual-plan.previous.json`.

## 7. Permitted dependencies

Project store, this department's instruction and contract, and `../timing.ts` for spoken duration. Do not import Head of Story modules other than that shared helper. Do not import Motion Director or Production Manager.

## 8. Persistence and revisions

`outline.ts` writes shots and cuts. `plan.ts` writes the proposal file and, on apply, shot notes. An approved shot with `selectedTakeId` is left as it is. Media on a shot is kept when the outline is rebuilt.

## 9. Model and expenditure

`writeVisualPlan` uses Luna job `shortsVisual` through `chatFor`. It does not call `assertUnderCeiling` before the request. The provider budget guard still applies. Tests pass a fake chat.

## 10. Tests

Covered by `../integration.test.ts` and `../departments.test.ts`. There is no separate visual-only suite yet.

## 11. Status

Implemented with a fake chat: outline from beats, visual proposal, apply that skips an approved selected take.

Mocked: outline notes are still labeled `[Mock] Visual hold` when built by `outline.ts`.

Incomplete: professional visual judgment beyond the instruction file.

Deferred: still generation. This department does not call ComfyUI.

## 12. For the next agent

Do not start this department until the Head of Story assignment is done. When you do, stay inside this folder and `instructions/visual.md`. Do not load this README into the model.
