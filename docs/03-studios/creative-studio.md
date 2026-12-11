# Creative Studio — permanent workspace and platform module reference

Status: **live** (owner-approved direction, 2026-12-11). This is the one design reference for the Creative Studio layout and for building platform content. Update it in the same change whenever a platform or stage changes. Visual-polish history lives in [08-checkpoints/CREATIVE_STUDIO_UI_2026-12-11.md](../08-checkpoints/CREATIVE_STUDIO_UI_2026-12-11.md).

## 1. Layout: four horizontal stages at `/`

`Story → Master Brief → Content → Review`

- Page heading **Creative Studio** (company chip on the right), then four equal block tabs (`grid-cols-4`), then one full-width bordered workspace panel that shows **only the active stage**, then a footer row: `Creative Studio · <stage>` on the left, a pill **Continue →** on the right.
- No permanent sidebars. Supporting information sits in collapsibles (`start-project-files/collapsible.tsx`).
- Existing top navigation, dark theme, brass/gold tokens (`tailwind.config.ts`), and `.panel` / `.btn-*` / `.eyebrow` classes (`globals.css`) are reused; nothing new was added to the design tokens.
- Switching stages or platforms is presentation only: it never fetches, saves, regenerates, or calls a model. All stage panels stay mounted (hidden with `hidden`) so typed text, open collapsibles, title tabs, and evaluations survive moving back and forth.
- A stage whose inputs do not exist yet shows an honest notice (`StageGate`) and a button to the stage that supplies them. Continue is disabled with the reason beside it.

| Stage | Opens when (existing state only) | Shows |
|---|---|---|
| Story | always | Owner direction, manual entry, Create a story, upload, company menu, collapsible story, title tabs, Sol recommendation, expandable evaluation and factual concerns, explicit **Select title** + **Confirm story and title**. |
| Master Brief | a project exists for the confirmed title (`confirm-topic` returned an id) | Design 01 two-column workspace: left 39% creative foundation (title, original story, Sol's evaluation, company — read-only), right 61% content development (existing generate / read pages / approve / reject / claims review; **Continue to production →** after approval). |
| Content | the current brief's `status === "approved"` (the existing owner approval) | Horizontal, scrollable platform tabs; exactly one platform workspace rendered at a time. |
| Review | a project exists | Brief approval status (by / when), each platform's honest status, and the Productions handoff (`/projects/<id>`, after approval). |

Rules are in `src/components/creative-studio/stages.ts` (`stageStates`, tested in `stages.test.ts`). They read state; they do not create approvals.

## 2. The Master Content Brief is platform-neutral

The brief (`BriefView` in `src/components/research-brief.tsx`, produced by the existing research route and schema) is the authoritative creative and factual foundation: original story, selected title, central message, audience, discoveries, claims and limits, sources, restrictions, approval. It must never become a YouTube script, TikTok script, Reddit post, or any other platform document.

Every platform receives the same **read-only** input, `PlatformContext` in `platforms/shared/types.ts`: `{ title, brandName, brief }` where `brief` is the **approved current** brief (never a pending draft). No platform may modify it, re-research it, or write back to it.

## 3. Platform feature folders

```
src/components/creative-studio/
  stages.ts, stages.test.ts      stage order, open/locked rules, tab keys
  stage-tabs.tsx                 four block tabs (ARIA tablist, arrow/Home/End keys)
  stage-gate.tsx                 honest "needs an earlier step" notice
  workspace-footer.tsx           context text + Continue pill
  content-stage.tsx              platform tabs + the one active platform workspace
  review-stage.tsx               brief status, platform statuses, Productions handoff
  platforms/
    platform-list.ts             shared nav config: order, labels, IMPLEMENTED set, FIRST_PLATFORM
    platform-tabs.tsx            horizontal scrollable platform tab row
    registry.tsx                 slug → platform component (Record type: a missing platform is a type error)
    platform-isolation.test.ts   fails on any cross-platform import
    shared/                      types.ts, reserved-workspace.tsx, brief-reference.tsx
    youtube-shorts/  youtube-long/  tiktok/  instagram/  facebook/  reddit/  x/  quora/  medium/
        <slug>-workspace.tsx     that platform's own workspace component
```

The Story and Master Brief stages still live in `start-project.tsx` (workflow state) and `start-project-files/` — they were not moved.

**Each platform folder owns, now or later:** its presentation; its professional writing knowledge and techniques; its prompts; its generation behaviour (calling the existing provider / cost-ledger infrastructure); its evaluation criteria; its output formatting; its tests (`<slug>/*.test.ts`). Server-side platform logic, when it exists, should mirror the same slug under `src/lib/` in its own folder with the same isolation rule — decide the exact path in the first platform assignment and record it here.

## 4. Shared vs prohibited

**May be shared** (in `platforms/shared/`, `src/components/ui.tsx`, `start-project-files/collapsible.tsx`, or `src/lib/**`): UI primitives, layout shells, common types, the Master Content Brief contract, provider/model infrastructure, the cost ledger, and factual safeguards (claims, limits, restrictions). Do not duplicate these per platform.

**Prohibited:**
- A platform folder importing another platform folder (e.g. YouTube Shorts using YouTube Long writing knowledge, Reddit inheriting Instagram techniques, Medium consuming Shorts screenplay instructions). Enforced by `platform-isolation.test.ts`.
- A platform folder importing `registry.tsx`, `content-stage.tsx`, or other stage code; `shared/` importing any platform.
- Platform-specific knowledge or prompts placed in `shared/`, `platform-list.ts`, or the stage files.
- Any platform mutating the Master Content Brief or another platform's output.
- Separate servers, agents, databases, or apps per platform are **not** required.

## 5. What exists now vs not yet

**Implemented (2026-12-11 foundation):** the four-stage workspace; Story and Master Brief stages wired to the existing, unchanged APIs and approvals; Content stage with nine independent platform modules, each a clean reserved workspace with the read-only brief reference; Review stage with real brief status and the Productions handoff; isolation and stage tests.

**Not implemented (no code, no fake UI):** any platform writing knowledge, prompts, generation, evaluation, drafts, or formatting; per-platform storage fields; per-platform approval contracts; per-platform review assets; publishing. Each platform shows "Not yet implemented" and "No approval" — nothing is simulated. `IMPLEMENTED` in `platform-list.ts` is empty.

**Needed later (owner decisions, backend work outside this UI foundation):** where platform outputs are stored on disk (project schema), the approval contract for a platform asset (hash-pinned like other approvals), and API routes for platform generation. Until those exist, Review can only show "No asset generated yet / No approval".

## 6. How to build the next platform (YouTube Shorts first)

1. Work only in `platforms/youtube-shorts/` (UI) and that platform's own server folder; take the approved `PlatformContext` as the only creative input.
2. Add knowledge, prompts, and evaluation in that folder; reuse shared provider, cost, and factual-safeguard code rather than copying it.
3. Propose the storage and approval contract to the owner before adding schema fields or routes.
4. Add the slug to `IMPLEMENTED` only when generation really works; update Review to read the real stored status.
5. Add `<slug>/*.test.ts`; keep `platform-isolation.test.ts` green; update section 5 above.

## 7. Creative Studio vs Productions

Creative Studio (`/`) develops and approves creative content: story, title, Master Content Brief, platform content. **Productions** (`/projects`, `/projects/<id>`) runs the existing physical media workflow: cast, screenplay, storyboard, clips, render. The Creative Studio never starts GPU work; it hands off through **Continue to production →** (Master Brief stage) and **Continue to Productions →** (Review footer), both only after the brief is approved. This foundation did not change Productions.
