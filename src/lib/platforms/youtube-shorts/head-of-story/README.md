# Head of Story

Turns an approved Master Brief into a YouTube Shorts Content Brief, then into spoken lines and narrative beats.

This README is for developers and coding agents. Luna receives only `instructions/content-brief.md` or `instructions/story.md`.

## 1. Purpose

Own the words. The brief says what the Short is. The spoken story is the narration. Beats group those lines.

## 2. Responsibilities

Master Brief handoff. Content Brief generation, edit, and review. Spoken story. Narrative beats. Storytelling instructions. Brief and spoken-story contracts. Claim checks. Story approval and revisions. The render-gate checks in `shortsStoryChecks`.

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
| `instructions.ts` | Chooses `content-brief.md` or `story.md` |
| `spoken.ts` | Spoken-story JSON schema and claim-id checks |
| `speak.ts` | One Luna call that writes lines and beats |
| `story.ts` | Saves, reviews, and reads the spoken story on `project.json`. No model call |

`story.ts` is the saved record. `spoken.ts` is the model contract. `speak.ts` is the model call. They stay separate.

## 5. Instructions

`instructions/content-brief.md` — title must contain "YouTube Shorts content brief".

`instructions/story.md` — title must contain "YouTube Shorts spoken story".

## 6. Inputs and outputs

Input: an approved Master Brief and the owner's claim decisions.

Output: `content-brief.v1.json`, then `project.script.lines` and `project.beats`. `readShortsStory` returns that narrative view. It does not include compiler text.

## 7. Permitted dependencies

Master Brief handoff, project store, script review, approval, `../read-knowledge`, `../timing`, and `src/lib/cost/reserve.ts`. `StudioError` from `@/lib/comfy/errors` is the shared error class.

A test in `independence.test.ts` walks this folder and fails if a file reaches another department, the compiler, casting, wardrobe, locations, or ComfyUI generation.

## 8. Persistence and revisions

Brief writes go through `store.ts`. Spoken lines and beats go through `story.ts` and `speak.ts`. When a line changes, shots that used it are marked pending and their takes stay. A mock (`script.mock`) cannot be approved. This department does not delete media.

## 9. Model and expenditure

`shortsBrief` and `shortsStory` use Luna only. `brief.ts` and `speak.ts` call `assertUnderCeiling` at $0.10 before a live call. Tests pass a fake `chat` and do not spend money. Opening the tab does not call the model.

## 10. Tests

```
npx vitest run src/lib/platforms/youtube-shorts/head-of-story/independence.test.ts
```

The cross-department fixture is `../integration.test.ts`. It may import other departments. This folder's own test must not.

## 11. Status

Implemented with a fake chat: brief generate, edit, approve, stale, blocked, mock story, spoken story, claim refusal, and the render checks.

Mocked: the spoken story in tests is a fixed JSON reply, not a judged Luna story.

Incomplete: the professional storytelling method beyond the two instruction files. That is the next assignment.

Deferred: writing Godnose's spoken story.

## 12. For the next agent

Start here. Change instructions in `instructions/` and the code that loads or checks them. Do not import the Visual Director to build shots; the story route calls `rebuildOutline` after `writeMockStory`. Do not load this README into the model.
