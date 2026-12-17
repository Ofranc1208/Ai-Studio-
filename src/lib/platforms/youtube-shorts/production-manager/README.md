# Production Manager

Attaches approved library resources and shows what the existing compiler would send.

This README is for developers and coding agents. This department has no Luna instruction file.

## 1. Purpose

Prepare a shot with people, places, and objects that already exist, and preview the production prompt without starting a job.

## 2. Responsibilities

Approved resource selection. Resource assignment. Held and unapproved refusal. Compiler preview and the motion-unsupported warning.

## 3. Non-responsibilities

Story text, visual ideas, motion ideas, new actors, new rooms, new props, and GPU jobs.

## 4. File map

| File | Purpose |
|---|---|
| `resources.ts` | `offerResources` lists matches. `acceptResource` attaches one approved, unheld choice |
| `assign.ts` | Points a shot at a cast member, set, and props already on the project |
| `preview.ts` | Compiled image and motion text, plus `motionUnsupported` when the recipe cannot follow the movement |

## 5. Instructions

None. Do not load `professional-package.md` or another department's markdown.

## 6. Inputs and outputs

Input: a project id and an owner pick, or the shots already on the story view.

Output: suggestion lists, or an updated `project.json`. `preview.ts` returns text only.

## 7. Permitted dependencies

Existing suggest, cast, location, wardrobe, and prop libraries. The production compiler and `library/motion.ts` for the preview only. Do not import Head of Story, Visual Director, or Motion Director.

## 8. Persistence and revisions

`acceptResource` and `assign.ts` write the project. A changed shot is marked pending. Files already generated are not deleted. `preview.ts` does not write.

## 9. Model and expenditure

`offerResources` calls the shared suggest functions. Without an injected chat it passes `null`, and `ask` returns the word-match list with no actors-model call. The story route does not pass a chat. A test may pass a fake chat. That is the only way this department reaches a model.

## 10. Tests

`../integration.test.ts` attaches an approved prop and refuses a held or unapproved one. The motion warning is asserted on `readShortsScreen`.

## 11. Status

Implemented: accept and refuse rules, shot assignment, compiler preview.

Mocked: suggestion lists in the live route are word matches, not Luna picks.

Incomplete: the Resources step in the UI does not yet call `offer`. The route action `offer` exists.

Deferred: generating a new actor, room, or prop. No GPU batch.

## 12. For the next agent

Do not start this department until the Head of Story assignment is done. Keep resource rules here. Generation stays in the existing ComfyUI job path. Do not load this README into a model.
