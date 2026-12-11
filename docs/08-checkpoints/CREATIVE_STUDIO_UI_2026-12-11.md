# Creative Studio UI refinement (2026-12-11)

**Scope:** Presentation and interaction on `/` only. No changes to Inspire/Explore/Evaluate prompts, APIs, scoring, or project schema.

## Modified files

| File | Change |
|------|--------|
| `src/app/page.tsx` | Wider home container (`max-w-[min(72rem,calc(100vw-3rem))]`) |
| `src/components/start-project.tsx` | `titleViewIndex`, `storyOrigin` / `titlesVisible` props |
| `src/components/start-project-files/story-field.tsx` | Collapsible story panel; direction unchanged |
| `src/components/start-project-files/topic-results.tsx` | Orchestrates tabs, summary, confirm strip |
| `src/components/start-project-files/title-tabs.tsx` | **New** horizontal tabs |
| `src/components/start-project-files/title-panel.tsx` | **New** full title + explicit Select |
| `src/components/start-project-files/eval-summary.tsx` | **New** compact Sol panel |
| `src/components/start-project-files/eval-detail.tsx` | **New** per-tab criteria breakdown |
| `src/components/start-project-files/score-bar.tsx` | **New** 0–5 meter bars |
| `src/components/start-project-files/score-bar.test.ts` | **New** |
| `docs/DEVELOPER_GUIDE.md` | UI map note |

## Removed / obsolete UI

- Vertical list of three full-title buttons in `topic-results.tsx`
- `openCriteria` block that dumped all three titles’ scores at once

## Mobbin references (patterns only)

- Circle — horizontal tabs for title 01/02/03
- 15Five — compact headline score summary
- Mailchimp Content Optimizer — category score bars
- Grain — accordion disclosure for detailed evaluation

## Verification

| Check | Result |
|-------|--------|
| `npm test` | 629 passed, 1 skipped |
| `npm run typecheck` | Clean |
| `npm run lint` | 0 errors (2 pre-existing warnings) |
| APIs / `src/lib/projects/start/**/brief.ts` | Not modified |
| Project routes layout | Unchanged (`shell.tsx` unchanged) |

**Screenshots:** Capture manually at `http://127.0.0.1:5000/` (1280px and 768px) into `docs/08-checkpoints/evidence/creative-studio-ui-after-2026-12-11/` after a mocked or saved session (no paid calls required).

## Behaviour preserved

- `choose()` / `confirmTopic()` / `runEval()` / `runExplore()` unchanged
- Sol `recommendedId` does not set `pick`; owner uses **Select title** then **Confirm story and title**
- `credibilityNote` and per-criterion notes still shown in expanded eval (research phase unchanged)

## Stage 4 foundation (2026-12-11, later the same day)

The Creative Studio became four stages (Story → Master Brief → Content → Review) with nine isolated platform modules. Permanent rules and the "built / not built" list: [03-studios/creative-studio.md](../03-studios/creative-studio.md).

- Removed as replaced: `StageTrail` and the "← Back to story" footer in `brief-workspace.tsx` (stage tabs replace them); the "Open Master Content Brief →" button and `onOpenBrief` prop in `topic-results.tsx` (footer **Continue →** replaces it); the `view` / `showView` story-or-brief switch in `start-project.tsx` (now `stage` / `showStage`).
- Verification (mocked APIs, Chrome via playwright-core, harness outside the repo in `%LOCALAPPDATA%\Temp\studio-ui-verify\after4.cjs`): 63/63 checks pass at 1440, 768, 390 px; 0 API calls on stage or platform switches; 0 console errors. `npm test` 658 passed / 1 skipped; typecheck clean; lint 0 errors (2 pre-existing warnings).
- Known, pre-existing: the app-wide top navigation (`shell.tsx`) overflows horizontally at 390 px on every page; `main` is capped at 1400 px by the shell.
