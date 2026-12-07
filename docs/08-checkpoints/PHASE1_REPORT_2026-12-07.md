# Phase 0 and Phase 1 engineering report · 2026-12-07

Scope: the owner's "Architectural Correction and Implementation Authorization" (§1–15), Phase 0 and Phase 1 only. **Historical.** Phases 2 to 7 are in [ARCHITECTURE_REPORT_2026-12-07.md](ARCHITECTURE_REPORT_2026-12-07.md). This file still names `sources.ts` and says the Qwen negative needed a graph change; both were superseded the same day (the negative already had node 9; freshness is `production/plan.ts`).

Evidence labels used here:
- **VERIFIED**: shown by a test run, a dry run or a file check in this session.
- **ASSUMED**: reasoned, not measured.

## 1. Baseline (VERIFIED)

The baseline is frozen in [baseline-2026-12-07/README.md](baseline-2026-12-07/README.md) and `metrics.json`.

- Code: commit `1aaad50`.
- Tests: 73 files, 372 tests.
- Source: 21,464 lines of non-test TypeScript.
- Data: all 15 `project.json` files were copied to `D:\AI-Movie-Studio\_backups\2026-12-07-phase0-baseline` with SHA-256 sums.
- Every one of the 32 approved shot images or clips was approved by "Studio auto-check"; none was approved by the owner.
- No AI cost had ever been recorded.

## 2. Defects (D1–D18)

| ID | Defect | Status | Where |
|---|---|---|---|
| D1 | The Director's MUST KEEP / MUST NOT APPEAR were dropped | **Fixed.** They go into the image prompt, the motion prompt (MUST KEEP only) and the negative. A contradiction blocks Regenerate and warns at import. | `continuity.ts` directorLines, `context.ts`, `apply.ts` |
| D2 | Props defaulted to every project prop | **Fixed.** Only the props the shot names. | `continuity.ts` shotLocks |
| D3 | A prop macro photo dictated the prop's size | **Partly fixed.** The photo sets shape and colour; size follows the description. A proper product-insert route is Phase 2. | `lockPromptLines` |
| D4 | The identity check auto-remade images and injected errors | **Fixed.** It reports against the shot's own locks; nothing is remade. | `identity-check.ts`, `generate.ts` |
| D5 | Glasses were forced on every person | **Fixed.** Identity now excludes clothing and accessories; glasses are judged only when the shot names them. | `continuity.ts` identityOnly |
| D6 | The actor lock was on unless "people" was in MUST NOT APPEAR | **Fixed.** The lock is on only when the shot has a CHARACTER or the owner ticks it. | `actorLockOn` |
| D7 | Locations are text only | **Open (Phase 2/3).** Needs location plates as references. | PH1-002 |
| D8 | A brand-look sentence was added to every shot | **Fixed.** Removed from shot prompts; a structured brand look is a Phase 2 contract field. | `context.ts` |
| D9 | A packaging line was added by keyword | **Fixed.** Removed, together with `productName` and the keyword scene guessing. | `context.ts` |
| D10 | The negative was not wired but was recorded as applied | **Fixed (honesty).** The record says "not applied", and provenance shows empty / zeroed / none. Wiring the negative needs a topology change and your approval. | `negativeRecord`, PH1-003 |
| D11 | The reference angle was chosen from prose keywords | **Fixed.** Chosen from the shot's explicit camera size and angle. | `reference-angles.ts` |
| D12 | The wardrobe override was text only | **Partly fixed.** The prompt says to dress in the shot's wardrobe, not the reference clothing. Wardrobe references are Phase 2. | PH1-001 |
| D13 | Staleness ignored locks and references | **Fixed.** See §5. | `sources.ts`, `freshness.ts` |
| D14 | On-screen text was dropped silently when no font was set | **Fixed.** This is now a final-render gate. | `render.ts` textFont |
| D15 | Script approval and claims were not render gates | **Fixed.** Added a script review route and button, and gates on the script and on claims. | `script-review.ts` |
| D16 | Draft approved things itself | **Fixed.** See §5. | `quality/approval.ts`, `cards.ts`, `voice-takes.ts`, `text-check.ts` |
| D17 | Provenance showed the positive prompt as the negative | **Fixed.** The graph walk stops at a zero-out node and follows the output slot. | `provenance/graph.ts` |
| D18 | Voice direction was ignored; a fixed "warm, friendly" delivery was used | **Fixed.** The lines' VOICE DIRECTION follows the voice's own instruct. Local voices keep their designed identity, and the record says so. | `voice-takes.ts` |

Also fixed:
- **Section C items:** `productName`, `nameProducts`, `productLine`, `SHOWS_PACKAGING`, keyword set and angle guessing, the global wardrobe constant, gendered presenter text, and the automatic framing and B-roll rewrites in `dialogue.ts` / `draft.ts`. Polish now protects the brand name and the CTA, and sends the script back to review.
- **Two defects found during Phase 1:** Production showed "Not started" for ever on projects with no motion shots; the negative listed a term twice.

## 3. Files

**Added:**
- `src/lib/projects/sources.ts`
- `src/lib/projects/script-review.ts`
- `src/app/api/projects/[id]/script/review/route.ts`
- `src/components/step-status.tsx`
- Tests: `freshness`, `identity-flow`, `script-review`, `render-font`

**Deleted:** no files. These functions were deleted:
- `projectActorLock`, `peopleFree`, `describesPerson`, `PERSON_WORDS`
- `SHOWS_PACKAGING`, `nameProducts`, `productLine`, `productName`
- `DEVICE_WORDS`, `PRODUCT_RULES`, `SCREEN_RULE`, `steadyTalking`
- `varyTalkingFraming`, `varyBrollStaging`, `isPhoneShot`, `phoneShotsToUi`
- `remakeAllowed`, `MAX_STILL_REMAKES`, `STILL_FLAGS`
- `AUTO_REVIEWER`, `PRONOUNCE`, `DELIVERY`
- the old `keyframeSource(shot)`

**Moved:** the reference selection and `actorMasterFor` moved to `sources.ts`; `systemFont` moved to `editor/media.ts`.

**Consolidations:**
- One source-hash path for generation and freshness.
- One approval gate (`effectiveApproval`) that also enforces "no automated approver".
- One font resolver.
- One status colour map and legend.

## 4. Budget (Phase 0, VERIFIED)

Every paid call (OpenAI and Gemini, including TTS) goes through `guardedCall`, which writes an append-only JSONL ledger:
- per project: `<project>/ai-ledger.jsonl`;
- for calls outside a project: `_library/ai-ledger/studio.jsonl`.

The guard targets $0.50 per video and stops at $1.00. A model without a verified price is refused. `paid-calls.test.ts` fails if a provider endpoint is called anywhere else. Totals are served at `GET /api/projects/[id]/ai-usage`.

**ASSUMED:** provider 4xx responses are not billed.

## 5. Reference routing, approvals and dashboard

**Reference routing:**
- Image 1 is the locked actor's master portrait.
- Image 2 (and 3) are approved angles chosen from the camera fields.
- Image 3 is a prop only when the shot names that prop.
- A shot without a CHARACTER gets no portrait and no set.

**Approvals:**
- `decide()` refuses the automated reviewer.
- Older decisions by the automated reviewer count as awaiting review at every gate. The records on D: are unchanged, so the 32 baseline approvals now need your review.
- Text cards and voice takes wait for you.
- The identity, still and OCR checks write `{ok, why, error}` and never decide. "Not checked" is never a pass.

**Freshness:** the source hash covers the final prompt, the negative, the routed recipe and its fingerprint, the inputs, the master sha, the angle versions, the prop sheet sha, the start image and the audio. Stale media fails the EDL gate and is not counted as approved.

**Final render gates:** approved and current media, the script approved as it is now, the claims verified, and a usable text font. A preview still runs, is labelled "preview only (not a final)" and never completes the project.

**Dashboard:** six statuses with a legend on the home page and the stepper: Not started, Generated or in progress, Awaiting review, Stale or blocked, Ready for final production, Approved.

## 6. Before / after prompts (VERIFIED by dry run)

Method:
- Each benchmark brief became a fixture: 3 shots of The Wrong Car and 2 shots of Before the Doors Open.
- The same test file ran in a temp library at `87324f5` and at HEAD.
- No GPU, no paid calls, no D: access.
- The prompt the graph actually sent equals the engine prompt in both versions.

**Wrong Car, s3, close-up realisation (MUST NOT APPEAR: glasses; other people)**

Before:
> …keep this exact person, face, hair, **glasses** and build; this is the only person in the frame. Wardrobe: navy raincoat. … Do not change: …, **glasses** and body build from image 1; the wardrobe as described. Wardrobe: plain clothing with no text…

Negative: text bans only.

After:
> **Must not appear: glasses; other people.** …keep this exact person; Test Actor appears once. Wardrobe: navy raincoat; dress them in this, not in the clothing of the reference images. … Do not change: …hair length and body build from image 1. No printed text, letters or logos on clothing.

Negative: `glasses, other people, subtitles, …`.

**Wrong Car, s1, wide shot with the car prop**

- Before: "Image 3 is a photo of the exact Silver hatchback: copy its shape, colour and proportions."
- After: "Image 3 shows the exact Silver hatchback for its shape and colour only; its size in this shot follows the description." The shot's MUST lists now lead the prompt.

**Before the Doors Open, d1, baker from behind**

The Director's "dough is raw and shaggy" and "face toward camera" were absent before. Now they appear in the image prompt, the motion prompt and the negative.

**Keyframe record:** before, a negative was stored even though the Qwen and Z-Image graphs have no negative input. After, `negative: ""` and `negativeNotApplied: "<text>"`.

## 7. Tests and size (VERIFIED)

- `npm test`: 79 files, 413/413 passing.
- `npm run typecheck`: clean.
- `npm run lint`: clean.
- Test changes: assertions that encoded the removed behaviour were rewritten as regressions for the new rule. Examples: a card that approves itself, a script counted as done while pending, a golden render with an unapproved script. Each of those tests now also asserts the refusal. No test was removed to hide a failure.

Non-test source size: 21,464 at the baseline, 21,743 after Phase 0 (ledger), 21,994 now. Key files, before Phase 1 → now:

| Shrank | Grew |
|---|---|
| `context.ts` 226 → 177 | `continuity.ts` 258 → 278 |
| `still-check.ts` 183 → 149 | `voice-takes.ts` 159 → 173 |
| `dialogue.ts` 302 → 248 | `progress.ts` 203 → 226 |
| `generate.ts` 319 → 295 | `freshness.ts` 26 → 45 |
| `cards.ts` 186 → 166 | `parse.ts` 441 → 465 |

New: `sources.ts` (83 lines) and `script-review.ts` (43 lines).

## 8. Remaining debt (board §B)

- **PH1-001:** wardrobe references (Phase 2).
- **PH1-002:** location plates and product-insert routing (Phase 2/3).
- **PH1-003:** wiring the Qwen and Z-Image negative changes ComfyUI topology; it needs your approval.
- **PH1-004:** a validated final render is not re-checked after later input changes.
- **PH1-005:** no claim-review button yet. Claims are verified through a Director re-import or the plan JSON.
- Language and locale of the writer context (American English) is a Phase 2 contract field.
- `HEALTH_BRANDS` and the brand → profile map in `director/profiles.ts` remain code tables.
- `PHONE_UI` template contents.
- There is no UI to edit a brand's pronunciation.
- One voice retry on a measured failure remains (inside the budget guard).
- **ASSUMED:** a "Must not appear" line inside a text-to-image (Z-Image) positive prompt may draw the object. Z-Image has no wired negative, so this needs a visual test before trusting it.

## 9. Commits (local; nothing pushed)

| Commit | Content |
|---|---|
| `87324f5` | Phase 0 |
| `87f91cb` | A/B |
| `765cd4c` | C |
| `3aa1e3e` | D/E |
| `a19fb8a` | F |
| `8fee850` | G freshness |
| `dd469d8` | D14 |
| `c24153a` | D15 |
| `b113300` | H |
| `e068aa4` | negative dedupe |

This report and the doc updates are in the next commit.

## 10. Assets protected (VERIFIED)

- All 15 live `project.json` files match the Phase 0 backup SHA-256 sums byte for byte.
- No AI ledger file exists on D:, so no paid call went through the app.
- No ComfyUI recipe or graph was changed.
- No dependency was installed and no model was downloaded.
- The API key was never read or displayed.
- The D: scans were read-only, and the dry runs used a temp library.

## 11. Phase 2 readiness

Phase 1 leaves one prompt path (`enginePrompts`), one source-hash path, one approval gate and an honest provenance record. That is the base Phase 2 needs for the versioned production contract and for wardrobe and location references (PH1-001 and PH1-002).

Before Phase 2:
1. Your review of this report.
2. Your decision on PH1-003 (negative wiring, a topology change).
3. Re-approval of the images and clips that the automated reviewer had approved.
