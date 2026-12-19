# Head of Story

Turns an approved Master Brief into a YouTube Shorts Content Brief, then into spoken lines and narrative beats.

This README is for developers and coding agents. The Content Brief call receives `instructions/methodology.md` and `instructions/content-brief.md`. The spoken-story call receives only `instructions/story.md`.

## 1. Purpose

Own the words. The brief says what the Short is. The spoken story is the narration. Beats group those lines.

## 2. Responsibilities

Creative strategy, public titles, the storytelling methodology, and the spoken narrative. Master Brief handoff. Content Brief generation, edit, and review. Spoken story. Narrative beats. Brief and spoken-story contracts. Claim checks. Story approval and revisions. The render-gate checks in `shortsStoryChecks`.

## 3. Non-responsibilities

Shot outline, pictures, casting, wardrobe, props, locations, motion, the compiler, ComfyUI, and Blender. Do not import those modules.

## 4. File map

| File | Purpose |
|---|---|
| `context.ts` | Reads the approved Master Brief into the handoff this department may use |
| `contract.ts` | Content Brief schema and claim problems |
| `store.ts` | Brief files, previous copy, revision copies, generation lock |
| `freshness.ts` | Marks the brief stale or blocked when the parent or a claim authorization changes |
| `brief.ts` | One Luna call, owner edit, owner review |
| `instructions.ts` | Loads `methodology.md` with `content-brief.md`, or `story.md` alone |
| `spoken.ts` | Spoken-story JSON schema and claim-id checks |
| `speak.ts` | One Luna call that writes lines and beats |
| `story.ts` | Saves, reviews, and reads the spoken story on `project.json`. `spokenStoryReady` is the server gate for later departments. No model call |
| `foundation.ts` | Read-only description of the current Master Brief handoff. It does not change a model prompt |

`story.ts` is the saved record. `spoken.ts` is the model contract. `speak.ts` is the model call. They stay separate.

## 5. Instructions

`instructions/methodology.md` — permanent storytelling method. Title must contain "Head of Story methodology". Loaded only with the Content Brief.

`instructions/content-brief.md` — the operation for this call: one brief, three different approaches to the same story and payoff, a recommended truthful title, and a claim plan of `{ id, use }`. It does not set the selected title. Title must contain "YouTube Shorts content brief".

`instructions/story.md` — title must contain "YouTube Shorts spoken story". Its length line already says at or under 50 seconds. Spoken-story intelligence is not in this assignment.

When spoken-story work starts, that call should read the Master Brief again, `methodology.md`, the approved Content Brief, the selected title, the facts snapshot on that brief, and `story.md`. `speak.ts` does not do that yet. It sends the approved creative object and the facts snapshot, with `story.md` as the only instruction.

## 6. Inputs and outputs

Input: an approved Master Brief and the owner's claim decisions.

Output: `content-brief.v1.json`. Approving that brief writes the selected title to `project.brief.youtubeHeadline` through `setProjectHeadline`. The confirmed story title stays on `project.brief.topic`. Approval does not write spoken lines. The spoken story, when it exists, is `project.script.lines` and `project.beats`. `readShortsStory` returns that narrative view. It does not include compiler text.

The Content Brief user JSON includes comparisons, open questions, engagement notes, and approved company facts when they exist. Source URLs and page excerpts stay out. The Foundation screen marks those sent fields available or missing. Source pages stay not-sent. The spoken call receives that handoff again, plus the approved Content Brief, the selected title, and the planned duration. The brief plans a complete Short at or under 50 seconds.

## 7. Permitted dependencies

Master Brief handoff, project store, script review, approval, `../read-knowledge`, `../timing`, and `src/lib/cost/reserve.ts`. `StudioError` from `@/lib/comfy/errors` is the shared error class.

A test in `independence.test.ts` walks this folder and fails if a file reaches another department, the compiler, casting, wardrobe, locations, or ComfyUI generation.

## 8. Persistence and revisions

Brief writes go through `store.ts`. Spoken lines and beats go through `story.ts` and `speak.ts`. When a line changes, shots that used it are marked pending and their takes stay. A mock (`script.mock`) cannot be approved. This department does not delete media.

## 9. Model and expenditure

`shortsBrief` and `shortsStory` use Astra at medium effort and standard processing, and each stops before a call that would pass $0.50. `shortsVisual` uses Astra. `shortsMotion` stays on Luna. Both live Head of Story calls use `openAiStructured`. The spoken schema is projected from `SpokenStorySchema`. Tests pass a fake `chat` and do not spend money. Opening the tab does not call the model.

## 10. Tests

```
npx vitest run src/lib/platforms/youtube-shorts/head-of-story/independence.test.ts src/lib/platforms/youtube-shorts/head-of-story/brief-intelligence.test.ts
```

`brief-intelligence.test.ts` checks four handoffs, the 50-second cap, a refused claim, and approval of a title. It uses a fake chat. The cross-department fixture is `../integration.test.ts`. It may import other departments. This folder's own independence test must not.

## Owner workspace

The Content screen is one expandable Head of Story workspace. Generate sits on the department row, and the titles, strategy, and spoken story open underneath it. A read that returns after the owner has typed keeps those edits. A successful save or generation replaces the draft with the saved result. Switching projects clears the previous draft, spoken lines, and error immediately. Foundation stays collapsed. A refused reply is recorded in `generation-failure.json` with the field that failed. It does not replace a saved brief. The spoken-story generation stays a separate call and is not offered until that intelligence is in place. The other four departments stay visible and do not run until `spokenStoryReady` allows them. That check lives on the story route.

A mock can still be written for an offline check. It cannot be approved and it cannot open a later department.

## 11. Status

Implemented with a fake chat: brief generate, edit, approve, stale, blocked, mock story, spoken story, claim refusal, and the render checks.

Mocked: the spoken story in tests is a fixed JSON reply, not a judged Luna story.

The Content Brief method is in `methodology.md`. The operation is `content-brief.md`. Luna returns ten fields. The saved brief stores `selectedHeadline` beside that object. Godnose's 21:55 UTC result is kept at `content-brief.v1.json` and copied to `content-brief.rev.2026-12-17T23-50-00-000Z.json`. It does not parse as the current brief, so the screen has no live brief and approval is refused. The Master Brief was not changed.

Deferred: writing Godnose's spoken story, and regenerating its Content Brief under this contract.

## 12. For the next agent

Start here. Change instructions in `instructions/` and the code that loads or checks them. The spoken story is written by `writeSpokenStory`. A line that still contains the mock mark cannot be approved. Do not load this README into the model.
