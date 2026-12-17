# Creative Studio — permanent workspace and platform module reference

Status: **live** (owner-approved direction, 2026-12-11). This is the one design reference for the Creative Studio layout and for building platform content. Update it in the same change whenever a platform or stage changes. Visual-polish history lives in [08-checkpoints/CREATIVE_STUDIO_UI_2026-12-11.md](../08-checkpoints/CREATIVE_STUDIO_UI_2026-12-11.md).

## 0. Permanent architecture (one shared foundation, nine independent specialists)

```
Shared creative intelligence (company intelligence, creative editorial, writing knowledge)
  → Original story → Astra → Sol → Owner approval
  → Research and factual verification
  → Master Content Brief            (approved, platform-neutral source of truth; independence begins here)
  → 9 independent platforms         youtube-shorts · youtube-long · tiktok · instagram · facebook · reddit · x · quora · medium
                                    each: own interface, writing knowledge, prompts, evaluation, outputs
  → Review and owner approval
  → Productions (video and media assets)  /  Publishing (articles and social posts)
```

The Master Content Brief is not a universal screenplay or social post. Each platform takes the approved information and applies its own specialized knowledge. Shared across platforms: the approved brief, verified facts and sources, company identity, editorial direction, original story, common UI, provider/model infrastructure, general factual safeguards. Independent per platform: writing techniques, creative format, prompts, script/article structure, evaluation criteria, workspace, generated content, tests. Independent does not mean duplicated: common utilities stay shared.
## 1. Layout: four horizontal stages at `/`

`Story → Master Brief → Content → Review`

- Page heading **Creative Studio**, then a compact row of four stages (`Story`, `Master Brief`, `Content`, `Review`), then one workspace. Content chooses the platform from a dropdown. YouTube Shorts is the only implemented platform and has its own steps: Content brief, Script, Scenes, Resources, Prompts, Generate, Timeline.
- No permanent sidebars. Supporting information sits in collapsibles (`start-project-files/collapsible.tsx`).
- Existing top navigation, dark theme, brass/gold tokens (`tailwind.config.ts`), and `.panel` / `.btn-*` / `.eyebrow` classes (`globals.css`) are reused; nothing new was added to the design tokens.
- Switching stages or platforms is presentation only: it never fetches, saves, regenerates, or calls a model. All stage panels stay mounted (hidden with `hidden`) so typed text, open collapsibles, title tabs, and evaluations survive moving back and forth.
- A stage whose inputs do not exist yet shows an honest notice (`StageGate`) and a button to the stage that supplies them. While a title is only on screen, or selected but not saved, the notice says which of those two steps is left. Continue stays disabled until confirm-topic has returned a project. It does not select or confirm on its own.

| Stage | Opens when (existing state only) | Shows |
|---|---|---|
| Story | always | Owner direction, manual entry, Create a story, upload, company menu, collapsible story, title tabs, Sol recommendation, expandable evaluation and factual concerns, explicit **Select title** + **Confirm story and title**. |
| Master Brief | a project exists for the confirmed title (`confirm-topic` returned an id) | Design 01 two-column workspace: left 39% creative foundation (title, original story, Sol's evaluation, company — read-only), right 61% content development (existing generate / read pages / approve / reject / claims review; **Continue to production →** after approval). |
| Content | the current brief's `status === "approved"` (the existing owner approval) | A platform dropdown. YouTube Shorts is the only implemented workspace. |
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
    platform-menu.tsx            platform dropdown; YouTube Shorts is the only implemented workspace
    registry.tsx                 slug → platform component (Record type: a missing platform is a type error)
    platform-isolation.test.ts   fails on any cross-platform import
    shared/                      types.ts, reserved-workspace.tsx, brief-reference.tsx
    youtube-shorts/  youtube-long/  tiktok/  instagram/  facebook/  reddit/  x/  quora/  medium/
      <slug>/                        one identical tree per platform (below)
```

Every platform folder has the same six standard subfolders. Only `components/` holds code today; the other five hold a `.gitkeep` so the tree is visible and tracked. Add files to them only when that platform is actually developed.

```
platforms/<slug>/
  components/<slug>-workspace.tsx   that platform's own workspace UI (imports ../../shared only)
  knowledge/                        platform writing techniques. YouTube Shorts: knowledge/content-brief.md
  prompts/                          platform-specific instructions               (reserved)
  generation/                       platform content generation logic            (reserved)
  evaluation/                       platform-specific quality checks             (reserved)
  tests/                            independent verification for this platform   (reserved)
```

`platform-isolation.test.ts` walks every subfolder of every platform recursively (any depth) and also asserts each platform has exactly these six subfolders and its workspace in `components/`.

The Story and Master Brief stages still live in `start-project.tsx` (workflow state) and `start-project-files/` — they were not moved.

**Each platform folder owns, now or later:** its presentation; its professional writing knowledge and techniques; its prompts; its generation behaviour (calling the existing provider / cost-ledger infrastructure); its evaluation criteria; its output formatting; its tests (`<slug>/tests/`). Server-side platform logic, when it exists, should mirror the same slug under `src/lib/` in its own folder with the same isolation rule — decide the exact path in the first platform assignment and record it here.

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

**YouTube Shorts content brief (2026-12-16):** the only creative input is the approved Master Brief. The writing rules live in `platforms/youtube-shorts/knowledge/content-brief.md` and are not in the shared reference library. Server logic is `src/lib/platforms/youtube-shorts.ts`. One Luna call writes the brief. The owner edits and approves it. The saved file is `platforms/youtube-shorts/content-brief.v1.json` in the project folder. Script, shots, and media are not built. The other eight platforms stay reserved. `IMPLEMENTED` contains `youtube-shorts` only.

**Needed later (owner decisions, backend work outside this UI foundation):** where platform outputs are stored on disk (project schema), the approval contract for a platform asset (hash-pinned like other approvals), and API routes for platform generation. Until those exist, Review can only show "No asset generated yet / No approval".

## 6. How to build the next platform (YouTube Shorts first)

1. Work only in `platforms/youtube-shorts/` (UI) and that platform's own server folder; take the approved `PlatformContext` as the only creative input.
2. Add knowledge, prompts, and evaluation in that folder; reuse shared provider, cost, and factual-safeguard code rather than copying it.
3. Propose the storage and approval contract to the owner before adding schema fields or routes.
4. Add the slug to `IMPLEMENTED` only when generation really works; update Review to read the real stored status.
5. Add tests under `<slug>/tests/`; keep `platform-isolation.test.ts` green; update section 5 above.

## 7. Creative Studio vs Productions

Creative Studio (`/`) develops and approves creative content: story, title, Master Content Brief, platform content. **Productions** (`/projects`, `/projects/<id>`) runs the existing physical media workflow: cast, screenplay, storyboard, clips, render. The Creative Studio never starts GPU work; it hands off through **Continue to production →** (Master Brief stage) and **Continue to Productions →** (Review footer), both only after the brief is approved. This foundation did not change Productions.

## 8. Development roadmap (nine phases)

| Phase | Assignment | Status |
|---|---|---|
| 01 | Establish the permanent UI and platform folder foundation | **Complete** — commit `b906bb8` + per-platform folder tree refinement (section 3) |
| 02 | Verify the Master Content Brief and its downstream information | **In progress / verified** — read-only audit in section 9; open gaps listed there |
| 03 | Research professional YouTube Shorts writing techniques | Not started |
| 04 | Develop YouTube Shorts independently | Content brief only. Script, scenes, and media are not started. |
| 05 | Complete the first end-to-end video production | Not started |
| 06 | Develop YouTube Long-form independently | Not started |
| 07 | Develop TikTok, Instagram and Facebook | Not started |
| 08 | Develop Reddit, X, Quora and Medium | Not started |
| 09 | Review publishing and performance capabilities | Not started |

Targeted instruction pattern for later phases: "Investigate and improve the YouTube Shorts module. Use its approved Master Content Brief input. Do not modify any other platform's intelligence or implementation."

## 9. Phase 02 verification summary (read-only audit, 2026-12-11)

**Stored brief.** `master-brief.v1.json` (approved) and `master-brief.draft.json` (a re-run after approval) in the project folder; schema `studio.masterBrief.v1` (`BriefSchema`, `src/lib/projects/research-files/contract.ts`), written by `developBrief` and approved/rejected by `reviewBrief` in `src/lib/projects/research.ts` (routes `POST/GET /api/projects/[id]/research`, `POST /api/projects/[id]/brief`). Fields: `status` (incomplete | pending_review | approved | rejected), `note`, `decisionId`, `topic` (selected title), `originalTopic` (original story text), `storyApproved`, `lunaTopics`, `solRecommendedId`, `selectedDiffersFromRecommendation`, `protocolSha256`, `queries`, `sources[]` (id, url, title, publisher, retrievedAt, publishedAt, excerpt, sha256, kind, freshUntil), `centralMessage`, `audience`, `whyTheyCare`, `discoveries[]`, `questions`, `opportunities`, `comparisons`, `before`, `after`, `engagement`, `claims[]` (id, text, sourceId, quote, quoteMatched, support), `limits`, `disclaimer`, `restrictions` (owner-confirmed D.7 safeguards only; see DEVELOPER_GUIDE research brief), `topicReviewRequired`, `approval` ({status, by, at, notes} | null). Approval does **not** verify claims. On approval the project is also written: `briefLocked`, `objective`, `brief.{topic,audience,takeaway,disclaimer,claims}`.

**Reaches `PlatformContext`** (`{ title, brandName, brief: BriefView }`, approved current brief only): everything in `BriefView` (`research-brief.tsx`) — status, note, topic, originalTopic, storyApproved, centralMessage, audience, whyTheyCare, discoveries, questions, opportunities, comparisons, before, after, engagement, claims (+quote, quoteMatched, support), limits, disclaimer, restrictions, topicReviewRequired, sources (without publishedAt/sha256), approval ({by, at}). The API returns the full JSON; `BriefView` only types a subset.

**Not in `PlatformContext`:**
- Owner direction and `storyOrigin` (model | owner) — stored on `project.topicDecision`, not in the brief file.
- Owner claim decisions — `project.brief.claims[].verified/provenance` (owner | proposed). Brief claims carry only model `support`, so a platform cannot tell which claims the owner allowed.
- Company identity beyond `brandName` (`brandId`, brand profile, `brandTopicRulesText`); only the derived `restrictions` text is present.
- `brief.approval.status/notes`, `decisionId`, `lunaTopics`, `solRecommendedId`, `protocolSha256`, `queries`, source `publishedAt`/`sha256`.

**Productions.** `/projects/[id]` pages do not read the brief file directly. Brief data reaches Productions through `productionIntent()` (`src/lib/projects/production-intent.ts`; reads `master-brief.v1.json`: status, centralMessage, discoveries[].text, limits) used by `write-story.ts` and the intelligence orchestrator `planContext` (`src/lib/intelligence/orchestrator.ts`), plus the copied `project.brief` fields (audience, takeaway, disclaimer, claims with verified flag) and `storyState()` (title, original story, approved flag, owner direction). Not read by Productions: whyTheyCare, before/after, engagement, comparisons, questions, opportunities, restrictions, sources, claim quotes/support.

**Gaps and decisions needed before Phase 03/04 (YouTube Shorts):**
1. Decide whether `PlatformContext` should also carry owner direction, `storyOrigin`, owner claim decisions (verified/provenance), and `brandId`/identity. Without owner claim decisions, a platform may use claims the owner has not allowed.
2. After approval, the Content title falls back to `brief.topic`, so a reload can still show the confirmed title.
3. On approval, `project.brief.claims` is rebuilt (owner claims kept, others re-proposed, ids may get a `-b` suffix), so claim ids in the brief file and on the project can diverge. A platform citing claim ids needs one authoritative id source.
4. Per-platform storage location, approval contract and API routes are still undecided (section 5).
5. Productions does not use `restrictions` from the brief; brand editorial is injected separately.