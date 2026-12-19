# Master Brief: making the experience clean and easy — 2026-12-14

Second pass, written on top of [MASTER_BRIEF_REVIEW_2026-12-14.md](MASTER_BRIEF_REVIEW_2026-12-14.md), which covers the engineering findings H1 to H6 and M1 to M8. This pass is about what the owner sees and does. Method:
- Fresh git scan at 19:10 UTC.
- The live app on port 5000, opened read-only. I only switched tabs and expanded one section, and I clicked no generate, approve, or allow buttons.
- The Godnose project on D:, read only.

No code was changed, no model or GPU was used, and nothing was approved.

## Executive summary

The pipeline underneath is careful. The experience on top of it is not yet clean. Five things make it feel harder than it should:

1. **Two of the four stages are empty.** Content and Review show nine platforms marked "Not yet implemented". The one real next step after the brief, Productions, is a link at the bottom of the brief panel. The owner has to understand a 4-stage design where only 2 stages do anything.
2. **The brief screen asks for three different approvals with three different meanings.** They are approve the brief, allow each claim in videos, and a recorded "factual support" level. The screen explains this in disclaimer sentences that repeat on every claim. The owner cannot tell what they actually need to do before moving on.
3. **The claims are not usable as written.** The owner is asked to "Allow in our videos" sentences like "Cambridge's secondary retelling says…". Two of the seven claims contradict each other (C3 against C4), and both can be allowed.
4. **Approval is only a suggestion.** Productions has no brief step, does not show the brief, and lets the owner press **Draft my video** before the brief is approved. The writer then uses the unapproved brief anyway (finding H4 in the first report).
5. **Nobody can tell what happened or what it cost.** Regenerate is one click with no cost or time shown. The brief was regenerated at 18:51 UTC today ($0.06) with no board entry. The board and CURRENT_STATE contradict each other and are out of date.

Recommended direction: **shrink the flow to Story → Brief → Produce for now, make the brief a single decision screen, and make Productions start from the approved brief.** The details, and a ranked list, follow.

## 1. What changed since the first report

- No new commits. `master` is still at `b906bb8`, and there are 119 working-tree changes. That is one more than before: my first report file.
- `ENGINEERING_BOARD.md` was edited after the first report (158+/165− lines). The diff is mostly reflow. Its 2026-12-14 entries are still out of order and still contradict each other (see §5).
- The Godnose brief was regenerated with public research at 18:51–18:52 UTC. Ledger: two searches, one extract, synthesis $0.0345. That run is in no board entry.

## 2. The owner's path today, as walked

| Step | What the owner sees | Friction |
|---|---|---|
| Creative Studio, Story stage | Write or create a story, then pick and confirm a title. Sol scores it 94.0 for Godnose. | Fine. This stage was tidied in the recent work. |
| Master Brief stage | Left: the creative foundation (title, story, Sol, company). Right: "Content development" with the brief. Bottom: Regenerate, Approve, and an optional note. Footer: a disabled "Continue →" with "Approve the Master Content Brief first." | The header says "Master Content Brief", the panel says "Content development", and both subtitles say "one researched foundation for every platform". The tab says "Not approved" while the panel says "Pending review", which are two labels for the same state. The Continue button in the footer competes with Approve in the panel. |
| Reading the brief | Core discovery, then discoveries (each prefixed with the raw value `from_source.`), audience, before/after, questions, opportunities, comparisons, "Why someone might stay with it", then a collapsed "Factual evidence: 7 claims · 4 sources". | Internal values are shown as labels. The part that matters for a video (claims and limits) is collapsed at the bottom. The engagement line ("Which of the proposed names actually made it into the 1928 paper?") is a question the brief itself already answers. |
| Claims | Each of the 7 claims shows its text, "Source S1. Factual support recorded: direct. The quotation appears in the retrieved text. A match is…", "Owner decision: not yet allowed", the quote, then **Allow in our videos** and **Reject**. | About 4 lines of the same boilerplate on every claim. The claims are statements about sources, not lines for a video. Conflicting claims can both be allowed. Claims can be allowed before the brief is approved, and the screen does not say whether that is required. |
| Approve | One click, recorded as "Owner". Then a green box: "Continue to Content for platform work, or to Productions…" | Content has nothing to do yet, so this offers two exits and one of them is a dead end. |
| Content and Review stages | Nine platform rows, all "Not yet implemented / No approval". | Empty stages for now. |
| Productions `/projects/<id>` | Brand → Cast → Scenes → Story → Storyboard → Production → Render, plus **Draft my video**. | The brief does not appear anywhere. No step says the brief is approved. "Story" here means the screenplay, while in Creative Studio "Story" means the original narrative. The breadcrumb "Projects" goes to `/` (Creative Studio), not `/projects`. The title is cut off ("…find its way"). **Draft my video** works even when the brief is not approved. |

## 3. Recommendations, by how much they simplify

### A. Simplify the flow

**A1. Hide what does not work yet.**
- Until the first platform module exists, remove the Content and Review tabs, or collapse them into one "Platforms (coming)" note.
- After approval, offer one button: **Start production →**.
- Keep the platform code where it is. This only changes what the owner sees, so it is easy to undo.

**A2. Let Productions start from the brief.**
- Add a first row, "Brief · Approved by Owner on …", that links back to the brief.
- Show the central message and the allowed claims at the top of the Story (screenplay) step.
- Disable **Draft my video** and the writer until the brief is approved, with a plain note and a link. Enforce this on the server too (`writeStory`, `runPipeline`), not only in the UI. It is the same change as H4 in the first report.

**A3. Fix the shared names.**
- Rename the Productions "Story" step to **Screenplay**.
- Rename the "Content development" panel to **Brief**.
- Use one status vocabulary everywhere: *Not started · Researching · Ready for your review · Approved · Needs changes*. Today the tab, panel and Review stage each use their own words.

### B. Make the brief one clear decision

**B1. Reorder the brief around what the owner decides.**
1. A summary card: central message, "what the viewer learns", and three numbers (sources read, claims ready, limits).
2. **Claims for the video**, open by default.
3. **Limits** (what not to say).
4. Everything else, collapsed under "Creative notes": discoveries, audience, before/after, opportunities, comparisons, engagement.

Show the discovery type as a small badge ("From a source", "Inference", "Illustration"), never as `from_source.`.

**B2. One explanation, not seven.**
- Replace the repeated support and quote boilerplate with one sentence at the top of the claims list.
- On each claim, show a short badge ("Quote found · Direct" / "Conflicting accounts") and the source name.
- Put the quote behind a "Show quote" toggle.

**B3. Make the claims speakable, and handle conflicts.**
- With the H3 change (statement plus attribution), the owner reads "Neither name was adopted; the compound was published as hexuronic acid in 1928", with "Source: EBSCO, secondary account" under it.
- Group conflicting claims (C3 and C4) as one item: "Accounts differ on who chose the final name". Offer the choices **Say it as disputed** or **Leave it out**, rather than two separate Allow buttons.

**B4. Spell out the order.** Use one line above the buttons that names the steps, for example: "1. Review the claims you want in the video. 2. Approve the brief." Decide whether claim review is required before approval:
- **Recommended:** not required. Any claim that is not allowed stays out of the screenplay automatically. The approve button then says how many claims are allowed: "Approve brief (3 claims allowed)".

**B5. Show cost and time before a paid run.**
- Regenerate should say "Public research run · about $0.05 · about 40 s" and, while running, show progress: "Choosing searches → Searching → Reading 4 pages → Writing".
- Show "Last run 18:52 · $0.06 · research total for this video $0.29".
- Keep the note field, but store it on the brief so it is visible afterwards. Today it is sent once and then lost.

**B6. Keep earlier versions within reach.** A small "Versions" list (each run, time, cost, status) with View and Compare. This replaces hand-made files like `master-brief.comparison.json` (M7 in the first report).

**B7. Record the real reviewer.** Approve and Allow both send `by: "Owner"` as a fixed value. Use the signed-in name, or at least a name from Settings, so the history means something once someone else helps.

### C. Make the brief's content fit the mission

**C1. Open decision 1 (still yours).** Today the brief never sees the Zynava editorial rules, yet it writes audience, opportunities, and engagement.
- **Recommended:** pass the approved topic editorial to the brief as labeled input (protocol 13 stays company-neutral) and add **"What the viewer learns"** as the first line of the summary.
- The alternative is to make the brief facts-only and drop the creative sections.

Either choice removes the current mixed state.

**C2. Ask for fewer, better sections.** The live brief has three sections the owner reads past: questions already answered, an engagement line that repeats a question, and opportunities with one item. In protocol 13, ask for engagement only when it is not answered elsewhere in the brief, and leave a section out entirely when it is empty. This also saves output tokens on every run.

### D. Make the system's records trustworthy

**D1. One run log per brief.** Every generate, approve, allow, and reject writes a line to the project history (approve already does). Agents should write a board entry for any paid run. Today's 18:51 run has none.

**D2. Clean the board and CURRENT_STATE.**
- The board header says "Updated: 2026-12-10".
- Its 2026-12-14 entries are in reverse order and contradict each other. "One research button" sits above "two buttons labeled model knowledge and public research". "About $0.123 of the $0.20 cap remains" contradicts "a dollar total does not stop the run".
- CURRENT_STATE says "Updated 2026-12-11" and describes the 15:29 brief, which was replaced at 18:51.

Fix: keep one dated "Master Brief: current behavior" block in CURRENT_STATE and move the run-by-run notes into the archive. Agents read these files first, so contradictions here turn into wrong code.

**D3. Separate research spending from the video budget (H6).** Otherwise regenerating the brief quietly reduces what is left for the screenplay. Godnose is at $0.29 of $1 before any writing.

## 4. Ranked plan

| # | Change | Effort | Owner-visible effect |
|---|---|---|---|
| 1 | Gate Productions and the writer on an approved brief (A2 plus H4/H5) | S–M | No more video drafted from an unapproved brief |
| 2 | Claim integrity: separate ids, writer gets allowed claims (H1/H2) | M | What you allow is exactly what the video says |
| 3 | Hide the empty stages; one **Start production →** (A1) | S | The flow reads Story → Brief → Produce |
| 4 | Reorder the brief screen, use badges, show the explanation once (B1/B2/B4) | S–M | The brief reads as one decision, not a document to decode |
| 5 | Speakable claims and conflict groups (H3/B3) | M | Claims you can actually use |
| 6 | Cost, time and progress on Regenerate; last-run line; stored note (B5) | S | No surprise spending, and the owner can see it working |
| 7 | Research budget separated (H6/D3) | S | Regenerating never blocks production |
| 8 | Editorial input and "What the viewer learns" (C1, needs your decision) | S | Briefs stay on the Zynava mission |
| 9 | Renames and one status vocabulary (A3) | S | Fewer "which Story?" moments |
| 10 | Versions list, reviewer name, docs cleanup (B6/B7/D1/D2) | S–M | Trustworthy history |

1, 2 and 7 are correctness fixes. 3, 4 and 6 are mostly UI changes in `start-project.tsx`, `content-development.tsx`, `research-brief.tsx`, and `stages.ts`. Splitting `start-project.tsx` into hooks (first report §4) first would make those changes safer.

## 5. Open decisions for Oscar

1. **Brief and editorial:** give the brief the Zynava editorial rules plus "What the viewer learns" (recommended), or make it facts-only?
2. **Cursor assignment:** send items 1, 2, 3 and 7 together as the first assignment? They are mostly correctness changes, and the UI changes are small.
3. **Claim review before approval:** optional (recommended; unallowed claims stay out of the video), or required?
