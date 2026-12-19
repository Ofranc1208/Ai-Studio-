# Production Manager

This department prepares resources and stills for an accepted visual proposal, then hands approved motion stills to Motion Director. `shortsBrief`, `shortsStory`, `shortsVisual`, and `shortsProduction` use `gpt-6.3-astra`. `shortsMotion` stays on `gpt-6-luna`. Prepare lists occurrences without a model call until the owner confirms the reserve. The confirmed call is `shortsProduction`, 8,000 tokens, medium effort, and it stops above $0.50. The reserve prices the same occurrence and candidate string the model receives. The permanent instruction is `PREP_INSTRUCTIONS` in `prep-instructions.ts`. It is not loaded from `DIRECTOR_PROMPT`.

Phase 1 remains the handoff pin, Continue inside Creative Studio, and the Draft guard. Phases 2–5 add requirements, library selection, compiler inspection, one still per picture, and the motion handoff. They do not create a second timeline, compiler, or generation engine.

## Implemented in Phase 1

- One owner action, **Approve & apply visual direction**. It approves the creative direction and copies each picture's note onto the shots that picture names. Shot approval and image approval stay `pending_review`. Resources, stills, clips, and the finished film are not approved.
- The proposal body stays in `platforms/youtube-shorts/visual-plan.v1.json`. That file's status stays `pending_review`. The acceptance pin is `visual.revision` on `project.visualDirection.approval`, written in the same `writeProject` / `writeJsonAtomic` save as the shot notes.
- Continue, from Content or Review, opens Production Manager inside Creative Studio when that handoff is current. Productions stays an advanced link.
- `startDraft` and `writeStory` refuse an approved YouTube Short, including one whose stored script status is still `approved` after the pins no longer match, before a model call or a draft write.
- A YouTube Short whose shots are still the outline's `still-motion` technique shows Production as Not started. A project that is not a Short, and whose techniques need no clip, shows Not required.

## Phases 2–5

Opening the department only reads. Find matches, Use this match, Generate this picture, and Hand approved motion stills to Motion are separate owner actions. A stale or unapproved proposal makes those actions throw `Accept the current visual direction before preparing resources. Nothing was saved.`

Requirements come from `requirementsFrom`. Occurrences are one per picture field. A card, title, or caption is lettering only. A physical object with quoted text is an object and a lettering occurrence. `peopleIn` can make two person occurrences from one sentence. Prepare writes `platforms/youtube-shorts/production-prep.v1.json`. That file is the selection authority. `applyPrepToShots` copies a selection through `bindResource` and skips a still that is effectively approved. A shot lock that disagrees with the record makes Generate refuse. A null chat stores occurrences and does not select. A model response with an unknown id, a kind mismatch, a duplicate index, or a `same` link that breaks the rule is discarded. A `same` link selects only when one eligible approved candidate contains every required trait, including laboratory when the text says laboratory. Two hits stay ambiguous. An owner override is kept when the same text returns. `offerRequirement` still calls the existing suggesters with `chat: null`. Pending, held, and rejected assets cannot be accepted. `reviewLocationPlate`, `reviewOutfit`, and `reviewProp` write the approval `acceptResource` already reads. `createReference` calls the existing builder and leaves the asset pending. It does not generate the picture. Lettering is not a library reference.

`inspectPictures` and a picture Generate both plan from `shotWithStillRecipe`, then `planKeyframe`. That helper is applied in memory on the picture path. An outline shot with no recipe is planned as `z-image-turbo-portrait`. When the image prompt is empty, the plan uses the shot note. The recipe and that image prompt are written only inside the successful still commit, on the primary shot. Z-Image Turbo has no image slots. A required reference that is not in a slot blocks Generate and names the recipe. A close person shot keeps the place in the prompt. Two people throw `This workflow keeps one person. Both roles stay prepared. Nothing was generated.` before a job. A standalone card uses the text card. Flat lettering needs an owner-confirmed output-frame box, generates with the quoted words removed from the prompt, then draws them with ffmpeg. Perspective lettering throws `No supported studio workflow places that text. Nothing was generated.` Ideogram stays unwired.

`generatePicture` accepts only the exact shot list of one picture. It runs one keyframe for the first shot, or one text card when the picture is a standalone card. The ComfyUI scene file is copied to `stills/<shot>-<hash>.png`. Every shot in the picture then receives that same project file in one locked save. `commitStill` and `applyPrepToShots` re-read inside `project.json.lock`. Other project writes take that lock only around the write. A save that fails after a scene exists leaves `startImage` null, writes `recoverable-still.json`, and names the scene. `adoptRecoveredStill` attaches those bytes when the picture and the preparation still match. It does not approve and does not replace an approved file. `create-reference` is the action for a missing library asset. The owner Generate button sends `createMissing: false`. A reference that is waiting for approval is `pending-review` and is not created again. An invalid preparation reply leaves the previous file and the shot locks unchanged. Inspect writes a dry-run graph and opens ComfyUI through the existing opener. That opener does not call `/prompt`.

A real keyframe, an image review, a replacement, a candidate choice, or a start-image attach on a shot that belongs to the current accepted picture throws before it writes. The storyboard queue skips that shot. A dry run stays open, so inspection can still show the plan. Clip generation is not blocked. `decide()` is unchanged.

Production Manager is one tab strip inside Creative Studio. Storyboard is one horizontal filmstrip of 9:16 cards. The selected card stays marked. Its article is the next sibling and shows the image, status, intent, framing, resources, preparation roles, the next action, and, on demand, the prompt and workflow. Previous, Next, ArrowLeft, ArrowRight, Home, and End move the selection and do not POST. Prepare storyboard does not confirm a model call. The reserve button is the paid confirmation. Create the missing reference, Generate, Regenerate, Approve, and Inspect in ComfyUI are separate. The render size is unchanged.

`handToMotion` sets `broll-i2v` only on a motion picture whose still note is `visual:<revision>`, whose image hash is present, and whose `imageApproval` is effectively approved for `shot.image`. Shot ids, order, and durations stay. A still picture stays `still-motion`. Motion Director is not marked complete. `shortsMotion` is not called.

## Files

| File | Responsibility | Entry | Writes |
|---|---|---|---|
| `requirements.ts` | Derive requirements, groups, and picture status. | `requirementsFrom`, `groupRequirements`, `pictureStatus`, `visibleRequirements`, `feasibilityLimits` | None. `requirementKey` and `resourceGroup` stay private. |
| `picture-action.ts` | One action for the screen and the card, and the generation-gate sentence. | `pictureDecision`, `offerBlock` | None. |
| `resources.ts` | Library search and owner acceptance. | `offerRequirement`, `acceptResource` | Cast, locations, continuity, and the revision stamp. |
| `assign.ts` | Stamp or clear one accepted resource. | `bindResource`, `clearResource` | `refs`, `lock`, pending approvals. |
| `prep.ts` | Coordinates preparation. Callers import this file. | `prepareProduction`, `applyPrepToShots`, `overrideRole`, `confirmLabel` | `production-prep.v1.json` and shot locks. |
| `prep-instructions.ts` | The permanent Astra paragraph. | `PREP_INSTRUCTIONS` | None. |
| `picture-fit.ts` | People, lettering mode, required images, and the output-frame box. | `peopleIn`, `letteringMode`, `requiredImages`, `labelDrawArgs` | None. |
| `create-reference.ts` | One pending library reference. | `createReference` | The builder's asset and the role standing. |
| `inspect-graph.ts` | The prepared graph for one picture. | `savePictureGraph` | `graphs/<shot>.json`. |
| `guard.ts` | Covered shots of the current accepted picture. | `coveredShotIds`, `refuseCoveredCut` | None. |
| `preview.ts` | Motion warnings and picture inspection. | `productionPreview`, `inspectPictures`, `shotWithStillRecipe` | None. |
| `prep-files/response.ts` | Validates one reply and builds roles. | Used by `prep.ts`. | None. | 
| `prep-files/record.ts` | Reads and edits the preparation file. | Used by `prep.ts`. | `production-prep.v1.json`. |
| `stills.ts` | Coordinates one still or text card, then one shared review. Callers import this file. | `generatePicture`, `adoptRecoveredStill`, `reviewPicture` | One project file and one locked project write, or one shared approval. |
| `stills-files/render.ts` | Produces the image file or the text card. | Used by `stills.ts`. | The picture file. |
| `stills-files/commit.ts` | Saves the shared file and recovers a failed save. | Used by `stills.ts`. | `project.json` or `recoverable-still.json`. |
| `handoff.ts` | Motion technique for an approved current still. | `handToMotion`, `motionBlock` | `technique` and `motionPrompt` on those shots. |

Callers are `screen.ts` for the read and `src/app/api/projects/[id]/youtube-shorts/story/route.ts` for the owner actions. Tests are `requirements.test.ts`, `phases.test.ts`, `prep.test.ts`, and `writers.test.ts`. A failed check writes nothing. A replaced visual revision no longer matches `lock.visualRevision` or the still note.

## What stays, and why

| Piece | Why it stays |
|---|---|
| `/projects` and the seven production steps | Cast, the location bible, the clip queue, render, and the Generation Inspector still have callers. The per-shot still controls are hidden and refused when the shot belongs to an accepted Shorts picture. |
| Clip queue and `startClips` | Motion Director has not taken over clip generation. |
| `inspect.ts` | It reads the saved shot. A shot with no recipe still says so. Opening Production Manager does not write that recipe. |
| `decide()` | Approval records are unchanged. |
| `bindResource` and `clearResource` | `acceptResource` and the Clear control write through them. |
| `startProject` and `suggestYoutubeHeadline` | `POST /api/projects/confirm-topic` still creates a project. The headline function remains for a later title step. Their unused HTTP routes were removed. |
| Advanced story tools | Director paste, Plan in steps, and the JSON editor stay on the Advanced page. The Story step keeps the screenplay, script approval, and claims. |
| Motion and Final panels | They show notes already on the project. They do not generate or assemble. |
| In-memory project queue | It serializes picture writes in one Node process. `project.json.lock` is the cross-process write lock. It is not held during a model call or a GPU job. |

Removed: `assignShot`, `assignShots`, `offerResources`, `POST /api/projects/start`, `POST /api/projects/headline`, and `GET /api/projects`. The project library reads `listProjects()` directly. `suggestYoutubeHeadline` and `IntelligencePanel` stay.

The production panel is `preparation-panel.tsx`, inside the existing Production Manager accordion. It is resource tabs, a Storyboard filmstrip, and Readiness. Find matches stays inside an expanded resource group. Generate is one button. The saved-shot inspector is a secondary link on the card. `assign-picture` and the per-shot production controls are removed. Opening the department reads the story. A dropped connection or a server error is tried once more, and a later success clears the error. The last story stays visible only for the project that produced it. A picture-planning failure stays on that picture. ComfyUI being offline does not make the story unreadable. A lettered jar stays in Props and in Graphics. A repeated copy of the same requirement produces one note, keyed by that requirement id.

## State ownership

| State | Owner | What it is |
|---|---|---|
| Department open or collapsed | `createShortsSession` in `youtube-shorts-workspace-files/session.ts` | The only workflow session. `department` and `expanded`. All five departments may be collapsed. |
| Continue while the spoken story is still loading | `followProduction` inside that same session | A flag. It is not copied into `start-project.tsx`. |
| Footer Continue | `continueSignal` and `shortsHandoff` in `start-project.tsx` | A number and a boolean. They ask the existing session to open Production Manager. They are not a second session. |
| Proposal body | `visual-plan.v1.json` | Revision, pictures, and `status: pending_review`. Apply does not write this file. |
| Creative acceptance | `project.visualDirection.approval` | An approval record. Approve stores pins `{ "visual.revision": <record revision> }`. Reject stores the decision and no pins, because `decide` omits pins on reject. |
| Shot notes | `project.shots[].notes` | Written only on approve, in the same save as the pin. |
| Shot and image approval | `project.shots[].approval` and `imageApproval` | Set back to `pendingApproval()` for every shot a picture names, except an approved selected take, which blocks the save. |
| Draft protection | `project.script.approval.status` | The stored status. `legacyDraftRefusal` does not call `effectiveApproval`. A stale approval stays stored as `approved` and is still refused. |
| Production step on the seven-stage board | `stepsFrom` in `projects/progress.ts` | Derived on read. It is not saved. |

`handedOff` on the story screen is also derived. It is true only when the proposal is fresh and `visualDirectionCurrent` is true: the pin matches the current revision, `visualProblems` is empty, and every named shot's notes equal `pictureNote`.

## Six execution paths

### 1. Approve & apply

1. The open Visual Director panel shows **Approve & apply visual direction** while `reviewingVisualProposal` is true (`fresh` and not `handedOff`). Regenerate stays beside it.
2. `production-board.tsx` posts `{ action: "apply-plan", kind: "visual", decision: "approve", by: "Owner", proposal }` to `POST /api/projects/[id]/youtube-shorts/story`.
3. `story/route.ts` checks `spokenStoryReady`, parses the body, and calls `applyVisualPlan`.
4. `applyVisualPlan` reads the project, the visual record, and the brief. It refuses a stale proposal, a proposal that is not the saved JSON, or a proposal that fails `visualProblems`. Nothing is written.
5. `beforeWrite`, used by the race test, runs here. The function then re-reads the project, the record, and the brief. If the revision or the proposal JSON changed, it throws `The visual proposal changed during review. Nothing was saved.` and does not call `writeProject`.
6. Approve calls `decide` with pin `visual.revision`, copies `pictureNote` onto the named shots, and sets those shots' `approval` and `imageApproval` to pending. Reject calls `decide` and leaves the shots as they were.
7. One `writeProject` saves the shots, `visualDirection.approval`, and a `visual_direction` history row.
8. The route returns `readShortsScreen`. The panel calls `session.refresh()`, which re-reads the story. The department row becomes Complete only when `handedOff` is true.

### 2. Continue

1. The workspace reports `onVisualHandoff(handedOff)` from the spoken view.
2. On Content or Review, when the platform is YouTube Shorts and that report is true, the footer **Continue** calls `openProductionManager`. That sets the platform, shows Content, and increments `continueSignal`.
3. The workspace effect calls `session.requestProduction()`. If the spoken view is already handed off, the session opens the production department. If the spoken view has not loaded, it sets `followProduction`. If the spoken view is loaded and not handed off, it clears that flag and stays where it is.
4. A Continue button inside the open Visual Director row calls `session.openDepartment("production")` when `handedOff` is true.
5. Review without a current handoff continues to Content, with **Advanced: Productions** beside it. Content without a current handoff still continues to Review. A project that is not a Short still uses **Continue to Productions** on Review.

Continue does not assign resources, approve anything, or start generation.

### 3. Expand and collapse

`selectDepartment` toggles the clicked department and closes the other. `openDepartment` forces one department open. No POST is sent. The session tests cover this.

### 4. Reopen

`open(projectId)` clears `followProduction`, sets the department to story, and reads the workspace and the spoken story. `revealSpoken(spoken, true)` then opens Production Manager when the saved handoff is current and the spoken story is not waiting for approval. A later `refresh` uses `revealSpoken(spoken, false)`, so a reload does not jump to Production Manager unless a Continue is still waiting.

### 5. Draft refusal

`legacyDraftRefusal` returns a sentence when `script.source` is `youtube-shorts`, the script is not a mock, some narration is non-empty, and `script.approval.status` is `approved`. Otherwise it returns null.

`startDraft` reads the project and throws that sentence before `store.active`, before the job is stored, and before cast, locations, pacing, stills, or clips. `writeStory` throws the same sentence before `directorLlm` and before `generate`. A pending Short and a project from another path keep the previous draft checks.

Hiding the button is not the guard. A direct storyboard or clip POST is still an explicit advanced action. Draft can no longer reach those steps for a protected Short.

### 6. Production status

`stepsFrom` in `progress.ts`:

- No shots: `todo`.
- A stale clip: `blocked`.
- No required clip (`needsMotion` is false for every shot, and no voice is pending): a YouTube Short is `todo` with summary `Motion requirements are not prepared.` Any other project is `not-required` with summary `No clip is required.`
- Required clips, none made: `todo`.
- A required clip or voice is missing: `progress`.
- Every required clip is approved and current: `done`, which the step label still renders as Approved.
- Otherwise: `review`.

`needsMotion` is unchanged: `talking` and `broll-i2v`. `still-motion` does not count as a required clip. Phase 1 does not read the visual proposal to decide that motion is unnecessary, and it does not change shot technique. A YouTube Short with an empty cast is `not-required`, with the summary `People are chosen when a picture names one.` `Pick at least one actor` remains for a project that is not a Short.

`STEP_STATE_LABEL`, `STEP_DOT`, `STEP_RING`, and the legend include `not-required`.

## Sequence

```mermaid
sequenceDiagram
  participant Workspace
  participant Session
  participant Route as story route
  participant Plan as applyVisualPlan
  participant Project as project.json
  participant Visual as visual-plan.v1.json
  Workspace->>Session: open(projectId)
  Session->>Route: GET /youtube-shorts/story
  Route->>Project: readProject
  Route->>Visual: readVisualRecord
  Route-->>Session: screen, including handedOff
  Workspace->>Route: POST apply-plan decision approve
  Route->>Plan: applyVisualPlan
  Plan->>Visual: read the saved revision
  Plan->>Visual: re-read before write
  Plan->>Project: writeProject notes and visual.revision
  Route-->>Workspace: readShortsScreen
  Workspace->>Session: refresh
  Session->>Route: GET /youtube-shorts/story
```

A replacement that lands between the two visual reads stops the diagram at the re-read. `writeProject` is not called.

## Files changed for Phase 1

### `src/lib/platforms/youtube-shorts/visual-director/plan.ts`

Responsibility: save a visual proposal, and approve-and-apply or reject the saved one. Entry points: `writeVisualPlan`, `applyVisualPlan`, `visualDirectionCurrent`, `readVisualRecord`. Inputs: project id, proposal JSON, `{ decision, by }`, optional `beforeWrite`. Outputs: the proposal, or one updated project. Callers: `story/route.ts`, `screen.ts`, coverage and integration tests. State owner: the visual file for the body; `project.visualDirection` for acceptance. Reads and writes: reads the brief, the visual file, and the project; approve/reject writes only the project. Approval: pin `visual.revision` on approve. The visual file status is unchanged. Failure: stale brief, title, story, or timeline; coverage problems; a proposal that is not the saved JSON; a revision that changes before the save. All throw before `writeProject`. Tests: `coverage.test.ts`, `integration.test.ts`.

### `src/lib/platforms/youtube-shorts/screen.ts`

Responsibility: the read model for the story screen. Entry: `readShortsScreen`. Inputs: project id. Outputs: the story view plus `visualProposal.applied` and `visualProposal.handedOff`. Callers: the story route GET and the POST responses. State owner: none. It derives both flags. Reads the project, brief, visual file, and production preview. Writes nothing. `handedOff` is false when the proposal is stale or `visualDirectionCurrent` is false. Tests: coverage and the screen assertions in `integration.test.ts`.

### `src/app/api/projects/[id]/youtube-shorts/story/route.ts`

Responsibility: thin POST/GET for story actions. Entry: `GET`, `POST`. The apply body accepts `decision` (`approve` or `reject`, default `approve`) and `by` (default `Owner`). Callers: the workspace client and `production-board.tsx`. It does not own state. It calls `applyVisualPlan` and returns `readShortsScreen`. A failed apply returns `errorResponse` and writes nothing.

### `src/lib/projects/schema.ts`

Responsibility: `studio.project.v1`. The new field is `visualDirection.approval`, defaulting to `pendingApproval()`. Old project files parse without a rewrite. This field does not approve resources or media. Tests that round-trip a project cover the default.

### `src/lib/projects/legacy-draft.ts`

Responsibility: the shared refusal. Entry: `legacyDraftRefusal`. Input: `script`. Output: a sentence or null. Callers: `startDraft` and `writeStory`. No state, no reads, no writes. It checks the stored status, so a stale approval is refused. Tests: `draft-guard.test.ts`.

### `src/lib/projects/draft.ts`

Responsibility: Draft my video. Entry: `startDraft`. The refusal is the first check, before `store.active` and before the job exists. A refusal throws `StudioError` and leaves the project unchanged. Other projects keep the existing steps. Tests: `draft.test.ts`, `draft-guard.test.ts`.

### `src/lib/projects/write-story.ts`

Responsibility: the legacy Director writer. Entry: `writeStory`. The same refusal runs after `readProject` and before `generate`. Callers: Draft, when the guard allows it, and the project story route. Tests: `draft-guard.test.ts`.

### `src/lib/projects/progress.ts` and `src/lib/projects/steps.ts`

Responsibility: derived seven-stage status. Entry: `stepsFrom`. `StepState` includes `not-required`, labeled Not required. Reads the project and the shot status list. Writes nothing. Does not read the visual proposal. Tests: `progress.test.ts`.

### `src/components/step-status.tsx`

Responsibility: the step dot, ring, and legend. `not-required` uses zinc, the same family as Not started, so it is not drawn as Approved. No state and no I/O.

### `src/components/creative-studio/platforms/shared/types.ts`

Responsibility: props shared by platform workspaces. Adds optional `continueSignal` and `onVisualHandoff`. Other platforms may ignore them.

### `src/components/creative-studio/platforms/youtube-shorts/components/youtube-shorts-workspace.tsx`

Responsibility: sequence the department screen. It owns no session of its own. It creates one `createShortsSession`, reports `handedOff`, calls `requestProduction` when `continueSignal` changes, and renders Continue inside the visual row when the handoff is current. After a production-board save it calls `session.refresh()`. It does not fetch by itself. Tests: `session.test.ts` reads this file and checks the open effect.

### `src/components/creative-studio/platforms/youtube-shorts/components/youtube-shorts-workspace-files/session.ts`

Responsibility: the only Shorts workflow session. Entries used by Phase 1: `open`, `refresh`, `selectDepartment`, `openDepartment`, `requestProduction`, `revealSpoken`. `selectProductionTab` only patches `productionTab`. `open` resets that tab to Storyboard. Reads through `readWorkspace` and `readSpoken`. Writes nothing to the project. A current handoff restores Production Manager on open. A Continue that arrives before the spoken view loads is remembered only until that view arrives. Tests: `session.test.ts`.

### `src/components/creative-studio/platforms/youtube-shorts/components/youtube-shorts-workspace-files/status.ts`

Responsibility: department-row labels. `reviewingVisualProposal` is true when the proposal is fresh and not handed off. Visual Complete requires `handedOff`. Notes that match without a pin stay on Review. Production is Not started only after the handoff, with detail `Preparation has not started.` Before that it is Later, `Waiting for accepted visual direction.` Tests: `status.test.ts`.

### `src/components/creative-studio/platforms/youtube-shorts/components/youtube-shorts-workspace-files/types.ts`

Responsibility: the spoken view carried by the session. `visualProposal` includes `applied` and `handedOff`.

### `src/components/creative-studio/platforms/youtube-shorts/components/production-board.tsx`

Responsibility: the open department panel. The visual panel posts Approve & apply and Regenerate. The production panel is the tab strip in `preparation-panel.tsx`. Manual assignment stays inside a resource tab. The inspector and render links remain on the production pages. It does not start a GPU job. After a successful post it notifies the workspace.

### `src/components/creative-studio/content-stage.tsx`

Responsibility: pass `continueSignal` and `onVisualHandoff` through to the mounted workspace. The Content panel stays mounted while Review is visible, so the session survives the stage change.

### `src/components/start-project.tsx`

Responsibility: the Creative Studio shell. `openProductionManager` shows Content and bumps `continueSignal`. The footer uses the workspace report. It does not navigate to `/projects/{id}/cast`.

### `src/components/creative-studio/review-stage.tsx`

Responsibility: Review copy. Continue stays in Creative Studio. Productions is the advanced path.

### `src/lib/projects/draft-guard.test.ts`

Responsibility: the stale-approval regression. An approved Short whose `script.lines` pin does not match is `invalidated` under `effectiveApproval` and is still refused by `startDraft` and `writeStory`. The injected writer is not called, narration is unchanged, and no `draft_run` history row is written. A pending Short is not refused. A non-Short with a stale approval is not refused.

### `src/lib/platforms/youtube-shorts/visual-director/coverage.test.ts`

Responsibility: the handoff regression, in `pins one revision and keeps a replacement that arrives during approval off the project`. Reject leaves notes unchanged and is not current. Approve pins the current revision, leaves shot and image approval pending, and is current on a second `readProject`. Deleting the pin makes a notes match not current. A later `writeVisualPlan` does not move the pin. `beforeWrite` replacing the proposal throws, and the project keeps the previous pin and notes.

## Dependencies

Phase 1 uses `decide`, `effectiveApproval`, and `pendingApproval` from `src/lib/quality/approval.ts`. It does not change that module. `decide` stores pins on approve and omits them on reject.

The visual file is still written only by `writeVisualPlan`, which copies the previous bytes to `visual-plan.rev.<stamp>.json` and `visual-plan.previous.json`. Apply does not add a second revision field.

`importDirector` already keeps a Short's narration, beats, shots, and edit when `script.source` is `youtube-shorts`. The new guard stops `writeStory` before that model call.

## For the next agent

Generate a still only through `generatePicture`. A paid Prepare is `shortsProduction` and only after `confirmModel`. Do not treat `still-motion` on a Short as proof that no clip is required. Do not check `effectiveApproval` inside `legacyDraftRefusal`; the stored `approved` status is the lock. Do not load this README into a model.
