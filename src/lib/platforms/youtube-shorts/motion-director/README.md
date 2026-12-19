# Motion Director

Plans how a beat moves, and whether a still is enough.

This README is for developers and coding agents. Luna receives only `instructions/motion.md`.

## 1. Purpose

Own movement, performance, and the choice to hold still. A final move waits for a selected still and a real voice duration.

## 2. Responsibilities

Performance, movement, and image-to-video direction. Motion planning. Performance direction as a proposal. Motion contract. Motion instructions.

## 3. Non-responsibilities

Spoken lines, shot design, resource files, importing a motion clip, and rendering. The shared motion library is `src/lib/library/motion.ts`, not this folder.

## 4. File map

| File | Purpose |
|---|---|
| `instructions.ts` | Loads `instructions/motion.md` |
| `contract.ts` | Motion proposal schema, patterns, and the final-move refusal |
| `plan.ts` | One Luna call, then apply `motionId` onto shots that are not an approved selected take |

## 5. Instructions

`instructions/motion.md` — title must contain "YouTube Shorts motion direction".

## 6. Inputs and outputs

Input: beats, and whether any shot has `startImage` or `audio`.

Output: `platforms/youtube-shorts/motion-plan.v1.json` and `motion-plan.previous.json`. Apply writes `shot.motionId` and `shot.motionPrompt`.

## 7. Permitted dependencies

Project store, this department's instruction and contract. Do not import the other departments, the compiler, or ComfyUI. `final: true` is refused in `motionProblems` until both a still and a voice exist.

## 8. Persistence and revisions

`plan.ts` writes the proposal and, on apply, the shot fields above. An approved shot with `selectedTakeId` is left as it is. This department does not approve a motion file.

## 9. Model and expenditure

`writeMotionPlan` uses Luna job `shortsMotion` through `chatFor`. It does not call `assertUnderCeiling` before the request. The provider budget guard still applies. Tests pass a fake chat.

## 10. Tests

`../departments.test.ts` checks the instruction and the final-move refusal. `../integration.test.ts` writes a preliminary plan.

## 11. Status

Implemented with a fake chat: a preliminary motion proposal and apply that skips an approved selected take.

Incomplete: professional motion judgment beyond the instruction file. No recipe accepts a motion video, pose sequence, or depth sequence. The screen warns with `motionUnsupported` from the Production Manager preview.

Deferred: Blender, Mixamo, and owner-recorded motion imports. Those belong to `src/lib/library/motion.ts` and need the owner's authorization.

## 12. For the next agent

Do not start this department until the Head of Story assignment is done. Stay inside this folder and `instructions/motion.md`. Do not load this README into the model.
