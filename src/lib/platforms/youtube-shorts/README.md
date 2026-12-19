# YouTube Shorts

One local platform. It turns an approved Master Brief into a Short: a content brief, a spoken story, a visual plan, resource picks, and a motion plan. The other eight platforms stay reserved.

This file is the map for developers and coding agents. It is not sent to Luna. Creative instructions live in each department's `instructions/` folder.

## Scope

YouTube Shorts is the only platform under development. Head of Story, the Visual Director, and Production Manager are in place. Production Manager prepares roles, references, and one still per picture, mapped in [production-manager/README.md](production-manager/README.md). `shortsProduction` is Astra and waits for the owner to confirm the reserve.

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
| Assembly and render | The existing project Render step and `production-board.tsx`. No separate department folder. |

## Entry, API, and UI

`index.ts` exports the Content Brief API used by `src/app/api/projects/[id]/youtube-shorts/route.ts` and `review/route.ts`.

`src/app/api/projects/[id]/youtube-shorts/story/route.ts` calls each department, then `screen.ts`. Later actions wait for `spokenStoryReady`. The Content screen is a temporary evaluation view.

UI stays in `src/components/creative-studio/platforms/youtube-shorts/components/`. `youtube-shorts-workspace.tsx` sequences the department screen. `youtube-shorts-workspace-files/` holds the session (the only workflow state), the client, the status rules, the brief text, and the Head of Story form. `production-board.tsx` draws the department panels. Production Manager is one tab strip: resource groups that have rows, then Storyboard, then Readiness. The selected tab is `productionTab` on the session. Changing it does not read or write the project.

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

Nothing is approved for the owner. A mock story cannot be approved. Changing a spoken line marks the shots that used it pending and keeps their takes. Approve & apply pins `visual.revision` on `project.visualDirection` in the same save as the shot notes. The proposal file stays pending review. Applying a visual or motion proposal skips a shot that already has an approved selected take. A Director paste does not replace a Shorts story. Render uses `shortsStoryChecks` in `src/lib/editor/render.ts`.

## Models and money

The Content Brief (`shortsBrief`), the spoken story (`shortsStory`), visual direction (`shortsVisual`), and Production Manager preparation (`shortsProduction`) use Astra at medium effort and stop before a call that would pass $0.50. Motion (`shortsMotion`) stays on Luna. Those Astra calls check `src/lib/cost/reserve.ts`. That spend counts toward the $1 video cap. Prepare does not call Astra until the owner confirms the shown reserve. The handoff map is [production-manager/README.md](production-manager/README.md).

`shortsVisual` uses Astra through the structured-output path, at medium effort, with the same $0.50 reserve ceiling as the spoken story. `shortsMotion` stays on Luna through `chatFor`. The provider $1 budget guard still applies.

Resource offers do not call the actors model unless a test passes a chat function. The story route does not pass one.

## Tests

```
npx vitest run src/lib/platforms/youtube-shorts
```

`head-of-story/independence.test.ts` must stay free of the other departments. No paid call and no GPU job in these tests.

## Status

Working with a fake chat: brief generate, edit, review, stale and blocked; mock story; spoken story; outline; visual and motion proposals; approved resource attach; held-resource refusal; motion warning on the screen.

The Content Brief loads `head-of-story/instructions/methodology.md` with `content-brief.md`. The spoken story loads that methodology with `story.md`. The Visual Director loads `visual-director/instructions/methodology.md` with `visual.md`. The live brief call sends one JSON schema projected from the Zod contract. The application stores the selected YouTube title. No audio-bed library. Blender is not installed. The nine recipes do not take a motion video.

## Sequence

Approved Master Brief → Content Brief → spoken story → beats → visual outline and proposal → resource picks → stills → motion proposal → selected takes → FFmpeg. This folder does not add a second renderer.

## Do not

- Add a second Shorts directory or a wrapper that re-exports the old `youtube-shorts-files/` path.
- Load a department README, `professional-package.md`, `WRITER_PACK`, or `DIRECTOR_PROMPT` into a Shorts Luna call.
- Import another department for a shared utility. Put the utility next to `timing.ts` or in the existing shared library. The visual context may read the saved Content Brief and the shared suggest functions.
- Create a Post-Production or Workflow department without a real existing responsibility.
- Approve content, spend money, or start a GPU job while changing this structure.
