# AI Production Studio: complete status report — 2026-12-14

**What works, what doesn't, and what to do next.** This report consolidates and replaces my two earlier reports from today:
- [MASTER_BRIEF_REVIEW](MASTER_BRIEF_REVIEW_2026-12-14.md): engineering detail, findings H1 to H6 and M1 to M8.
- [MASTER_BRIEF_EXPERIENCE_REPORT](MASTER_BRIEF_EXPERIENCE_REPORT_2026-12-14.md): the owner's workflow.

Read those two only for line-by-line evidence.

**How this was checked (read-only):**
- `master` at `b906bb8`, plus 119 uncommitted or untracked paths.
- The full test suite, typecheck and lint.
- The live app on port 5000: every main page loaded. In the brief screen I switched tabs and expanded one section, and I clicked nothing that writes.
- `/api/health`, and the D: library inventory (read only).
- No code was changed. No GPU work, no model loads and no paid calls were made. Nothing was approved or deleted.

## Executive summary

The studio's foundations are strong:
- **684 tests pass** (1 skipped), and **typecheck is clean**.
- The creative side (Luna, Astra and Sol, the editorial rules, the story library) and the Master Brief generator both work.
- The actor library (39 approved actors, 76 of 84 voices approved), the GPU lock and the cost ledger work as designed.

What is not working is **the path from an approved idea to a finished video**:
1. **No video has gone through the app end to end since the cleanup on 2026-12-09.** The three projects on D: have 0, 0 and 1 shots. Keyframes, clips and render are tested in code, but have not been proven on real footage recently (QA-001 and QA-002 are still open).
2. **The Master Brief is generated but barely connected.** Only 3 of its fields reach production. Its claims are not in a form a video can use, and claim ids clash with the writer's ids. Productions ignores whether the brief is approved.
3. **Two of the four Creative Studio stages are empty placeholders.** Most of the wardrobe and props library has never been reviewed: 108 wardrobe records and 26 props are all pending, and props have no review page.
4. **Hygiene risks:**
   - The whole new brief module and story library are **untracked in git**.
   - Lint fails with one error.
   - Test data from 2026-12-09 is still in the production library (`projects/demo`, `scenes/t1`).
   - The project's status docs contradict each other.

**What I recommend:** protect the work (commit it), close the brief-to-production connection (gate, claims, limits, budget), then prove one short video end to end before building any more features.

## 1. Scorecard

| Area | Status | Evidence |
|---|---|---|
| Story and creative intelligence (Luna topics, Astra, Sol scoring, editorial) | **Working** | Golden request files and mission-governance tests pass. Godnose scored 94.0. The Zynava editorial is on D: (`topic-editorial.md`). **Not proven:** the 15-story acceptance test (`run-acceptance.mjs`, about $0.50) has never been run or graded, and Zynava's pending Section D still waits on three `[OWNER]` passages. |
| Story library (new, untracked) | **Working** | `lib/stories/` and `/api/stories`. There is 1 saved story. It links the project to Sol's evaluation (`credibilityNoteForProject`). |
| Master Brief generation | **Working** | A live run at 18:51 UTC (2 searches, 4 pages, $0.06) produced a careful, quote-checked brief. Atomic saves, protection against server-side requests to private addresses, owner-only approval. |
| Master Brief → production | **Broken / partial** | Only `centralMessage`, `discoveries` and `limits` flow on, and mode B drops `limits`. Unapproved or rejected briefs still feed the writer. The writer never receives the brief's claims. Claim ids `C1…` collide, so the render gate can pass the wrong sentence. Details: H1–H5. |
| Creative Studio UI flow | **Partly working** | Story and Brief work. Content and Review show 9 platforms marked "Not yet implemented". The brief screen mixes three approval meanings and shows raw values (`from_source.`). Status labels disagree ("Not approved" vs "Pending review"). |
| Director paste / writer (mode A) and the step-by-step plan (mode B) | **Working in tests** | `parse.ts` and `apply.ts` and the orchestrator tests pass. Pacing is unified. Weaknesses are the claim handling (H1/H2) and no brief gate. |
| Productions (`/projects/<id>`) | **Partly working** | All step pages return 200 (story, storyboard, render, advanced). Problems: no brief step or approval gate, and **Draft my video** is allowed with an unapproved brief. The project "Story" step is really the screenplay. The breadcrumb "Projects" links to `/`. Long titles are cut off. |
| Actors and voices | **Working** | 39 of 39 actors approved, 76 of 84 voices approved (8 pending). The **Actor Studio v2 branch** (`claude/project-thread-4fpkmo`, 9 commits, 88 files) is still unmerged, and the gap grows each day. Its only overlap with the brief path is one line in `orchestrator.ts`, but it rewrites line endings in that file. |
| Locations ("Scenes" library) | **Working** | 52 location sets. The 2026-12-08 audit counted 311 approved plates. Naming problem: "Scenes" means locations in Libraries, but a Productions step and the scene masters use the same word for other things. |
| Wardrobe | **Not ready** | 108 board and outfit records, **all `pending_review`**, with 4 boards held for defects. Without approval, no clothing photo reaches a keyframe, and the text carries the clothing. |
| Props | **Not ready** | 26 stills, all pending. **There is no props page** (`/props` returns 404), so the owner cannot review them in the app. |
| Keyframes (Z-Image, Qwen-Image-Edit 2511 reference and multiref) | **Untested on real work since 12-07** | Recipes, the reference planner and the compiler pass their tests. ARCH-002 (older media reads as stale) and ARCH-004 (keyword filter removed, visual effect unknown) are open. |
| Video recipes (LTX 2.5 i2v, talking, a2v; MiniMax H3) | **Untested on real work since 12-07** | 9 recipes on disk, and their models are installed. QA-002 (the approved-only GPU clip path over HTTP) is open. The last footage, the `little-things` preview on 12-07, was retired. |
| Models | **Mostly fine** | `/api/health` lists `qwen-image-2.1` as "installed" while all 3 of its files are missing. It is non-commercial only, so this is harmless, but the label is wrong. `ltx-2.5-flf2v` and `minimax-h3-fl2va` have no recipe. |
| GPU coordination | **Working** | One lock (`%TEMP%\mm-decision\gpu.lock`, shared with the cinema runner). No lock is held now. The ComfyUI queue is 0/0. The RTX 5090 has only 6.3 of 34 GB VRAM free while idle (models are kept loaded), so the first job will have to unload. |
| Cost control | **Partly working** | The ledger records every call. Research spending counts against the **$1 per-video cap** (Godnose: $0.29 across 22 calls before any script). Board notes still mention a "$0.20 cap" that the code no longer enforces. |
| Tests | **Working, with one leak risk** | 684 passed, 1 skipped, in 14.5 s. No new writes to D: during my run. **Risk:** the library root defaults to `D:\AI-Movie-Studio` when the environment variable is not set, and there is no global test setup that forces a temporary library. Isolation depends on each test file remembering `useTempLibrary`. Leftovers from 12-09 are still in production: `projects/demo` (a "Demo short" keyframe made by a test) and `scenes/t1`. |
| Typecheck and lint | **Lint fails** | `tsc` is clean. `npm run lint` reports **1 error**: `content-development.tsx:60`, `setState` called inside an effect, added by the brief work. It also reports 6 warnings, including duplicate or missing hook dependencies in `start-project.tsx` lines 151, 231 and 240. |
| Source control | **At risk** | 119 changes are uncommitted. These are **untracked** (never committed): the brief engine (`persist.ts`, `synthesize.ts`, `context.ts`, `budget.ts`, `document.ts`), the story library, and the platform folders. A wrong checkout or clean would lose them. |
| Docs and coordination | **Confusing** | The board header says "Updated: 2026-12-10". Its 12-14 entries are out of order and contradict each other (one button vs two, a $0.20 cap vs no cap). CURRENT_STATE says "Updated 2026-12-11" and still describes the 15:29 brief. Today's 18:51 paid run has no board entry. DEVELOPER_GUIDE is 62 KB. |

## 2. Master Brief: the key findings in one place

Full evidence is in the first report. In short:

- **H1, claim id collision.** Brief claims and Director claims both use `C1…`. The render gate matches by id only, so an allowed brief claim can approve a different sentence the writer wrote. If the brief is not locked, an import also throws away claims the owner already allowed. *Most serious.*
- **H2.** The writer (mode A) never receives the brief's claims or the owner-allowed claims, so it invents its own.
- **H3.** The claims are statements about sources ("Cambridge's secondary retelling says…"), not sentences a video can say. Two conflicting claims (C3/C4) can both be allowed.
- **H4/H5.** An unapproved or rejected brief still feeds production. Mode B gets no status and no `limits`.
- **H6.** Research spending counts against the $1 video cap.
- **M-items.** Search results skew 3:1 toward question 1. Replies are parsed as strict JSON, so a fenced reply wastes a paid synthesis. Some logic is dead (a budget hold nobody reads, a model-only path used only in tests). There are three hand-kept copies of the brief type. Non-approved versions get overwritten, and claim decisions drift.
- **Experience.** The owner path today is Story → Brief → (two empty stages) → Productions, and Productions never shows the brief. The recommended path is **Story → Brief → Produce**:
  - The brief becomes one decision screen: summary, claims for the video, and what not to say, with creative notes folded away.
  - Cost, time and progress are shown before and during a run.
  - Productions starts with an "approved brief" row.

## 3. Large files (unchanged from the first report)

The brief module is well split. Split these next:

| File | Size | Split |
|---|---|---|
| `start-project.tsx` | 792 lines | 33 pieces of state and the lint warnings. Move them into hooks: story library, topic discovery, evaluation, confirm, brief. |
| `director/parse.ts` | 570 lines | One parser per block type. |
| `intelligence/tasks.ts` | 25.7 KB | Prompt strings move out of the code. |
| `orchestrator.ts` | 21 KB | Separate building the plan inputs from running the steps. |
| `projects/schema.ts` | 20.6 KB | Split by domain. |
| `wardrobe/collection.ts` | | 30 lines are longer than 300 characters. |
| `research.test.ts` | 692 lines | Split by module. |
| Docs | DEVELOPER_GUIDE 62 KB, CURRENT_STATE 32 KB | Trim to the current state. |

## 4. What to do, in order

**Now: protect and clean, no risk.**
1. **Commit the current working tree on a branch**, so the untracked brief engine and story library are safe. *This needs your go-ahead.*
2. Fix the single lint error (`content-development.tsx:60`: derive `holding` from `researchBusy` instead of setting it in an effect).
3. Add a global test setup that points the library at a temporary folder and refuses to run against `D:\AI-Movie-Studio`. Then remove the 12-09 test leftovers (`projects/demo`, `scenes/t1`). *Deleting from D: needs your go-ahead. They can be moved to `_snapshots` instead of deleted.*
4. Rewrite the CURRENT_STATE header and the Master Brief section, and reorder or clean the board's 12-14 entries. Agents act on these files.

**Next: connect the brief to production (one Cursor assignment).**
5. Productions and the writers run only from an **approved** brief, enforced on the server. Add a "Brief approved" row at the top of Productions. (H4)
6. **Claim integrity:** separate ids for brief claims, both writers receive the owner-allowed claims, and an import never overwrites an owner claim. (H1, H2)
7. Mode B receives `limits` and the brief status. (H5)
8. Research spending is counted separately from the $1 video cap. (H6)

**Then: make it easy.**
9. Hide the Content and Review stages until the first platform exists. After approval, offer one **Start production →** button.
10. The brief becomes one decision screen. Speakable claims (statement plus attribution). Conflicting claims are grouped. Cost and progress are shown on Regenerate. Versions list.
11. Renames: Productions "Story" becomes **Screenplay**; Libraries "Scenes" becomes **Locations**. Add a **Props** review page.

**Then: prove the pipeline.** This uses the GPU and paid calls, so only with your go-ahead.
12. Review a minimal set of wardrobe boards and props, or explicitly accept text-only clothing for the first test.
13. Make **one** short Zynava video (Godnose) from the approved brief: cast, keyframes, clips, render. This closes QA-001 and QA-002, and the ARCH-004 visual check.
14. Merge Actor Studio v2 first, or right after, so the test uses the new actor records. Normalize line endings before merging.
15. Run the creative-mission acceptance test (about $0.50) and grade it.

**Later.**
16. Split the large files (§3).
17. Build the first platform module (YouTube Shorts) on top of the approved brief.

## 5. Decisions for Oscar

Open from earlier:
1. **Brief and editorial.** Should the brief get the Zynava editorial rules plus a "What the viewer learns" line (recommended), or become facts-only?
2. **Cursor assignment.** Should steps 5–8 go to Cursor as one assignment (recommended), together with step 2?
3. **Claim review before approving a brief.** Optional, with any claim not allowed kept out of the video (recommended), or required?

New housekeeping approvals:

4. **Commit the working tree** to a branch now (recommended), so the brief engine and story library are no longer untracked.
5. **Test leftovers on D:** move `projects/demo` and `scenes/t1` into `_snapshots` (recommended), or leave them.
