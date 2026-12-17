# YouTube Shorts

One local platform. It turns an approved Master Brief into a Short: a content brief, a spoken story, a visual plan, resource picks, and a motion plan. The other eight platforms stay reserved.

This file is the map for developers and coding agents. It is not sent to Luna. Creative instructions live in each department's `instructions/` folder.

## Scope

YouTube Shorts is the only platform under development. The next assignment is the Head of Story. Do not start new visual, motion, or production intelligence from this folder until that work is asked for.

## Folder tree

```
youtube-shorts/
  index.ts                 Content Brief re-exports only
  README.md                this map
  professional-package.md  design note for every department; not loaded
  read-knowledge.ts        reads one instruction file
  timing.ts                spoken duration from a word count
  screen.ts                joins the story view and the production preview
  integration.test.ts      brief, story, resources, and motion fixture
  departments.test.ts      visual and motion instruction loading
  head-of-story/
  visual-director/
  production-manager/
  motion-director/
```

## Departments

| Change this | Open |
|---|---|
| Content Brief, spoken lines, beats, claims, story approval | [head-of-story/README.md](head-of-story/README.md) |
| Visual proposal, shot outline | [visual-director/README.md](visual-director/README.md) |
| Resource picks, assignment, compiler preview | [production-manager/README.md](production-manager/README.md) |
| Motion proposal | [motion-director/README.md](motion-director/README.md) |

## Entry, API, and UI

`index.ts` exports the Content Brief API used by `src/app/api/projects/[id]/youtube-shorts/route.ts` and `review/route.ts`.

`src/app/api/projects/[id]/youtube-shorts/story/route.ts` calls each department, then `screen.ts`, for the seven-step board.

UI stays in `src/components/creative-studio/platforms/youtube-shorts/components/`: `youtube-shorts-workspace.tsx` (brief) and `production-board.tsx` (Script through Timeline).

## Instructions

Each department loads only its own markdown through `read-knowledge.ts`. Files are read from this source tree in both `npm run dev` and `npm start`.

`professional-package.md` describes all four departments and is not a model prompt.

## Dependencies

Head of Story does not import the other three departments, the compiler, the motion library, casting, wardrobe, locations, or ComfyUI generation. `spokenSeconds` lives in `timing.ts` so the visual outline can use the same word count without importing the story module.

`screen.ts` and the story route are the only composers. Departments do not import `screen.ts`.

`StudioError` comes from `@/lib/comfy/errors`. That class is the shared application error. It does not start ComfyUI.

## Persistence

One `project.json` per production. Spoken lines are `script.lines`. Beats are `beats`. Shots and cuts stay on that same file.

The Content Brief is `platforms/youtube-shorts/content-brief.v1.json` in the project folder, with `content-brief.previous.json` and `content-brief.rev.<stamp>.json`. Visual and motion proposals are `visual-plan.v1.json` and `motion-plan.v1.json` in that same folder, each with a `.previous.json`.

## Approval and revisions

Nothing is approved for the owner. A mock story cannot be approved. Changing a spoken line marks the shots that used it pending and keeps their takes. Applying a visual or motion proposal skips a shot that already has an approved selected take. A Director paste does not replace a Shorts story. Render uses `shortsStoryChecks` in `src/lib/editor/render.ts`.

## Models and money

Content Brief and spoken story use Luna (`shortsBrief`, `shortsStory`). Each checks `src/lib/cost/reserve.ts` and stops before a call that would pass $0.10. That spend counts toward the $1 video cap.

Visual and motion jobs are `shortsVisual` and `shortsMotion`, also Luna, through `chatFor`. They do not call `assertUnderCeiling` before the request. The provider budget guard still applies.

Resource offers do not call the actors model unless a test passes a chat function. The story route does not pass one.

## Tests

```
npx vitest run src/lib/platforms/youtube-shorts
```

`head-of-story/independence.test.ts` must stay free of the other departments. No paid call and no GPU job in these tests.

## Status

Working with a fake chat: brief generate, edit, review, stale and blocked; mock story; spoken story; outline; visual and motion proposals; approved resource attach; held-resource refusal; motion warning on the screen.

Not done: Head of Story creative methodology beyond the current instruction files. Godnose has an approved Master Brief and no spoken story. No audio-bed library. Blender is not installed. The nine recipes do not take a motion video.

## Sequence

Approved Master Brief → Content Brief → spoken story → beats → visual outline and proposal → resource picks → stills → motion proposal → selected takes → FFmpeg. This folder does not add a second renderer.

## Do not

- Add a second Shorts directory or a wrapper that re-exports the old `youtube-shorts-files/` path.
- Load a department README, `professional-package.md`, `WRITER_PACK`, or `DIRECTOR_PROMPT` into a Shorts Luna call.
- Import another department for a shared utility. Put the utility next to `timing.ts` or in the existing shared library.
- Create a Post-Production or Workflow department without a real existing responsibility.
- Approve content, spend money, or start a GPU job while changing this structure.
