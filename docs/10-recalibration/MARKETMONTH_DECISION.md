# MarketMonth vs AI Production Studio: decision memo

Date: 2026-12-02 (America/New_York). Scope: read-only review of both repos on Oscar's PC, the live MarketMonth content page `http://localhost:3500/content?atomId=atom_fe8d4d114954` (its `/api/brain/content-atom` and `/api/brain/content/production` responses), the short-video master prompt, and the Studio's Vitamin D projects. Nothing was generated, changed or paid for.

## Bottom line

**Option B.** Keep AI Production Studio as the one production app. Port MarketMonth's story layer into it as the Director: the master prompt, the labelled paste-block parser, the craft playbooks, the generated-versus-edited baseline and the on-screen-text renderer. Don't add video production to MarketMonth, and don't start a third system. The Studio already is the "new system built from what we learned". It's also where the C+ snippet came from.

Something to know before deciding: **MarketMonth's "Generated" mode is not an AI generator.** It's a fixed template that copies Content Atom fields into scenes:
- `specialist.ts` makes `s1_hook` at 3 s, `s2_context` at 8 s, and so on;
- the bundle records `provider: deterministic, model: none, youtube-short-template-v1`.

On atom_fe8d4d114954 the generated output was unusable:
- the title came out as "Practical questions about To mix creatine powder…";
- the hook was a strategy sentence, not a spoken line.

So all 8 scenes were redone by hand, as Vitamin D content on a creatine atom. Oscar is right that a generate feature is the lever. It just has to be built, as a real LLM Director step, and it belongs in the Studio.

## 1. MarketMonth: what's good and what's not

**Good. Worth porting or copying the pattern:**
- **Story intelligence.** The Content Atom v2 holds kernel, central claim, belief shift, payoff, claim ledger, evidence refs and Hooked-model strategy (`src/brain/atom/**`, ADR 0005). The craft rules are short and reusable: `src/brain/craft/hooked-playbook.ts`, `storytelling-playbook.ts`, `short-form-playbook.ts` and `craft-clause.ts`.
- **The master prompt.** `Desktop\Master Prompt Template short video.txt` is 41 k characters. It contains the hook engine, first-frame test, but/therefore story engine, visual-variety rules, the 30-point per-scene visual spec, a claim red-team and a 90/100 quality gate. In practice it's the best Director the project has, and it already outputs a machine-readable contract: SCENE / VISUAL PROMPT / NARRATION / ON-SCREEN TEXT / ASSET TYPE paste blocks.
- **Paste-block parsing.** `channels/youtube-short/parse-labeled-scene-prompt.ts` is a deterministic parser with 648 lines of tests. `ingest-scene-prompt.ts` adds an LLM repair fallback using a strict JSON schema.
- **Generated versus edited.** `durable-edits.ts` and `patch-durable-edits.ts` keep `generatedBaseline` separate from `durableEdits`. Regenerating keeps human edits, and each field can be reset to its generated value. This is exactly the pattern the Studio needs once a Director can regenerate the storyboard.
- **Stale-asset lineage.** `asset-stale-rules/**` and `scene-source-revision.ts`: when a prompt or narration changes, the image, voice or video made from it is marked stale.
- **On-screen text.** `content-studio/on-screen-text-spec.ts` (978 lines), `on-screen-text-layout.ts` and `render/adapters/build-title-ass.ts` give headline pairs, colour presets, appear and hide cues, and ASS/libass rendering. This is far better than the Studio's single `drawtext` style.
- **Voice direction.** `render/adapters/gemini-voice-generate.ts` builds a Gemini TTS prompt from voiceDirection plus a delimited script.
- **LLM client hardening.** `src/brain/llm/openai-client.ts` has retry, a circuit breaker, a concurrency semaphore and per-tenant token caps.

**Not good. Reasons not to make it the production home:**
- **Size and spread.** About 1,200 source files and about 133 k lines, 22 runtime dependencies (Auth.js, Neon/Drizzle, MCP SDK, Playwright, cheerio and more), 149 knowledge and governance docs, and an APS agent-process layer. It's a marketing OS (discovery, topics, calendar), and a film pipeline would get buried in it.
- **Uncommitted and stale.** The last commit is 2026-08-03 with 184 uncommitted changes. `CURRENT_STATE.md` was last verified 2026-07-30 and still says image and voice provider HTTP are "Mocked", which the code contradicts.
- **The scene model is wrong for film editing.** One scene is one narration line, one TTS clip, one visual and one per-scene composed MP4, and the scenes are then concatenated (`assemble-final-short/**`, `ffmpeg-concat-scenes.ts`). This bundle has 8 separate Gemini voice clips and every scene is 5 s. That rules out continuous dialogue, B-roll over speech, J/L cuts and many cuts from one clip. Those are the things Oscar asked for and the things that lifted the snippet to C+.
- **Cloud-first generation.** Gemini image, Veo (`veo-video-generate.ts`, with paid submission budgets) and a RunPod-hosted ComfyUI (`video-engines/comfy-h3/pod-control.ts`, `RUNPOD_*`, documented as Blocked). Nothing targets local ComfyUI on the 5090, Qwen 2511, LTX or the local actor library.
- **Not production storage.** Production bundles are JSON and dev-only (`bundle-store.ts`, per CURRENT_STATE), and render protection is process-local.
- **This atom in practice.** All 8 stills are `operator_import` (made outside), `visualPrompt` and `onScreenText` are empty in all 8 scenes, one Veo job failed, and `finalShort` is `stale`.

## 2. AI Production Studio: what's good and what's not

**Good:**
- **Small and readable.** About 190 files and about 11 k lines, 4 runtime dependencies (next, react, react-dom, zod), 32 test files.
- **Right data model.** One `project.json` per production (`src/lib/projects/schema.ts`): brief with claims, script lines, masters, shots (technique, camera, refs, imagePrompt and motionPrompt, candidates, takes, approvals, continuity) and a separate cut list with continuous audio placement. Field names already match MarketMonth's draft.
- **Local generation that works.** ComfyUI client and jobs (`lib/comfy/**`) and versioned, fingerprinted recipes (`recipes/`: Z-Image, the face-lock inpaint, Qwen 2511 reference, LTX talking/A2V/I2V). Preflight blocks unlicensed models, missing model files and a busy GPU (`lib/recipes/preflight.ts`).
- **Image-first storyboard.** Per-shot edit, regenerate, version compare and use (`app/projects/[id]/shots/[shotId]`, `lib/projects/edit-shot.ts`).
- **FFmpeg editor.** EDL, zoom and pan on stills, loudness and ffprobe validation (`lib/editor/**`), with MarketMonth's preflight patterns already re-implemented independently.
- **Storage split.** Drive roots are configurable, with C: for app and models and D: for the library (`lib/storage/roots.ts`).

**Not good. Some of this challenges our own earlier work:**
- **No story layer.** `lib/openai.ts` is a 4-line disabled flag. The Vitamin D storyboard (18 shots, 29 cuts) was written by an agent outside the app. It has no hook options, no red-team score, shots aren't traceable to claims, and it isn't reproducible. That's the root cause of the "storyboard not as strong" feedback.
- **Weak shot specs.** Prompts run 100 to 970 characters and don't follow the master prompt's 30-point visual spec. There are 5 talking shots of 5.5 to 9.9 s, all "locked off; edit adds a push", which is the same framing repeated, and `beat` is mostly empty.
- **Basic text overlay.** One drawtext style (`edit.textStyle`), with no headline hierarchy or timing cues.
- **Overlapping record types.** `scenes`, `ugc`, `productions` and `projects` all exist. `productions` (an edit manifest, render and final checks) overlaps `project.edit` and `project.renders`. The home page links to UGC, Actors and Health but not Projects.
- **No version control on the PC.** `C:\Projects\AI-Production-Studio` has no `.git`. History lives only in the box mirror (`/workspace/aps-gates/repo`, HEAD 659bb2a). That's a single point of failure.
- **No generated-versus-edited baseline and no stale cascade.** If a Director regenerates the storyboard today, it would overwrite Oscar's edits.

## 3. Capability table

| Capability | MarketMonth | Studio | Gap or action |
|---|---|---|---|
| Research, claims, Hooked strategy | Strong (atom, claim ledger, craft rules) | Brief.claims only | Port the rules and claim fields |
| Director/storyboard generation | Master prompt in ChatGPT, then manual paste; "Generated" = template | None (an agent wrote the JSON) | **Build in the Studio** |
| Paste-block ingest | Strong (deterministic parser + LLM repair) | None | Port the parser |
| Scene/shot model | Scene = line = clip, 5 s each | Shot plus cut list plus continuous audio | Keep the Studio's |
| Generated vs edited baseline | Yes | No | Port the pattern |
| Stale-asset lineage | Yes | Fingerprints only | Port the pattern |
| Image generation | Gemini cloud or import | Local Z-Image / Qwen 2511 / face-lock | Keep the Studio's |
| Talking performance / lip sync | Veo (cloud, paid) | LTX A2V local (the C+ result) | Keep the Studio's |
| Still B-roll motion | Veo or H3 per scene | FFmpeg zoom and pan | Keep the Studio's |
| Voice | Gemini TTS per scene with voiceDirection | Gemini/Qwen3 takes plus import, continuous | Studio, plus MarketMonth's voiceDirection prompt builder |
| On-screen text | Strong (ASS spec, headlines, cues) | Basic drawtext | **Port** |
| Assembly | Per-scene compose then concat | EDL, many cuts per clip, loudness | Keep the Studio's |
| Approvals/QC | Readiness checklist | Gate per asset plus owner checks | Keep the Studio's |
| Storage | Local media, dev JSON bundles, Neon | D: library plus project.json | Keep the Studio's |
| Codebase weight | ~133 k lines, 22 deps | ~11 k lines, 4 deps | Studio is easier to maintain |

## 4. Options

| | What it means | Effort | Risk |
|---|---|---|---|
| **A. Upgrade MarketMonth** | Add local ComfyUI recipes, actors, a shot/cut model, continuous audio and an EDL editor to the Short subsystem | 4–8 weeks. It means rewriting the scene-coupled model across about 20 k Short-subsystem lines and about 6 k lines of tests that encode it | High. Heavy governance, an uncommitted tree, a stale state doc, cloud-first assumptions, and regressions to the marketing OS |
| **B. Port MarketMonth's story layer into the Studio** | Director import, then Director generate, plus OST, baseline and stale patterns. MarketMonth stays the marketing brain and can later hand an approved atom to the Studio as a brief | About 2 weeks for everything below. The first useful piece (paste import) takes 2–3 days | Low to medium. Adds an `openai` dependency and a few cents per storyboard. It means relaxing the "no extra intelligence yet" rule, which is now justified: the pipeline is proven at C+ and the storyboard is the weakest link |
| **C. Third new system** | Start again and combine both | 4–6 weeks just to reach today's Studio | High. A third codebase and repeated work. In substance it's the same as B, only slower |

## 5. Recommendation and first steps

Choose **B**. The Studio has the right production model (shot plus cut plus continuous audio, local recipes, image-first approval). The C+ came from that model, and it's 12 times smaller. MarketMonth's value is its story intelligence, which is mostly prompts, schemas and small pure functions. Those port cleanly and need neither Neon, Auth nor the APS layer. MarketMonth stays read-only and keeps being the marketing OS.

1. **Safety first (½ day).** Put `C:\Projects\AI-Production-Studio` under git on the PC from the box history, and push to a private remote if Oscar wants one. Freeze `productions` and `ugc` as legacy paths behind Projects, and link Projects from the home page.
2. **Director import (2–3 days, no LLM cost).** Add a "Studio paste block" to the master prompt: SHOT, TECHNIQUE, DURATION, CAMERA, LINES (narration and voice direction), IMAGE PROMPT, MOTION, ON-SCREEN TEXT, REFS, plus the Phase 1 claims and hooks. Port `parse-labeled-scene-prompt.ts` with its tests, so that pasting into the Story tab builds the brief, claims, script lines and shots. ChatGPT stays the Director, but the result is stored, reproducible and editable in the app.
3. **Generated baseline and stale lineage (2 days).** Each shot keeps a `generated` copy beside Oscar's edits, with per-field reset. Editing a prompt marks its candidate images and clips stale. Copy the pattern of MarketMonth's `durable-edits.ts` and `asset-stale-rules`.
4. **"Generate storyboard" button (3–5 days).** One structured-output LLM call: the master prompt as the system prompt, plus the brief, approved claims, and the actor and master catalogue. It returns the same schema as step 2. A second pass runs the red-team quality gate and a 90/100 score, with issues shown per shot. The draft is stored as `generated`, pending approval, and gated by the existing `STUDIO_OPENAI_ENABLED`. Reuse the retry and budget patterns from MarketMonth's `openai-client.ts`, re-implemented without depending on MarketMonth.
5. **On-screen text port (2–4 days), then Vitamin D v2.** Port `on-screen-text-spec.ts` and `build-title-ass.ts` into `lib/editor`. Then regenerate the Vitamin D storyboard through steps 2 and 4, review the images, and produce the opening again to compare with the C+.

## 6. How to make the storyboard stronger

- **Generate 3 hooks and pick one.** Use the master prompt's hook engine and first-frame test. The opening frame should show the conflict, such as her by a sunny window with a "making vitamin D?" look, not just a face.
- **Use the Hooked model on purpose. The guessing game already fits it.**
  - Trigger: an internal itch ("I sit by the window, so I'm fine").
  - Action: the viewer guesses yes or no, prompted by a 1 s card.
  - Variable reward: a surprising reveal each round, with an on-screen score ("1/3").
  - Investment: "How many did you get? Comment your score", then a loop back to the window.
- **But/therefore links.** Each round's reveal sets up the next question, so it doesn't read as three separate quiz items.
- **More visual variety.** No two adjacent cuts share a setup or shot size. Keep her talking shots under about 3 s on screen, and cover the rest of each line with B-roll or graphics while her audio continues (J/L cuts). Use fewer presenter setups with more reaction inserts.
- **A full spec on every shot.** Generate all 30 points of the master prompt's visual spec (lighting direction, lens, focal priority, text-safe area, connection to the previous shot, must-keep and must-not-appear). Fill `beat`, `continuity.prevShotId` and `nextShotId`.
- **Claims tied to shots.** Every factual line links to `brief.claims[i]` with its source. The red-team step blocks any unverified claim.
- **Score before images.** The storyboard has to reach 90/100 on the master prompt's gate before any GPU time is spent. That's the cheapest place to improve quality.
