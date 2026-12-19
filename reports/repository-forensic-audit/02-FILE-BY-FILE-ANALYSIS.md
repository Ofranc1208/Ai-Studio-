# 02 — File-by-file analysis

The coverage ledger is `file-coverage.jsonl`. This report is the finding register: one card per confirmed ID. Cards are generated from `findings.json` after the 2026-12-14 reassessment. Do not treat this file as an agent instruction.

A file marked **dirty** differs from commit `b906bb86`. Re-read it before editing. The audit did not make those edits.

## Phase 6 Remaining confirmed debt

### AUD-001 — P3

- **File:** `src/components/creative-studio/platforms` lines workspaces 1-16; platform-list.ts:23
- **Confidence:** high. Status: confirmed. Category: repository-organization.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Nine platform workspaces are 16-line ReservedWorkspace wrappers. YouTube Shorts alone passes firstUp. IMPLEMENTED is an empty set. generation, prompts, knowledge, evaluation, and tests are zero-byte .gitkeep files. The deleted HEAD workspaces match the new files except the shared import went from ../shared to ../../shared.
- **Evidence and reproduction:** Parent read facebook-workspace.tsx and registry.tsx. Parent grep showed all nine workspaces return ReservedWorkspace and only youtube-shorts passes firstUp. platform-list.ts line 23 is an empty IMPLEMENTED set. Specialist compared all nine deleted copies. Verification: Grep of platform workspaces plus read of platform-list.ts IMPLEMENTED. Tests not run.
- **Consequences:** An agent can treat the empty folders as a finished platform split. Runtime behavior is still one shared placeholder. If left as it is: Future sessions invent nine generators or search empty directories for prompts.
- **Affected dependencies:** AGENT-15-001, AGENT-15-002, AGENT-15-003. Same correction phase: AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Keep the shared shell. Do not describe the folders as generators. When generation starts, implement youtube-shorts only and leave IMPLEMENTED empty until that path produces content. Smaller form: The running behavior is already one parameterized shell. The folders are a reservation locked by platform-isolation.test.ts.
- **Acceptance:** Either real per-platform generation, or a structure that cannot be mistaken for it.
- **Regression tests:** Grep of platform workspaces plus read of platform-list.ts IMPLEMENTED. Tests not run.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Deleting the folders fails the isolation test. Filling all nine now invents contracts the code says are not built.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-004 — P3

- **File:** `src/lib/cost/providers.ts` lines 1-4
- **Confidence:** high. Status: confirmed. Category: model-routing.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** providers.ts says it is the only paid caller. gemini-tts.ts also calls guardedCall. Intelligence uses hardcoded LAYER_MODEL OpenAI ids and openAiStructured. Still and identity checks call openAiResponse directly. A priced Director model can still be changed with STUDIO_DIRECTOR_*_MODEL. The project cap is .
- **Evidence and reproduction:** Parent read models.ts lines 17-61, ledger.ts lines 22-23, providers.ts lines 1-4, and paid-calls.test.ts GUARDED set (providers.ts and gemini-tts.ts). Specialist read the ten assigned routing files. Verification: Static read. No model call. No .env read.
- **Consequences:** Replacing the intelligence or vision provider requires edits outside providers.ts. The header will send an agent to the wrong file. If left as it is: The next provider change updates routing.ts and leaves intelligence and vision on OpenAI, or turns vision off, with no compile error.
- **Affected dependencies:** AGENT-11-001, AGENT-11-002, AGENT-11-003. Same correction phase: AUD-001, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Correct the header so it names gemini-tts.ts. Keep intelligence and vision on OpenAI until a second structured or image provider is actually required. Change an intelligence id only in LAYER_MODEL and the price table together. Smaller form: Do not add a Gemini structured path. Change Director models only through existing env vars when the id is already priced.
- **Acceptance:** A provider swap would be confined to an adapter plus a price row. The file header would name every paid HTTP module.
- **Regression tests:** Static read. No model call. No .env read.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A new vision or structured client changes what leaves the machine and how JSON is enforced. Not required to keep the current providers.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-007 — P2

- **File:** `src/app/projects/[id]/story/page.tsx` lines 28-74
- **Confidence:** high. Status: confirmed. Category: project-writers.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The story page comment says Director paste, claims, and JSON live under Advanced. The same page still mounts DirectorPaste, IntelligencePanel, and a JSON PUT PlanEditor. The advanced page mounts DirectorPaste, PlanEditor, and render buttons again.
- **Evidence and reproduction:** Parent read story/page.tsx lines 28-74 and grepped advanced/page.tsx for DirectorPaste, PlanEditor, and /render. The specialist claim that talking clips are planned twice was not re-read. Verification: List POST targets on the story, advanced, production, and render pages after the change.
- **Consequences:** A gate or recipe fix can land on one screen and not the other. The JSON PUT can write fields the structured editors do not show. If left as it is: Two product surfaces drift.
- **Affected dependencies:** AGENT-01-003. Same correction phase: AUD-001, AUD-004, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Keep one plan merge. Remove duplicate generate and render controls from the advanced page, or make that page the only surface and delete the copies. Smaller form: Leave the JSON editor and delete the render button row from the advanced page.
- **Acceptance:** One plan-merge path. Generate and render controls on the guided pages that own those steps.
- **Regression tests:** List POST targets on the story, advanced, production, and render pages after the change.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The all-in-one page loses duplicate buttons. The APIs stay. No data migration.
- **Owner approval required:** no. Breaking change justified: false. Disposition: CONSOLIDATE.

### AUD-013 — P2

- **File:** `src/lib/voices/approval.ts` lines 16-19
- **Confidence:** high. Status: confirmed. Category: voice-identity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A designed-voice profile pin hashes the sha256 string stored on the profile. It does not hash the reference WAV again. Take checks re-hash the spoken file.
- **Evidence and reproduction:** Parent read voiceProfilePin. It uses voice.reference.sha256. The specialist's claim that no later path re-hashes the file was not separately proven. Verification: A unit test with two buffers. Do not run TTS.
- **Consequences:** Replacing the reference WAV can leave an approved profile pin unchanged while later clones use the new bytes. Take approval still requires a listen. If left as it is: An approved designed profile can clone a different file than the one that was approved.
- **Affected dependencies:** AGENT-19-001. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Hash the reference file before synthesize and throw if it differs from the stored hash. Do not change the pin formula. Smaller form: Compare hashes at the start of the designed-voice synthesize function.
- **Acceptance:** Synthesis should refuse when the reference file bytes no longer match the stored hash.
- **Regression tests:** A unit test with two buffers. Do not run TTS.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A mismatched file stops generation until the reference is set again. Profiles with no reference are unchanged.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-015 — P3

- **File:** `src/lib/brands/business-knowledge/parse.ts` lines 6
- **Confidence:** high. Status: confirmed. Category: coupling.
- **Baseline:** File differs from b906bb86.
- **Root cause:** parse.ts imports mdSection from director/profiles.ts. profiles.ts loads the business-knowledge barrel. That is a real import cycle between brand parsing and Director profiles.
- **Evidence and reproduction:** Parent read the import in parse.ts line 6 and the export of mdSection in profiles.ts. The regex import graph had already shown this cycle. Verification: Typecheck. No model call.
- **Consequences:** Brand research loads Director profile code. A change to profile loading can break parsing, and the cycle is easy to widen. If left as it is: The cycle stays. It is not a runtime crash by itself.
- **Affected dependencies:** AGENT-03. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Move mdSection to a small helper. Re-export it from profiles.ts so current callers keep working. Smaller form: Leave the cycle and do not add more imports across it.
- **Acceptance:** A markdown-section helper should not pull the Director profile loader into brand parsing.
- **Regression tests:** Typecheck. No model call.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Import path change. profiles.test.ts and business-knowledge tests should still pass.
- **Owner approval required:** no. Breaking change justified: false. Disposition: REFACTOR.

### AUD-017 — P4

- **File:** `flow.forensic.ts` lines 1
- **Confidence:** high. Status: confirmed. Category: dead-code.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** flow.forensic.ts, vitest.forensic.config.mts, scripts/probe-zynava-html.mjs, and the root STORY_PIPELINE_FINDINGS note are untracked. package.json does not name them. npm test includes only src/**/*.test.ts.
- **Evidence and reproduction:** package.json scripts do not mention these files. They were untracked at the baseline. The GPU lock probe and the acceptance runner were reported in use and were not classified as dead. Verification: git status still shows them untracked. npm test does not load them.
- **Consequences:** eslint . will scan the forensic script. A commit would add a second copy of an investigation harness. If left as it is: The files remain untracked. They are not in the running app.
- **Affected dependencies:** AGENT-04. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Do not commit those four files. Keep the checkpoint copy of the story-pipeline note. Do not delete gpu-lock.probe.ts. Smaller form: Leave them untracked and add the forensic names to the local ignore list if eslint noise matters.
- **Acceptance:** Scratch probes stay out of the application tree that agents and eslint will treat as product code.
- **Regression tests:** git status still shows them untracked. npm test does not load them.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Deleting them loses the local scratch copies. Do not delete them during this audit.
- **Owner approval required:** no. Breaking change justified: false. Disposition: REMOVE.

### AUD-020 — P3

- **File:** `src/lib/http/responses.ts` lines 7-14
- **Confidence:** high. Status: confirmed. Category: api.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** errorResponse uses the caller fallback for every StudioError that is not validation or license. Project GET uses 404 as that fallback, so a corrupt project.json is reported as missing.
- **Evidence and reproduction:** Parent read errorResponse and the project GET catch. Verification: Point a fixture read at invalid JSON and expect a non-404 status.
- **Consequences:** A bad file looks like the project does not exist. If left as it is: The owner can be told a project is gone when the file is unreadable.
- **Affected dependencies:** AGENT-06. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Map a parse failure to 500 and a missing file to 404. Smaller form: Keep the helper, and stop passing 404 as the fallback for reads that can also fail validation of file contents.
- **Acceptance:** A missing record and a record that cannot be parsed should not share one status.
- **Regression tests:** Point a fixture read at invalid JSON and expect a non-404 status.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Clients that treated every failure as 404 need to handle 500.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-021 — P3

- **File:** `src/lib/http/responses.ts` lines 45-58
- **Confidence:** high. Status: confirmed. Category: performance.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** fileResponse reads the whole file into memory, then slices a byte range.
- **Evidence and reproduction:** Parent read fileResponse. readFile is called before the range is applied. Verification: A unit test with a temp file and a Range header. Do not serve a production asset.
- **Consequences:** Seeking in a long local video loads the whole file. If left as it is: Large local previews use more memory than the range asked for.
- **Affected dependencies:** AGENT-06. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Read the requested range from the file. Smaller form: Leave full-file reads for images and apply the range read only to video and audio.
- **Acceptance:** A range request should read the requested span.
- **Regression tests:** A unit test with a temp file and a Range header. Do not serve a production asset.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A bad range parser could return the wrong span. The existing 416 path should stay.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-030 — P3

- **File:** `src/app/api/stories/route.ts` lines 16-18
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Listing stories imports the Godnose story unless the query says not to. The home page does the same import during render and hides a failure.
- **Evidence and reproduction:** Parent read the stories GET and page.tsx. Both call ensureGodnoseStoryImported. Verification: GET /api/stories?importGodnose=0 should not create the story. Do not delete an existing library story.
- **Consequences:** Opening the app or listing stories can write a story file as a side effect of a read. If left as it is: A failed import is hidden on the home page, and a list request still writes.
- **Affected dependencies:** AGENT-06. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Import that story from an explicit action, not from page render or list. Smaller form: Keep the import function and call it only from a button or a one-time script.
- **Acceptance:** A read should not create a library record.
- **Regression tests:** GET /api/stories?importGodnose=0 should not create the story. Do not delete an existing library story.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A fresh library will not contain that story until something imports it on purpose.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-031 — P3

- **File:** `src/components/start-project.tsx` lines 128-146
- **Confidence:** high. Status: confirmed. Category: state.
- **Baseline:** File differs from b906bb86.
- **Root cause:** The story autosave snapshot includes the current stage tab. snapshotToPatch writes that stage onto the saved story.
- **Evidence and reproduction:** Parent read the snapshot and snapshotToPatch. The effect depends on the snapshot. Verification: Change tabs in a fixture and expect the saved story stage to stay put.
- **Consequences:** Changing tabs schedules a story-library write. If left as it is: Every tab change can write the story file.
- **Affected dependencies:** AGENT-07. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Keep stage in the component and out of the saved snapshot. Smaller form: Stop copying stage in snapshotToPatch.
- **Acceptance:** Switching a presentation tab should not rewrite the story record.
- **Regression tests:** Change tabs in a fixture and expect the saved story stage to stay put.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A refresh would no longer reopen the last tab unless that preference is stored somewhere else.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-035 — P3

- **File:** `src/app/projects/[id]/story/page.tsx` lines 63
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The story page shows a claim as verified from the boolean alone. The render gate requires verified and provenance owner. The schema allows verified true with provenance proposed.
- **Evidence and reproduction:** Parent read the story page chip, claimChecks, and the claim schema. The render gate already refuses a verified claim that lacks owner provenance. Verification: A fixture claim with verified true and provenance proposed should not render as verified.
- **Consequences:** The page can show a claim as verified when the final render will still refuse it. If left as it is: The owner can believe a proposed claim is cleared.
- **Affected dependencies:** AGENT-05. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Show verified only when provenance is owner. Smaller form: Display the provenance next to the chip.
- **Acceptance:** The page should use the same rule as the render gate.
- **Regression tests:** A fixture claim with verified true and provenance proposed should not render as verified.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Claims that were verified without provenance will start showing as not cleared. That matches the render gate.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-039 — P3

- **File:** `scripts/blender-compare.ts` lines 32
- **Confidence:** high. Status: confirmed. Category: tooling.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The compare script reads blender/out/living-room_wide_day-window.png. The set runner writes living-room_{width}x{height}_{camera}_{light}.png. Nothing under src imports the Blender scripts.
- **Evidence and reproduction:** Parent read both files. run_set.py line 48 builds the sized name. A search of src for a Blender import found none. The camera-aim arithmetic was not recomputed. Verification: Compare the two filename strings. Do not launch Blender or ComfyUI.
- **Consequences:** The compare script cannot open the still the runner produces. Blender is not on the production path. If left as it is: The compare script fails when it looks for a still. The studio generation path does not call it.
- **Affected dependencies:** AGENT-18. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Point the compare script at the sized filename, or have the runner also write the unsized name. Do not add a Blender service to the app. Smaller form: Change the one read path to include the resolution.
- **Acceptance:** The compare script should read the filename the runner writes.
- **Regression tests:** Compare the two filename strings. Do not launch Blender or ComfyUI.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A filename change in one script. No production data moves.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-041 — P3

- **File:** `scripts/scenes-bg/cinema_pro.py` lines 2
- **Confidence:** high. Status: confirmed. Category: reproducibility.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** cinema_pro.py imports cinema, and cinema.py is not in the tree. pro_queue.ps1 changes to a Temp folder and runs the runner from there. profiles_pro.py would rewrite location.json, keeping the old display name and elements, but it cannot start while that import is missing. The scripts hardcode the D: scenes-bg root.
- **Evidence and reproduction:** Parent confirmed cinema.py is absent. Parent read the import, pro_queue.ps1, and the location.json write in profiles_pro.py. Nothing was launched. Verification: Confirm cinema.py is still absent and pro_queue.ps1 still cds to Temp. Do not generate plates.
- **Consequences:** The committed scene-background pipeline cannot be started as it is stored. If left as it is: Someone can treat the folder as the way to rebuild location plates.
- **Affected dependencies:** AGENT-10. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Mark the folder as a historical local run, or point it at STUDIO_LIBRARY_ROOT and stop depending on the missing module. Smaller form: Add a one-line comment that these scripts do not run from the repo, and leave them unused.
- **Acceptance:** A committed pipeline should run from the repo using the studio library root, or it should be labeled as a one-time local note.
- **Regression tests:** Confirm cinema.py is still absent and pro_queue.ps1 still cds to Temp. Do not generate plates.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Restoring cinema.py would also restore a writer that replaces location.json. Do not restore it just to make the import succeed.
- **Owner approval required:** no. Breaking change justified: false. Disposition: REMOVE.

### AUD-042 — P2

- **File:** `scripts/creative-mission-compare.mjs` lines 10-16
- **Confidence:** high. Status: confirmed. Category: cost.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The compare script and the mission acceptance script call OpenAI when OPENAI_API_KEY is set. They do not check STUDIO_OPENAI_ENABLED. The compare script stops after 12 calls and has no dollar stop.
- **Evidence and reproduction:** Parent read the compare script through the request and the acceptance script's key check. Neither file was executed. No key was read. Verification: Run with the enable flag unset and a dummy key and expect an immediate throw. Do not call the API.
- **Consequences:** A shell that has the key and not the enable flag can still spend on these two scripts. If left as it is: The application switch does not cover these two scripts.
- **Affected dependencies:** AGENT-10. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Refuse to run unless STUDIO_OPENAI_ENABLED is true. Keep the call cap. Smaller form: Add the enable check next to the existing key check.
- **Acceptance:** A paid call should require the same enable flag the application uses.
- **Regression tests:** Run with the enable flag unset and a dummy key and expect an immediate throw. Do not call the API.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** An owner run must set the enable flag as well as the key.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-044 — P2

- **File:** `docs/07-research/hannah_s01_v6_k2x_face_compare.png` lines 1
- **Confidence:** high. Status: confirmed. Category: privacy.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A PNG whose name says face_compare is in the committed tree at docs/07-research. The image was not opened.
- **Evidence and reproduction:** git cat-file -e HEAD:docs/07-research/hannah_s01_v6_k2x_face_compare.png succeeded. The bytes were not read. Verification: Confirm the path is still tracked. Do not open the image.
- **Consequences:** The still is part of the clone. If left as it is: Every clone contains the still.
- **Affected dependencies:** AGENT-10. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Leave the blob until the owner decides to remove it from the tree. Do not copy it into audit reports. Smaller form: Stop adding new face stills under docs. Do not delete this one during the investigation.
- **Acceptance:** Face photos stay out of the repository.
- **Regression tests:** Confirm the path is still tracked. Do not open the image.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Removing a tracked file needs the owner's decision. History may still contain the blob.
- **Owner approval required:** yes. Breaking change justified: false. Disposition: INVESTIGATE.

### AUD-049 — P3

- **File:** `src/lib/storage/roots.ts` lines 71
- **Confidence:** high. Status: confirmed. Category: worktree.
- **Baseline:** File differs from b906bb86.
- **Root cause:** storiesRoot() is in the working copy and is not in HEAD. The story store and the story routes use it. They are part of the uncommitted work.
- **Evidence and reproduction:** git grep of storiesRoot in HEAD roots.ts found no match. Parent had already read storiesRoot and the story store. No story body was opened. Verification: git grep storiesRoot HEAD -- src/lib/storage/roots.ts still finds nothing.
- **Consequences:** The running app can save stories through a path the last commit does not contain. If left as it is: A later cleanup that restores HEAD would remove the story root.
- **Affected dependencies:** AGENT-08. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** Keep this uncommitted work. Do not revert roots.ts or the story files to make the tree match HEAD. Smaller form: Record the story feature as uncommitted and leave it until the owner commits it.
- **Acceptance:** The story path should stay with the story feature. A reset of the working copy would drop both.
- **Regression tests:** git grep storiesRoot HEAD -- src/lib/storage/roots.ts still finds nothing.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** There is nothing to change in this investigation.
- **Owner approval required:** no. Breaking change justified: false. Disposition: PRESERVE.

### AUD-050 — P2

- **File:** `src/components/draft-video.tsx` lines 18-22, 44-46
- **Confidence:** high. Status: confirmed. Category: generation-feedback.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The draft status poll turns a failed fetch or a non-JSON body into an empty object and stores job as null. It does not read the response status. Stop posts a cancel and does not read the response. Start does show an HTTP error.
- **Evidence and reproduction:** Parent read draft-video.tsx lines 18-46. poll uses fetch().then(r => r.json()).catch(() => ({})), then setJob(j.job ?? null). cancel awaits fetch and then calls poll. Verification: A fixture status route that returns 500 or a non-JSON body should leave the previous job visible and set the error. Do not start a GPU draft.
- **Consequences:** A failed poll removes the in-progress job, which hides Stop and shows Draft my video again. The owner is not told the status read failed. If left as it is: A dropped status read looks like no draft is running.
- **Affected dependencies:** RESUME-COMP-001. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-051, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** If the status response is not ok or not JSON, set the error and leave the last job in place. Have Stop set the error when the cancel response is not ok. Smaller form: Set the error in the poll catch and do not call setJob(null) there.
- **Acceptance:** A failed status read should stay on the error line and should not clear a job that is already on screen. Stop should report a failed cancel.
- **Regression tests:** A fixture status route that returns 500 or a non-JSON body should leave the previous job visible and set the error. Do not start a GPU draft.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A real empty job still shows as no draft. Only the failure path changes.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-051 — P3

- **File:** `src/components/director-paste.tsx` lines 27, 44, 80
- **Confidence:** high. Status: confirmed. Category: generation-feedback.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** projectId is parsed from the endpoint. Generate draft is disabled only when that parse fails and the subject is shorter than three characters. The POST body is JSON.stringify({ subject, facts, projectId }). A missing id is omitted. The component does not set its own error for that case. Copy prompt sends the same body.
- **Evidence and reproduction:** Parent read director-paste.tsx lines 27, 41-47, and 80. The button condition is busy || (!projectId && subject.trim().length < 3). Verification: Render the component with mode update and an endpoint that does not match. The click should not fetch. Do not call the Director.
- **Consequences:** An update panel whose endpoint does not match the project path can send a Director request with no project id. Create mode can still draft from a subject of three or more characters. If left as it is: A mis-wired update panel spends a Director call without a project.
- **Affected dependencies:** RESUME-COMP-002. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-052, AUD-053, AUD-054, AUD-066.
- **Correction:** In update mode, return before fetch when the id did not parse, and say the id is missing. Keep the three-character rule for create mode. Smaller form: Disable Generate draft and Copy whenever projectId is missing, including create mode.
- **Acceptance:** Update mode should refuse to generate or copy a prompt when the endpoint has no project id.
- **Regression tests:** Render the component with mode update and an endpoint that does not match. The click should not fetch. Do not call the Director.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Create mode that already drafts from a subject keeps working if the mode check stays.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-052 — P3

- **File:** `src/components/actor-actions.tsx` lines 16-25; voice-actions.tsx 15-24; story-editor.tsx 44-48
- **Confidence:** high. Status: confirmed. Category: generation-feedback.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Portrait generate, voice generate, and the story writer set a busy flag, then await fetch and res.json() with no catch around the fetch. A thrown fetch never clears the busy flag. A JSON error body does clear it and shows the error. The story writer also leaves the green 'Writing your story' message in place when fetch throws.
- **Evidence and reproduction:** Parent read actor-actions.tsx 16-25, voice-actions.tsx 15-24, and story-editor.tsx 41-50. setPending(false) and setBusy(null) sit after the await. story-editor catches res.json() only. Verification: A test that rejects fetch should end with pending false and an error string. Do not generate a portrait or call the writer.
- **Consequences:** After a dropped connection the portrait button stays on Working, speech stays on Generating, and the story page still says the writer is running. If left as it is: A network failure looks like a job that is still running.
- **Affected dependencies:** RESUME-COMP-003, RESUME-COMP-004. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-053, AUD-054, AUD-066.
- **Correction:** Clear the busy flag in finally and set the error in catch. The talking-clip form already does this. Smaller form: Add one catch on each of the three functions. Do not change the JSON error path.
- **Acceptance:** A dropped portrait, speech, or writer request returns the button to idle and shows an error.
- **Regression tests:** A test that rejects fetch should end with pending false and an error string. Do not generate a portrait or call the writer.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The success path and the JSON error path stay the same.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-053 — P2

- **File:** `src/components/intelligence-panel.tsx` lines 43-63
- **Confidence:** high. Status: confirmed. Category: generation-feedback.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** post() awaits fetch and r.json() inside try/finally and has no catch. A thrown fetch or a non-JSON body clears the spinner in finally and rejects. run() does not catch that rejection. The paid-run confirm dialog has already been accepted. setErr runs only for a JSON error response.
- **Evidence and reproduction:** Parent read intelligence-panel.tsx lines 43-63. finally always setBusy(null). run() calls post() and only calls load() when post returns a falsy value. Verification: A rejected fetch after confirm should set the error and clear busy. Do not call OpenAI.
- **Consequences:** After the owner confirms the spend, a dropped request ends with no error and an idle panel. If left as it is: A paid click can fail with no message after the confirm.
- **Affected dependencies:** RESUME-COMP-005. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-054, AUD-066.
- **Correction:** Catch inside post(), setErr, and return null so run() reloads instead of rejecting. Smaller form: Wrap the post() call in run() with the same catch.
- **Acceptance:** A dropped or non-JSON intelligence request, including one the owner just confirmed as paid, is written into the panel error.
- **Regression tests:** A rejected fetch after confirm should set the error and clear busy. Do not call OpenAI.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** JSON error responses already set the error. The new catch covers the throw path only.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-054 — P3

- **File:** `src/components/made-with.tsx` lines 67-71, 98
- **Confidence:** high. Status: confirmed. Category: generation-feedback.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A provenance response whose found field is not true is stored as none, and the catch path stores 'Could not read the generation record.' The visible sentence is always 'No recorded graph (made before recording)'. The stored reason is only the title tooltip.
- **Evidence and reproduction:** Parent read made-with.tsx lines 67-71 and 98. The none branch returns that sentence with title={state.reason}. Verification: A 500 from /api/provenance should not render the made-before-recording sentence as the only text. Do not open a D: asset.
- **Consequences:** A lookup failure looks like an older asset that has no graph. The reason is off the page unless the owner hovers. If left as it is: The owner can treat a failed provenance read as an old asset.
- **Affected dependencies:** RESUME-COMP-006. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-066.
- **Correction:** Show the stored reason as the visible sentence when it is present. Keep the made-before-recording wording when the reason says the graph was not recorded. Smaller form: Show state.reason under the existing sentence.
- **Acceptance:** A failed read shows that failure. The made-before-recording sentence is for a record that is actually absent.
- **Regression tests:** A 500 from /api/provenance should not render the made-before-recording sentence as the only text. Do not open a D: asset.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A genuinely missing graph still uses the current sentence when the reason says so.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-066 — P3

- **File:** `src/lib/projects/dialogue.ts` lines 215
- **Confidence:** high. Status: confirmed. Category: edit.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** voiceFirstCuts rebuilds the cut list and sets edit.audio to an empty array. shots.ts says extra edit.audio entries are ambience beds beside the dialogue.
- **Evidence and reproduction:** Parent read dialogue.ts line 215 and shots.ts lines 35-40. Verification: A fixture project with one ambience entry should still have it after voiceFirstCuts. Do not render.
- **Consequences:** A voice-first rebuild drops ambience beds that were placed on the timeline. If left as it is: A refit of the cut list silently removes a bed.
- **Affected dependencies:** RP-06. Same correction phase: AUD-001, AUD-004, AUD-007, AUD-013, AUD-015, AUD-017, AUD-020, AUD-021, AUD-030, AUD-031, AUD-035, AUD-039, AUD-041, AUD-042, AUD-044, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054.
- **Correction:** Copy forward edit.audio entries that are not the dialogue being rebuilt. Smaller form: Leave the clear, and name it in the function comment so the owner expects the beds to go.
- **Acceptance:** Rebuilding the cuts should keep ambience beds, or the rebuild should say it clears them.
- **Regression tests:** A fixture project with one ambience entry should still have it after voiceFirstCuts. Do not render.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A bed that was meant to be cleared by the rebuild would remain.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

## Phase 3 Keep evidence labels and prompt rules on the same facts

### AUD-002 — P2

- **File:** `src/lib/actors/angles.ts` lines 27-37, 56-62, 86
- **Confidence:** high. Status: confirmed. Category: actor-identity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Identity KEEP requires the same clothing. Full-body prompts add plain trousers and simple shoes. angleStatus marks an angle stale only when the master portrait hash changes. outfitSha256 is written null unless a caller overrides it.
- **Evidence and reproduction:** Parent read angles.ts lines 27-37 and 56-62 and 86. wardrobe/schema.ts line 8 says an outfit is not owned by an actor. locations/store.ts lines 8-9 store locations under scenes-bg. Verification: Read the prompt constants and angleStatus. Do not generate images.
- **Consequences:** A wardrobe-board change leaves the approved turnaround wearing the portrait clothes. Replacing the master, including to change clothes, invalidates all eight angles. If left as it is: Shots that use turnaround angles disagree with the wardrobe lock.
- **Affected dependencies:** AGENT-16-002. Same correction phase: AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Remove clothing from the identity KEEP line and stop adding trousers in the full-body prompts. Keep the master-hash stale gate. Smaller form: Leave the prompts and document that approved full-body angles show the portrait outfit, not the wardrobe library.
- **Acceptance:** Turnaround angles would preserve face and body. Clothing would come from the wardrobe record. A clothes-only change would not force every approved angle to be regenerated, and a portrait change still would.
- **Regression tests:** Read the prompt constants and angleStatus. Do not generate images.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Regenerating angles after the prompt change invalidates existing angle approvals on purpose. No schema change.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-003 — P2

- **File:** `src/lib/actors/generate-pack.ts` lines 50
- **Confidence:** high. Status: confirmed. Category: actor-wardrobe.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** generate-pack.ts writes outfitSha256 null. looks.ts treats a missing outfit hash as unpinned and refuses it as an approved reference. generateActorLook in continue.ts skips an unpinned look unless force is true, so the pack-tile writer blocks the writer that would pin the wardrobe board.
- **Evidence and reproduction:** Parent read generate-pack.ts line 50, looks.ts lines 9-19, and continue.ts lines 150-181. Line 161 skips when state is unpinned and force is false. Line 181 passes outfitSha256. Verification: looks.test.ts already expects a null outfit hash to be unpinned. Dry-run only. No GPU.
- **Consequences:** Cast can show a fitted look that production will not accept. A replaced wardrobe board does not refresh an unpinned tile. If left as it is: Corrected wardrobe boards never reach actors who already have an unpinned tile.
- **Affected dependencies:** AGENT-16-003. Same correction phase: AUD-002, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Stop writing a current outfit tile with a null outfit hash. Route outfit packs through generateActorLook, or pass force for unpinned outfit ids. Smaller form: Pass force for unpinned outfit ids inside generateActorLook and leave expression and performance packs on generatePackTile.
- **Acceptance:** One outfit writer would store the board hash and rebuild the actor look when that hash or the master hash changes.
- **Regression tests:** looks.test.ts already expects a null outfit hash to be unpinned. Dry-run only. No GPU.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The next look run writes a new pending pack version. It does not delete the wardrobe board or the master.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-008 — P2

- **File:** `docs/reference/WRITER_PACK.md` lines 67-71
- **Confidence:** high. Status: confirmed. Category: prompts.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Section 9 tells an LTX motion prompt to include spoken words in quotation marks. The render compiler drops quoted dialogue. The same section requires an image ending that uses the word cinematic and then says to prefer not using that word.
- **Evidence and reproduction:** Parent read WRITER_PACK.md lines 65-71. compiler.ts lines 46 and 72 drop quoted dialogue. compiler.test.ts expects a quoted line to be removed. Verification: Run the existing motionWithoutText tests. Do not call a model.
- **Consequences:** The writer is told to put the spoken line in the motion prompt. The compiler removes it. If left as it is: Talking-clip drafts and rendered motion text disagree.
- **Affected dependencies:** AGENT-12-001, AGENT-12-002. Same correction phase: AUD-002, AUD-003, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Delete the quotation-mark sentence from the LTX rule. Leave the compiler as the enforcer. Make the cinematic ending and the banned-word rule agree. Smaller form: Change only the LTX bullet.
- **Acceptance:** One motion contract, with a speaking direction and no quoted line. One rule about the word cinematic.
- **Regression tests:** Run the existing motionWithoutText tests. Do not call a model.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** New drafts change. Saved motion prompts do not.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-009 — P2

- **File:** `src/lib/director/profiles.ts` lines 30-45
- **Confidence:** high. Status: confirmed. Category: prompts.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** PROFILES.md says health rules apply to HEALTH_BRANDS in profiles.ts. That list does not exist. healthRulesApply ignores brandId and matches a regex that includes sleep, energy, pain, diet, and weight.
- **Evidence and reproduction:** Parent read PROFILES.md lines 68-69 and profiles.ts lines 30-45. The first parameter is named _brandId. profiles.test.ts lines 58-61 require healthRulesApply('zynava') to be false and a magnesium question with a null brand to be true. Verification: Call healthRulesApply for a health brand whose title misses the regex, and for a non-health title that contains energy.
- **Consequences:** A health story whose title misses the regex gets no health section. Another brand whose topic says energy does. If left as it is: Body claims are governed by words in the title.
- **Affected dependencies:** AGENT-12-004. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Apply the health section from the brand profile, or from a tighter subject list, and describe that gate in PROFILES.md. Smaller form: Always include the health section for zynava and biznuvita, and keep the regex only for other brands.
- **Acceptance:** The document and the function use the same gate.
- **Regression tests:** Call healthRulesApply for a health brand whose title misses the regex, and for a non-health title that contains energy.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** More stories receive the health block and its disease-claim ban.
- **Owner approval required:** no. Breaking change justified: true. Disposition: IMPROVE.

### AUD-010 — P2

- **File:** `docs/reference/PROFILES.md` lines 77-79
- **Confidence:** high. Status: confirmed. Category: prompts.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The Zynava section requires the brand in the last beat and the exact CTA find the best price at Zynava. brands.ts repeats that CTA. The repo editorial seed says not to force product mentions, brand references, shopping lessons, price comparisons, or commercial messaging into stories.
- **Evidence and reproduction:** Parent read PROFILES.md lines 77-79, brands.ts line 86, and the Zynava editorial seed line 15. Whether Mode B loads the editorial was not re-checked. The live D: brand profile was not opened. Verification: Print the brand block and the editorial block for one Zynava project. Do not call a model.
- **Consequences:** The writer can be told both to end on a price CTA and not to put price into the story. If left as it is: Drafts are pulled toward a price ending the editorial treats as unwanted.
- **Affected dependencies:** AGENT-12-006. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Keep the mission in the editorial. Keep a CTA only if the owner still wants one, and only in the brand profile. Smaller form: State in the profile that the editorial outranks the CTA until the owner chooses.
- **Acceptance:** The creative mission and a required end card should not give opposite instructions.
- **Regression tests:** Print the brand block and the editorial block for one Zynava project. Do not call a model.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Zynava drafts may stop ending on the price line.
- **Owner approval required:** yes. Breaking change justified: true. Disposition: IMPROVE.

### AUD-022 — P2

- **File:** `src/lib/projects/research.ts` lines 340-348
- **Confidence:** high. Status: confirmed. Category: research.
- **Baseline:** File differs from b906bb86.
- **Root cause:** Approving a brief copies centralMessage onto the project takeaway and can copy it onto the objective. The unverified-note warning stays on the brief file.
- **Evidence and reproduction:** Parent read reviewBrief. The research prompt already says an approved story is creative guidance, not verified evidence. That wording was not filed as a separate defect. Verification: Fixture brief with no sources. After review, the project still has the note. Do not call a model.
- **Consequences:** Later writers can read the takeaway as the locked message without the note that it was not checked. If left as it is: An unsourced sentence becomes the project takeaway after the owner approves the brief.
- **Affected dependencies:** AGENT-13. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Copy the brief note onto the project at approval. Do not block the owner's approval. Smaller form: Leave takeaway empty when no page was stored, and keep the central message on the brief.
- **Acceptance:** The locked takeaway should carry the same unverified warning the brief already states when no pages were read.
- **Regression tests:** Fixture brief with no sources. After review, the project still has the note. Do not call a model.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Projects that today show that sentence as takeaway would show the warning beside it, or leave takeaway empty.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-023 — P2

- **File:** `src/lib/projects/start/evaluate-files/scoring.ts` lines 95-96
- **Confidence:** high. Status: confirmed. Category: research.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A title is eligible when the model says so and the lowest brand score is at least 3. The credibility note is stored and is not used to refuse the title.
- **Evidence and reproduction:** Parent read scoring.ts lines 95-96. The note is assigned on the next line and is not read again in that function. Verification: Unit fixture with eligible true, brand score 5, and the factual-failure label. recommendedId should be null.
- **Consequences:** Selection can recommend a title the model itself marked as a factual problem, if it also set eligible to true. If left as it is: A wrong boolean can advance a title the note says should not be produced.
- **Affected dependencies:** AGENT-13. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** If the note uses the protocol's factual-failure label, force eligible false. Smaller form: Reject the sheet when any recommended row's note starts with that label.
- **Acceptance:** A note that names a factual failure should make that title ineligible.
- **Regression tests:** Unit fixture with eligible true, brand score 5, and the factual-failure label. recommendedId should be null.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A note that mentions the label while explaining why it does not apply could be rejected. Match the protocol's exact label.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-024 — P3

- **File:** `src/lib/projects/research-files/contract.ts` lines 106-109,166-169
- **Confidence:** high. Status: confirmed. Category: research.
- **Baseline:** File differs from b906bb86.
- **Root cause:** A quotation of at least 24 characters that appears inside an excerpt keeps the model's support label. A quote that does not appear is marked unsupported. The function comment says the match is not proof.
- **Evidence and reproduction:** Parent read quoteInSource and applyEvidence. research.test.ts lines 115-119 require a matched quote to keep support direct. The test locks this behavior in. Verification: A claim whose quote is in the excerpt but does not state the claim should not keep support direct.
- **Consequences:** A claim note can say direct because an unrelated 24-character passage matched. Verified stays false. If left as it is: Later readers can treat support direct as more than a string match.
- **Affected dependencies:** AGENT-13. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Record whether the quotation was found, and store support as unsupported until a person verifies the claim. Smaller form: Keep the current downgrade for a missing quote, and stop copying the model's support word when the quote matches.
- **Acceptance:** The stored support word should not survive as direct merely because a short passage matched.
- **Regression tests:** A claim whose quote is in the excerpt but does not state the claim should not keep support direct.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Briefs that currently show direct will show unsupported until a person verifies them.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-025 — P2

- **File:** `src/lib/projects/start/headline.ts` lines 53
- **Confidence:** high. Status: confirmed. Category: prompts.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** YouTube headline generation asks for director context with the brand id only. Health rules are selected from the topic text, so they are omitted for every headline.
- **Evidence and reproduction:** Parent read suggestYoutubeHeadline. directorContext is called with brandId only. This is separate from AUD-009, which is the brand-versus-topic mismatch inside the health helper. Verification: A fake chat with a vitamin topic should see the health-and-claims heading in the system text. Do not call a model.
- **Consequences:** A supplement title can be generated without the health-and-claims rules. If left as it is: Public titles for health topics miss the subject rule that exists for claims.
- **Affected dependencies:** AGENT-13. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Pass the selected topic into directorContext. Smaller form: Pass the topic through and leave the rest of the headline prompt as it is.
- **Acceptance:** A health topic should receive the same health-and-claims section the director profile would add for that topic.
- **Regression tests:** A fake chat with a vitamin topic should see the health-and-claims heading in the system text. Do not call a model.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Headline wording may change once the health section is present.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-037 — P3

- **File:** `src/lib/wardrobe/store.ts` lines 32-33,104-123
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Listing outfits calls starter creation. A missing outfit.json is written. An existing file is left alone.
- **Evidence and reproduction:** Parent read listOutfits and ensureStarterOutfits. wardrobe/store.test.ts lines 12-15 require listOutfits on an empty library to return every starter outfit. Verification: Call the list against an empty fixture and expect no new outfit.json. Do not write the D: wardrobe.
- **Consequences:** Opening the wardrobe list can write starter outfit files into the library. If left as it is: A read of the wardrobe creates files the owner did not ask to save.
- **Affected dependencies:** AGENT-02. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Create starters from an explicit action, not from the list. Smaller form: Keep the creator and stop calling it from listOutfits.
- **Acceptance:** A list should not create wardrobe records.
- **Regression tests:** Call the list against an empty fixture and expect no new outfit.json. Do not write the D: wardrobe.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A fresh library will not show starter outfits until something creates them on purpose.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-057 — P2

- **File:** `docs/06-production/DIRECTOR_PROMPT.md` lines 18, 59-60
- **Confidence:** high. Status: confirmed. Category: prompts.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The director prompt defaults to 1080x1920 at 30 fps, and its block template sets SIZE 1080x1920 and FPS 30. The checklist render line matches that. Benchmark B1 records the approved talking clip as 1088x1920 at 24 fps. PIPELINES.md line 14 says not to resample LTX output to 30 fps.
- **Evidence and reproduction:** Parent read DIRECTOR_PROMPT.md lines 18 and 59-60, 08-checklists.md line 59, LTX_BENCHMARK.md line 7, and PIPELINES.md line 14. Verification: The prompt default, the checklist, and LTX_BENCHMARK.md should cite the same talking-clip size and frame rate.
- **Consequences:** A Director paste asks for 30 fps at 1080x1920. The proven talking recipe emits 24 fps at 1088x1920. Resampling that clip is the step the pipeline note says to avoid. If left as it is: The next storyboard can request a frame rate the approved recipe does not emit.
- **Affected dependencies:** RDP-03. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-058, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Put the B1 size and frame rate in the director prompt, and say whether the edit timeline is allowed to differ. Smaller form: Add one line to the director prompt: talking clips stay 1088x1920 at 24 fps and are not resampled.
- **Acceptance:** The director prompt, the checklist, and the benchmark should name one frame size and one frame rate, or say the edit timeline is 30 fps and the LTX clip stays 24 fps.
- **Regression tests:** The prompt default, the checklist, and LTX_BENCHMARK.md should cite the same talking-clip size and frame rate.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Existing storyboards that say 30 fps would disagree with the new prompt until they are regenerated. No media is rewritten by the doc change.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-058 — P2

- **File:** `docs/reference/06-cinematography.md` lines 5, 80, 106
- **Confidence:** high. Status: confirmed. Category: prompts.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The cinematography file says not to use the adjective cinematic, asks the image model for negative space, and ends the Z-Image template with premium photorealistic vertical 9:16. The look guide and DIRECTOR_PROMPT.md line 40 require the ending that starts Cinematic film still and forbid asking for negative space for later text.
- **Evidence and reproduction:** Parent read 06-cinematography.md lines 5, 80, and 106, 08-realistic-short-look.md lines 5 and 13-15, and DIRECTOR_PROMPT.md line 40. Quoted speech in the same cinematography file is already AUD-008. Verification: The three files should share one ending sentence. Do not generate an image.
- **Consequences:** A writer using the cinematography template emits the ending the live director prompt replaced, and avoids the word that prompt requires. If left as it is: New image prompts can go back to the stock-photo ending the look guide was written to stop.
- **Affected dependencies:** RDP-04. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-061, AUD-063, AUD-072, AUD-076.
- **Correction:** Replace the template ending with the director prompt ending, and remove the line that bans the word cinematic. Smaller form: Point the cinematography template at DIRECTOR_PROMPT.md line 40 and delete the local ending.
- **Acceptance:** The writer reference, the look guide, and the live director prompt should end an image prompt with the same sentence.
- **Regression tests:** The three files should share one ending sentence. Do not generate an image.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Saved prompts are not rewritten. Only the next prompt built from the template changes.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-061 — P3

- **File:** `src/lib/projects/production-intent.ts` lines 51-72
- **Confidence:** high. Status: confirmed. Category: story-brief.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** productionIntent reads master-brief.v1.json, which is a separate project file from story.json. briefApproved is true only when status is approved. The central message is labeled when it is not approved. Discoveries and factual limits are still inserted for a brief that is not approved, with no matching label.
- **Evidence and reproduction:** Parent read production-intent.ts lines 37-75. storyState reads topicDecision.originalTopic. None of this file reads story.json. Verification: A fixture brief with status pending_review should omit discoveries, or label them. Do not write a D: brief.
- **Consequences:** A pending brief can still supply discoveries and limits to the writer while the central message is marked unapproved. If left as it is: The writer can treat an unreviewed discovery as part of the job.
- **Affected dependencies:** RP-01. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-063, AUD-072, AUD-076.
- **Correction:** Emit discoveries and limits only when briefApproved is true, or prefix them the same way as the unapproved central message. Smaller form: Leave the blocks and add the words 'not approved' to both headings.
- **Acceptance:** An unapproved brief should not feed discoveries or limits to the writer, or those blocks should say they are not approved.
- **Regression tests:** A fixture brief with status pending_review should omit discoveries, or label them. Do not write a D: brief.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A pending brief would stop contributing discoveries until the owner approves it.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-063 — P3

- **File:** `src/lib/projects/polish.ts` lines 4-6, 47-56
- **Confidence:** high. Status: confirmed. Category: story-brief.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The file header says facts, the brand name, the call to action, and the line count are kept. parsePolish enforces the line count. keepsProtected enforces the brand name and brief.cta. A line whose numbers or other facts changed is still saved, and the script approval returns to pending review.
- **Evidence and reproduction:** Parent read polish.ts lines 1-57. The protected list is brand name and CTA only. Verification: A fixture reply that changes a digit should leave that line untouched. Do not call the writer.
- **Consequences:** A polish pass can change a dose, a date, or a price and then send the script back to review with the new words. If left as it is: The owner can approve a polished line that no longer matches the fact they wrote.
- **Affected dependencies:** RP-03. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-072, AUD-076.
- **Correction:** Reject a line whose digits differ from the original, or stop claiming that every fact is kept. Smaller form: Change the header so it names only the brand, the CTA, and the line count.
- **Acceptance:** A polish reply that changes a number or a protected fact should be ignored, as the header says.
- **Regression tests:** A fixture reply that changes a digit should leave that line untouched. Do not call the writer.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A legitimate rewrite that spells out a number would be refused.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-072 — P3

- **File:** `src/lib/production/compiler.ts` lines 190-193
- **Confidence:** high. Status: confirmed. Category: generation.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The compiler builds motion sections, including a talking-shot framing line. render() returns an empty string when the shot's own motion text is empty, so those sections are dropped.
- **Evidence and reproduction:** Parent read compiler.ts lines 186-193. render() is gated on shotText. Verification: A talking fixture with an empty motion prompt should compile a non-empty motion string. Do not submit a graph.
- **Consequences:** An empty motion prompt becomes an empty motion string. The framing instruction never reaches the recipe. If left as it is: A talking clip can be planned without the in-frame instruction.
- **Affected dependencies:** RESUME-A-001. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-076.
- **Correction:** When the shot motion text is empty, still return the non-empty motion sections. Smaller form: Require a motion sentence before a talking shot can be planned, and say so in the error.
- **Acceptance:** A talking shot with no motion sentence should still receive the framing line the compiler already built.
- **Regression tests:** A talking fixture with an empty motion prompt should compile a non-empty motion string. Do not submit a graph.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Shots that relied on an empty motion string staying empty would start sending the framing line.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-076 — P3

- **File:** `src/lib/stories/store.ts` lines 119-131
- **Confidence:** high. Status: confirmed. Category: story-brief.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** credibilityNoteForProject walks story folders in directory order and returns on the first story whose projectId matches. If the title is not in that story, it uses the picked topic's note, or an empty string. Later folders for the same project are not read.
- **Evidence and reproduction:** Parent read stories/store.ts lines 111-132. The return sits inside the first matching projectId. Verification: Two fixture stories with the same project id should return the note for the requested title. Do not read a D: story body.
- **Consequences:** The factual note shown for a project can belong to a different saved story that happens to sort first. If left as it is: A second story linked to the same project can hide the note for the title on screen.
- **Affected dependencies:** LIBB-001. Same correction phase: AUD-002, AUD-003, AUD-008, AUD-009, AUD-010, AUD-022, AUD-023, AUD-024, AUD-025, AUD-037, AUD-057, AUD-058, AUD-061, AUD-063, AUD-072.
- **Correction:** Collect every story for the project and prefer the one whose topic text matches the title. Smaller form: Keep scanning after a project match until a title match is found.
- **Acceptance:** The note should come from the story whose title matches, even when an earlier folder points at the same project.
- **Regression tests:** Two fixture stories with the same project id should return the note for the requested title. Do not read a D: story body.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A project that relied on the first folder's note would start showing the title match instead.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

## Phase 4 Make the handbook match the code

### AUD-005 — P2

- **File:** `docs/01-foundation/ARCHITECTURE.md` lines 3-40
- **Confidence:** high. Status: confirmed. Category: documentation.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The file is dated 2026-11-30 and marked APPROVED. It says the studio CLI and recipes are not built, voice is not installed, and generation goes through ComfyUI App Mode, comfy-mcp, or a CLI. The running app submits Comfy graphs from projects/generate.ts and ugc/generate.ts, and voices/qwen3-engine.ts spawns the local TTS runtime. docs/INDEX.md lists this file as reference, not live.
- **Evidence and reproduction:** Parent read ARCHITECTURE.md lines 1-68 earlier and INDEX.md status column. Specialist read generate.ts, ugc/generate.ts, and voices/generate.ts. Parent confirmed qwen3-engine.ts spawns python from ttsRuntimeRoot. Verification: Compare the new text with generate.ts, ugc/generate.ts, and voices/generate.ts.
- **Consequences:** An agent that trusts the APPROVED banner will look for a CLI and a folder pipeline the product does not use. If left as it is: The next architecture change follows a retired design.
- **Affected dependencies:** AGENT-01-001. Same correction phase: AUD-016, AUD-055, AUD-059, AUD-060, AUD-071, AUD-081, AUD-082, AUD-083.
- **Correction:** Rewrite the component table and data-flow diagram from the current boundaries. Do not rebuild the app to match the 2026-11-30 diagram. Smaller form: Change the status line to historical and point to the developer guide until the rewrite exists.
- **Acceptance:** The architecture description should match the Next server, the library files, ComfyUI, and the separate TTS process.
- **Regression tests:** Compare the new text with generate.ts, ugc/generate.ts, and voices/generate.ts.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Documentation only.
- **Owner approval required:** no. Breaking change justified: false. Disposition: REBUILD.

### AUD-016 — P3

- **File:** `docs/DEVELOPER_GUIDE.md` lines 213
- **Confidence:** high. Status: confirmed. Category: documentation.
- **Baseline:** File differs from b906bb86.
- **Root cause:** The developer guide lists ltx-2.5-talking-clip among recipes in use. That recipe's manifest status is superseded, with supersededBy ltx-2.5-a2v-two-stage.
- **Evidence and reproduction:** Parent read DEVELOPER_GUIDE.md line 213 and the talking-clip manifest status and supersededBy fields. Verification: The guide text matches the manifest status and the lip-sync recipe id.
- **Consequences:** A later change can wire the superseded single-stage graph because the guide still calls it current. If left as it is: The superseded graph stays one doc edit away from being treated as current.
- **Affected dependencies:** AGENT-03, AGENT-17. Same correction phase: AUD-005, AUD-055, AUD-059, AUD-060, AUD-071, AUD-081, AUD-082, AUD-083.
- **Correction:** Say the live talking-clip recipe is ltx-2.5-a2v-two-stage, and that talking-clip is kept for reproduction. Smaller form: Add the word superseded next to that id and leave the rest of the list.
- **Acceptance:** The guide should name the recipe the lip-sync engine actually registers.
- **Regression tests:** The guide text matches the manifest status and the lip-sync recipe id.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Documentation only. Do not delete the recipe folder.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-055 — P2

- **File:** `AGENTS.md` lines 82
- **Confidence:** high. Status: confirmed. Category: agent-instructions.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** AGENTS.md says no OpenAI generation, and Gemini only as imported voice audio. README.md line 25 tells the owner the Director stays off unless STUDIO_OPENAI_ENABLED or STUDIO_GEMINI_ENABLED is set. MODEL_CHOICE.md lines 47-48 say the OpenAI Director path is on when that flag and a key are set, and lines 61-63 recommend gpt-6.2-sol for script writing.
- **Evidence and reproduction:** Parent read AGENTS.md line 82, README.md line 25, and MODEL_CHOICE.md lines 47-63. No key was opened. Verification: The three files should name the same condition for a Director text call. Do not set a key or call a model.
- **Consequences:** An agent that stops at the standing ban will refuse the Director path the README documents. An agent that follows the model note will enable a paid text model the standing sentence forbids. If left as it is: The next agent can either block a path the owner already documented or turn on a paid model the standing rule forbids.
- **Affected dependencies:** RDP-01. Same correction phase: AUD-005, AUD-016, AUD-059, AUD-060, AUD-071, AUD-081, AUD-082, AUD-083.
- **Correction:** Name the owner-enabled Director exception in AGENTS.md, or remove the enable instructions from README and MODEL_CHOICE until the owner changes the rule. Smaller form: Add one sentence to AGENTS.md: the Director text model stays off unless the owner sets the flag.
- **Acceptance:** The standing rule should say whether an owner-enabled Director text model is allowed, and the model note should point at that sentence.
- **Regression tests:** The three files should name the same condition for a Director text call. Do not set a key or call a model.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Writing the exception does not enable a key. Deleting the README sentence hides a flag the code already reads.
- **Owner approval required:** yes. Breaking change justified: false. Disposition: IMPROVE.

### AUD-059 — P3

- **File:** `STORY_PIPELINE_FINDINGS_2026-12-10.md` lines 25
- **Confidence:** high. Status: confirmed. Category: documentation.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The 2026-12-10 report says Sol scores titles, with brand at 10 percent and curiosity at 25 percent. Protocol 12 and scoring.ts weight brand at 25 percent on the story, curiosity at 20, engagement at 15, and novelty and value at 10. AUD-017 already says not to commit this untracked report.
- **Evidence and reproduction:** Parent read the report line 25 and protocol 12 lines 21-26. scoring.ts lines 14-21 match the protocol. The report's HEALTH_BRANDS claim is already AUD-009. Verification: WEIGHTS.brand in scoring.ts stays 25. The report stays out of git unless the owner asks.
- **Consequences:** An agent that applies the report will change weights and protocol 05 to match numbers and a sentence that are already gone. If left as it is: The next pass can 'restore' the 10 percent brand weight.
- **Affected dependencies:** RDP-05. Same correction phase: AUD-005, AUD-016, AUD-055, AUD-060, AUD-071, AUD-081, AUD-082, AUD-083.
- **Correction:** Leave the file untracked and do not apply its weight table. Archive it when the audit reports are written. Smaller form: Add a banner at the top that the weights were superseded by protocol 12.
- **Acceptance:** A deletion note should quote the protocols as they are now. This file should stay a dated snapshot.
- **Regression tests:** WEIGHTS.brand in scoring.ts stays 25. The report stays out of git unless the owner asks.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Archiving does not change scoring.ts. Do not delete the file during the audit.
- **Owner approval required:** no. Breaking change justified: false. Disposition: ARCHIVE.

### AUD-060 — P3

- **File:** `docs/06-production/PIPELINES.md` lines 3
- **Confidence:** high. Status: confirmed. Category: documentation.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** PIPELINES.md, dated 2026-11-30, says every pipeline is proposed and none has been run end to end. It still names a studio CLI or Resolve for assembly and local Whisper for captions. AGENTS.md line 59 and LTX_BENCHMARK.md describe the owner-accepted LTX-2.5 A2V two-stage path. ARCHITECTURE.md saying recipes are none built is already AUD-005.
- **Evidence and reproduction:** Parent read PIPELINES.md lines 3 and 20-27, AGENTS.md line 59, and LTX_BENCHMARK.md lines 1-7. No pipeline was executed. Verification: The opening status should name ltx-2.5-a2v-two-stage. Do not submit a graph.
- **Consequences:** An agent that opens this chapter can treat the live talking-clip path as unrun and rebuild the proposed CLI or Whisper step. If left as it is: The next production change can follow the proposed toolchain instead of the recipe the app submits.
- **Affected dependencies:** RDP-06. Same correction phase: AUD-005, AUD-016, AUD-055, AUD-059, AUD-071, AUD-081, AUD-082, AUD-083.
- **Correction:** Replace the opening sentence with what benchmark B1 proved. Keep assembly and captions under a proposed heading. Smaller form: Add a dated banner that the 2026-11-30 status is superseded by LTX_BENCHMARK.md.
- **Acceptance:** The pipeline chapter should describe the talking-clip path that has been run, and should mark only the unbuilt steps as proposed.
- **Regression tests:** The opening status should name ltx-2.5-a2v-two-stage. Do not submit a graph.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A doc edit does not change recipes or ComfyUI.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-071 — P3

- **File:** `src/app/api/actors/directory/route.ts` lines 18
- **Confidence:** high. Status: confirmed. Category: prompts.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The actor directory payload tells writers and models to keep shots 3 seconds or shorter. PROFILE_MAX_CUT_S sets cinematic-short to 6 seconds and the other profiles to 3. The route comment says this payload is the cast list those writers and models use.
- **Evidence and reproduction:** Parent read directory/route.ts lines 14-18 and profiles.ts lines 20-27. Verification: The rules string and PROFILE_MAX_CUT_S should name the same cinematic limit.
- **Consequences:** A writer using the directory will cap a cinematic shot at 3 seconds even though the profile allows 6. If left as it is: Casting guidance and the director profile disagree on the same cut.
- **Affected dependencies:** RESUME-APP-006. Same correction phase: AUD-005, AUD-016, AUD-055, AUD-059, AUD-060, AUD-081, AUD-082, AUD-083.
- **Correction:** State the profile exception in the rules string, or point at PROFILE_MAX_CUT_S. Smaller form: Change the sentence to '3 seconds, or 6 for a cinematic short.'
- **Acceptance:** The directory rule should match the profile cut limit, including the 6 second cinematic exception.
- **Regression tests:** The rules string and PROFILE_MAX_CUT_S should name the same cinematic limit.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The directory text changes. No shot is rewritten.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-081 — P3

- **File:** `docs/09-runbooks/TROUBLESHOOTING.md` lines 10
- **Confidence:** high. Status: confirmed. Category: documentation.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The runbook says to stop because Gemini and ElevenLabs are not authorized. AGENTS.md line 82 allows Google Gemini voice audio only as an imported WAV after the owner confirms charges and rights, and it forbids an in-app cloud engine. The OpenAI Director flag conflict is already AUD-055.
- **Evidence and reproduction:** Parent read TROUBLESHOOTING.md line 10 and AGENTS.md line 82. Verification: The runbook and AGENTS.md should name the same Gemini condition.
- **Consequences:** An agent following the runbook will refuse an imported Gemini WAV that the standing rule allows. If left as it is: The next voice task can be blocked, or the standing exception can be ignored.
- **Affected dependencies:** HND-001. Same correction phase: AUD-005, AUD-016, AUD-055, AUD-059, AUD-060, AUD-071, AUD-082, AUD-083.
- **Correction:** Replace the Gemini sentence with the imported-WAV rule. Leave ElevenLabs unauthorized. Smaller form: Point the row at AGENTS.md line 82 and delete the absolute stop.
- **Acceptance:** The runbook should forbid ElevenLabs and an in-app Gemini engine, and it should allow an imported Gemini WAV on the same terms as AGENTS.md.
- **Regression tests:** The runbook and AGENTS.md should name the same Gemini condition.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The sentence change does not enable a paid voice call.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-082 — P3

- **File:** `docs/CURRENT_STATE.md` lines 3, 18, 97
- **Confidence:** high. Status: confirmed. Category: documentation.
- **Baseline:** File differs from b906bb86.
- **Root cause:** The slate says the next assignment is the Master Content Brief, and the owner next action is the 15-story acceptance test. Line 20 says later sections are historical unless they conflict with that slate. The checkpoint table at line 97 still says the next action is to explore a topic on the home page. That table conflicts with the slate.
- **Evidence and reproduction:** Parent read CURRENT_STATE.md lines 3, 18-20, and 91-97. Verification: The file should contain one current next-action heading. The line 97 table should say it is historical.
- **Consequences:** An agent can follow the home-page explore step, the acceptance test, or the Master Brief, each presented as current. If left as it is: The next session can start the wrong job.
- **Affected dependencies:** HND-005. Same correction phase: AUD-005, AUD-016, AUD-055, AUD-059, AUD-060, AUD-071, AUD-081, AUD-083.
- **Correction:** Keep the 2026-12-11 slate as the only current next action and label the checkpoint table as historical. Smaller form: Add one line under the table: superseded by the slate at the top.
- **Acceptance:** One current next action should be named, and the older table should be marked historical.
- **Regression tests:** The file should contain one current next-action heading. The line 97 table should say it is historical.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A doc edit does not change the app. The owner still chooses which of the two slate items comes first.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-083 — P3

- **File:** `docs/08-checkpoints/ENGINEERING_BOARD.md` lines 135
- **Confidence:** high. Status: confirmed. Category: documentation.
- **Baseline:** File differs from b906bb86.
- **Root cause:** The board cites commit efbc86c. That object exists and has the same subject as eaf2400, but efbc86c is not an ancestor of HEAD b906bb86. eaf2400 is on this history.
- **Evidence and reproduction:** Parent read ENGINEERING_BOARD.md line 135. git merge-base --is-ancestor efbc86c HEAD exited 1. The same check for eaf2400 exited 0. git log -1 shows both subjects as the creative-mission governance commit. Verification: The cited hash should be an ancestor of HEAD.
- **Consequences:** A reader cannot check out the cited commit and land on this branch's history. If left as it is: The handover points at a commit this checkout does not contain as history.
- **Affected dependencies:** CKPT-006. Same correction phase: AUD-005, AUD-016, AUD-055, AUD-059, AUD-060, AUD-071, AUD-081, AUD-082.
- **Correction:** Replace efbc86c with eaf2400 in the board, and in the handoff if it cites the same hash. Smaller form: Add the ancestor hash beside the cited hash and say the cited object is not on master.
- **Acceptance:** The board should cite the commit that is on this branch.
- **Regression tests:** The cited hash should be an ancestor of HEAD.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The hash change is documentation. It does not move HEAD.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

## Phase 0 Confine paths and fail closed on the GPU

### AUD-006 — P2

- **File:** `src/lib/projects/gpu-lock.ts` lines 129-149
- **Confidence:** high. Status: confirmed. Category: gpu-lock.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** holdGpu is an in-process owner string plus a lock file. src/lib/voices does not call it. makeVoiceTakes in voice-takes.ts does claimGpu with owner `voices <projectId>` around the project batch. The voice-library generate and design routes do not. qwen3-designed-engine.ts defaults the device to cuda:0. generate.py defaults to cuda:0.
- **Evidence and reproduction:** Parent read gpu-lock.ts 129-149 and 69-79, voice-takes.ts 113-116, and the approve-route file. Grep of holdGpu( found no caller under src/lib/voices. qwen3-designed-engine.ts line 28 defaults cuda:0. Verification: A unit test that an active generate hold makes generateSpeech throw or share the hold. Do not run a GPU job.
- **Consequences:** A project voice batch takes the lock. A voice-library Generate or Design call does not, so it can start while Comfy holds the GPU. If left as it is: Comfy and Qwen can load together. A crash was not measured.
- **Affected dependencies:** AGENT-01-002. Same correction phase: AUD-011, AUD-014, AUD-032, AUD-033, AUD-043, AUD-048, AUD-067, AUD-077, AUD-079, AUD-084.
- **Correction:** Take holdGpu around local synthesize and design calls. Do not use claimGpu inside generateSpeech, because the project batch already holds a voices owner and claimGpu would refuse the nested call. Smaller form: Add holdGpu with a voices owner inside generateSpeech and leave the prefix rule alone.
- **Acceptance:** A local model process that can take the GPU should take the same lock as Comfy jobs.
- **Regression tests:** A unit test that an active generate hold makes generateSpeech throw or share the hold. Do not run a GPU job.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Voice takes during a Comfy job would wait or be refused. That matches the one-job rule.
- **Owner approval required:** no. Breaking change justified: true. Disposition: IMPROVE.

### AUD-011 — P2

- **File:** `src/lib/projects/gpu-lock.ts` lines 69-79
- **Confidence:** high. Status: confirmed. Category: gpu-lock.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** comfyHasWork curls http://127.0.0.1:8188/queue directly. If curl throws, it returns false, which means the queue is treated as idle. It does not use the Comfy client's loopback check.
- **Evidence and reproduction:** Parent read gpu-lock.ts lines 69-79. The catch block returns false. Verification: Unit-test the catch path. Do not call port 8188.
- **Consequences:** A lock left by a dead process can be cleared while Comfy still has work, if the probe fails for a reason other than an empty queue. If left as it is: The next process can start a GPU job on top of a Comfy queue the probe could not see.
- **Affected dependencies:** AGENT-17. Same correction phase: AUD-006, AUD-014, AUD-032, AUD-033, AUD-043, AUD-048, AUD-067, AUD-077, AUD-079, AUD-084.
- **Correction:** Treat a probe failure as busy, or reuse the adapter's queue read and fail closed. Smaller form: Return true from the catch so a failed probe keeps the lock.
- **Acceptance:** A failed queue probe should not look like an empty queue when the lock is about to be cleared.
- **Regression tests:** Unit-test the catch path. Do not call port 8188.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A missing curl.exe would leave the lock held until it expires another way. That is safer than overlapping jobs.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-014 — P3

- **File:** `src/lib/recipes/load.ts` lines 8-15
- **Confidence:** high. Status: confirmed. Category: path-handling.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** loadRecipe joins the recipe id onto the recipes directory and reads manifest.json and workflow.api.json. The id is not restricted to a single path segment. Project schema stores recipe.id as a string.
- **Evidence and reproduction:** Parent read load.ts lines 8-15. This is a local single-user app. The id comes from local project data, not from the public internet. Verification: loadRecipe with an id containing .. throws. Do not submit a workflow.
- **Consequences:** A recipe id containing parent-directory segments can read JSON outside recipes/. The owner can already read those files. If left as it is: A bad id in a local project file reads outside the recipe folder.
- **Affected dependencies:** AGENT-17. Same correction phase: AUD-006, AUD-011, AUD-032, AUD-033, AUD-043, AUD-048, AUD-067, AUD-077, AUD-079, AUD-084.
- **Correction:** Reject an id that is not a single safe folder name before joining. Smaller form: Use the same safe-id check the story store uses.
- **Acceptance:** A recipe id should name one folder inside recipes/.
- **Regression tests:** loadRecipe with an id containing .. throws. Do not submit a workflow.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Ids that were never legal folder names start failing. Current recipe folder names are single segments.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-032 — P2

- **File:** `src/lib/projects/gpu-lock.ts` lines 145-147
- **Confidence:** high. Status: confirmed. Category: gpu-lock.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** While a direct job holds the lock, holdGpu admits any new owner whose name starts with ugc or pack and returns a release that does nothing. It does not check that the new job belongs to the job already holding the lock.
- **Evidence and reproduction:** Parent read holdGpu. DIRECT covers generate, angle, portrait, ugc, and pack. The following line admits ugc and pack under any of those holders. This is separate from AUD-006, which is about routes that never take the lock. Verification: Hold a generate owner, then call holdGpu with an unrelated ugc owner. It should throw. No GPU.
- **Consequences:** A pack or talking-clip request in the same process can start while a generate job still holds the GPU. If left as it is: Two GPU jobs can overlap inside one Studio process.
- **Affected dependencies:** AGENT-02. Same correction phase: AUD-006, AUD-011, AUD-014, AUD-033, AUD-043, AUD-048, AUD-067, AUD-077, AUD-079, AUD-084.
- **Correction:** Admit a nested ugc or pack owner only when the current owner started it. Refuse every other caller. Smaller form: Delete the ugc and pack exception and have the outer job pass its own release into the inner call.
- **Acceptance:** A second GPU job should be refused unless it is the clip or board the current job itself started.
- **Regression tests:** Hold a generate owner, then call holdGpu with an unrelated ugc owner. It should throw. No GPU.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A talking clip that relied on the exception will throw unless the outer job is changed to share its lock.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-033 — P2

- **File:** `src/lib/actors/store.ts` lines 49-58
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Actor, scene, voice, project, and clip saves write the folder named by the id inside the document. Changing that id writes a different folder. The actor writer still overwrites when that other folder already exists.
- **Evidence and reproduction:** Parent read writeActor, writeScene, writeVoice, writeProject, and writeUgcClip. Each uses the parsed id as the path. The location update path was not re-read. Verification: Fixture: read actor a, set id to b, save, and expect b to be unchanged. Do not write a D: library.
- **Consequences:** A copied document with another id can replace that other record. If left as it is: One edited JSON file can overwrite a different actor, scene, voice, project, or clip.
- **Affected dependencies:** AGENT-05. Same correction phase: AUD-006, AUD-011, AUD-014, AUD-032, AUD-043, AUD-048, AUD-067, AUD-077, AUD-079, AUD-084.
- **Correction:** Write back to the id that was opened, and reject a body whose id differs. Smaller form: Ignore the id in the body and keep the id from the route.
- **Acceptance:** A save of a record opened from one folder should keep writing that folder.
- **Regression tests:** Fixture: read actor a, set id to b, save, and expect b to be unchanged. Do not write a D: library.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A caller that renamed a record by editing the id field would need an explicit rename.
- **Owner approval required:** no. Breaking change justified: true. Disposition: IMPROVE.

### AUD-043 — P3

- **File:** `scripts/enrich-actors.ts` lines 39-46,103-107
- **Confidence:** high. Status: confirmed. Category: gpu-lock.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** If the ComfyUI queue probe throws, queueBusy returns true. waitForQueue then loops with no timeout. That wait happens before holdGpu, so a dead ComfyUI does not leave the lock held. It does leave the script running.
- **Evidence and reproduction:** Parent read queueBusy and main. The claim that a dead ComfyUI holds the GPU lock was not supported. The lock is taken only after the wait returns. This is the opposite of AUD-011, where a failed probe is treated as idle. Verification: A unit test of queueBusy when curl throws should not mean busy forever. Do not start ComfyUI.
- **Consequences:** Running the enrich script while ComfyUI is down hangs until the process is killed. If left as it is: The script sits in a wait loop and never reaches generation or the lock.
- **Affected dependencies:** AGENT-10. Same correction phase: AUD-006, AUD-011, AUD-014, AUD-032, AUD-033, AUD-048, AUD-067, AUD-077, AUD-079, AUD-084.
- **Correction:** Treat a failed probe as an error and exit. Do not take the lock in that case. Smaller form: Give the wait a maximum number of tries, then exit.
- **Acceptance:** A failed probe should stop the script, not wait forever.
- **Regression tests:** A unit test of queueBusy when curl throws should not mean busy forever. Do not start ComfyUI.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A brief ComfyUI restart would fail the batch instead of waiting it out. A bounded retry can cover that.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-048 — P3

- **File:** `src/lib/library/vision-notes.ts` lines 32-35
- **Confidence:** high. Status: confirmed. Category: storage.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Outfit vision notes are stored with outfitDir(id, id). That form returns wardrobe/<id>. The outfit record and the board live at wardrobe/<category>/<id> when the id and the category differ.
- **Evidence and reproduction:** Parent read visionPath and outfitDir. boardDir uses outfitDir(category, id). No vision file on D: was opened. Verification: For an outfit whose category is not its id, the vision path and the board path should share a directory.
- **Consequences:** A note written for an outfit can land in a different folder from the outfit. If left as it is: Vision notes and outfit records diverge as soon as a note is saved.
- **Affected dependencies:** AGENT-08. Same correction phase: AUD-006, AUD-011, AUD-014, AUD-032, AUD-033, AUD-043, AUD-067, AUD-077, AUD-079, AUD-084.
- **Correction:** Pass the outfit category into visionPath. Smaller form: Look up the category from the collection before joining the path.
- **Acceptance:** The vision note should sit beside the outfit it describes.
- **Regression tests:** For an outfit whose category is not its id, the vision path and the board path should share a directory.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Notes already written at the short path would need a one-time move. None were confirmed on disk in this check.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-067 — P2

- **File:** `src/lib/brands/business-knowledge/paths.ts` lines 12-13
- **Confidence:** high. Status: confirmed. Category: security.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** brandDir joins the brand id onto the brands root with no assertSafeId and no resolveUnder. The research POST passes the URL id straight into savePendingResearch. Actor, project, and story ids go through assertSafeId, which allows only lowercase letters, numbers, and hyphens.
- **Evidence and reproduction:** Parent read paths.ts lines 12-13, the research route lines 48-51, and assertSafeId in storage/paths.ts lines 30-36. No request was sent. The app binds to 127.0.0.1. Verification: A fixture id of dot-dot should throw and should not create a directory. Do not write D:.
- **Consequences:** A brand id containing parent-directory segments can write the pending research file outside the brands root. If left as it is: One local request can write markdown outside the brand folder.
- **Affected dependencies:** RESUME-APP-001. Same correction phase: AUD-006, AUD-011, AUD-014, AUD-032, AUD-033, AUD-043, AUD-048, AUD-077, AUD-079, AUD-084.
- **Correction:** Run the brand id through assertSafeId and resolveUnder before any brand research path is joined. Smaller form: Reject the id in the route when it is not a single safe segment.
- **Acceptance:** A brand id from a URL should be a single safe segment, and the resulting path should stay under the brands root.
- **Regression tests:** A fixture id of dot-dot should throw and should not create a directory. Do not write D:.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A brand id that already contains uppercase letters or spaces would be refused. Current slugs are lowercase.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-077 — P2

- **File:** `src/lib/ugc/inputs.ts` lines 57-60
- **Confidence:** high. Status: confirmed. Category: security.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** When imagePath is set, resolveTalkingInputs reads that path as the conditioning still. It does not resolve the path under a project or library root. The project talking path checks the shot image before it passes a path in. The UGC create body can pass imagePath directly.
- **Evidence and reproduction:** Parent read inputs.ts lines 57-64. portraitPath is assigned req.imagePath. The app binds to 127.0.0.1. Verification: A path outside the library root should throw before the file is read. Do not start a GPU job.
- **Consequences:** A local request can make the talking-clip reader open a file outside the library. If left as it is: The clip job can be conditioned on a file the library did not approve.
- **Affected dependencies:** LIBB-002. Same correction phase: AUD-006, AUD-011, AUD-014, AUD-032, AUD-033, AUD-043, AUD-048, AUD-067, AUD-079, AUD-084.
- **Correction:** Reject imagePath unless resolveUnder accepts it under the library root. Smaller form: Ignore imagePath on the public UGC route and keep the project path that already checks the shot image.
- **Acceptance:** A conditioning image should be a file already stored under the library, or the route should refuse an arbitrary path.
- **Regression tests:** A path outside the library root should throw before the file is read. Do not start a GPU job.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A caller that passed a Comfy input path outside the library would need to copy the file in first.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-079 — P3

- **File:** `scripts/wardrobe-after.ts` lines 41-47, 102-112
- **Confidence:** high. Status: confirmed. Category: reliability.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** enrichAlive returns true when the process query throws. The wait loop exits only when that function is false, the lock file is absent, and the ComfyUI queue is idle. There is no attempt limit. The temperature stop inside the loop runs only when enrichAlive is false. AUD-043 is the same fail-open wait in enrich-actors.ts, which is a different file.
- **Evidence and reproduction:** Parent read wardrobe-after.ts lines 41-47 and 99-115. The loop is while (true) with a 20 second sleep. No script was executed. Reassessed 2026-12-14. A thrown process probe makes the wardrobe script wait and never reach holdGpu. It does not start a second GPU job. Lowered from P2. Verification: A stub that throws from the process query should stop waiting. Do not launch the script or ComfyUI.
- **Consequences:** A PowerShell failure holds the script before holdGpu, and the heat stop does not run while the probe is failing. If left as it is: The follow-on wardrobe script can wait without a timeout.
- **Affected dependencies:** RSC-004. Same correction phase: AUD-006, AUD-011, AUD-014, AUD-032, AUD-033, AUD-043, AUD-048, AUD-067, AUD-077, AUD-084.
- **Correction:** Treat a thrown process query as unknown, and leave the loop after a fixed number of unknown results. Smaller form: Return false from the catch so a probe failure does not pretend the job is alive.
- **Acceptance:** A failed process query should not keep the script waiting forever, and it should not look like the enrich job is still running.
- **Regression tests:** A stub that throws from the process query should stop waiting. Do not launch the script or ComfyUI.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A transient probe error could let the script continue while enrich is still running. A retry limit avoids that.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-084 — P2

- **File:** `src/lib/finish/kandinsky.ts` lines 91-93
- **Confidence:** high. Status: confirmed. Category: reliability.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** assertGpuReady treats a thrown queue probe as an empty queue. The comment says an unreachable ComfyUI runs nothing. A non-empty queue, low VRAM, and a null VRAM reading are refused. kandinsky.test.ts line 36 requires the thrown probe to resolve. AUD-011 is the same fail-open result in the GPU-lock probe, which is a different function.
- **Evidence and reproduction:** Parent read kandinsky.ts lines 90-97 and kandinsky.test.ts lines 32-36. No finish job was started. Verification: A probe that throws should reject. The existing test that expects a resolved 30000 MiB result has to change with the code. Do not run the finisher.
- **Consequences:** A timeout or a bad queue response lets the Kandinsky finish start while ComfyUI may still be running. If left as it is: Finish can start on top of a job the probe failed to see.
- **Affected dependencies:** RESUME-TESTS-002. Same correction phase: AUD-006, AUD-011, AUD-014, AUD-032, AUD-033, AUD-043, AUD-048, AUD-067, AUD-077, AUD-079.
- **Correction:** Let the queue error throw. Keep the empty-queue path for a response that really is empty. Smaller form: Catch the probe and throw 'Could not read the ComfyUI queue' instead of substituting an empty queue.
- **Acceptance:** A queue probe that throws should refuse the finish, the same way a null VRAM reading does.
- **Regression tests:** A probe that throws should reject. The existing test that expects a resolved 30000 MiB result has to change with the code. Do not run the finisher.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Finish will refuse when ComfyUI is actually down. That matches the VRAM check, which already refuses when nvidia-smi cannot be read.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

## Phase 2 Make approval and generation refer to the current asset

### AUD-012 — P2

- **File:** `src/app/api/voices/[id]/approve/route.ts` lines 9-12
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The voice-profile approval body defaults by to owner when the field is omitted.
- **Evidence and reproduction:** Parent read the route. The Zod object sets by: z.string().min(1).default("owner"). Verification: POST the route without by and expect a 400. Do not approve a real voice.
- **Consequences:** A request without a reviewer name is stored as an owner approval. If left as it is: The app can record the owner as the approver without the owner typing that name.
- **Affected dependencies:** AGENT-19-003. Same correction phase: AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Require by, with no default. Reject an empty reviewer. Smaller form: Remove the default and keep the minimum length of 1.
- **Acceptance:** An approval records the reviewer's name. It does not fill in the owner.
- **Regression tests:** POST the route without by and expect a 400. Do not approve a real voice.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Clients that omitted by will get a validation error. They should send the reviewer field.
- **Owner approval required:** no. Breaking change justified: true. Disposition: IMPROVE.

### AUD-018 — P2

- **File:** `src/app/api/actors/[id]/approve/route.ts` lines 10-13
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Actor approval defaults a missing reviewer to Oscar. Brand research approval posts the literal Owner. The brief reviewer field starts as Owner, and choosing an older shot version falls back to owner.
- **Evidence and reproduction:** Parent read the actor route. business-profile-intelligence.tsx line 168 sends by Owner. research-brief.tsx line 74 initializes Owner. shot-card.tsx line 63 uses by or owner. Voice approval is already AUD-012. Verification: POST actor approval without by and expect 400. Do not approve a real actor.
- **Consequences:** A request or button can record a named person, or the owner, without that person typing the name. If left as it is: Approvals can be stored under Oscar or Owner without a typed reviewer.
- **Affected dependencies:** AGENT-06, AGENT-07. Same correction phase: AUD-012, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Require a non-empty reviewer on these routes and stop sending a fixed name from the client. Smaller form: Remove the Zod default and the three hardcoded strings. Keep the shared reviewer field.
- **Acceptance:** An approval stores the name the person typed. It does not fill in a person or the owner.
- **Regression tests:** POST actor approval without by and expect 400. Do not approve a real actor.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Clients that omitted the name get a validation error.
- **Owner approval required:** no. Breaking change justified: true. Disposition: IMPROVE.

### AUD-026 — P2

- **File:** `src/lib/quality/gates.ts` lines 75-93
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** applyReview stores whatever reviewer name it is given. decide() refuses the automated name Studio auto-check. The clip gate builds an approval object without that name, so the demotion in effectiveApproval does not run for clips.
- **Evidence and reproduction:** Parent read applyReview, decide(), and clipApprovalCheck. The clip check passes status and pins and omits by. Verification: Unit-test applyReview with the automated name. Do not generate a clip.
- **Consequences:** A caller can store a clip as production-approved under the automated reviewer name, and the edit can treat it as approved while the pins match. If left as it is: An automated reviewer string can pass the production gate for a talking clip.
- **Affected dependencies:** AGENT-20. Same correction phase: AUD-012, AUD-018, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Refuse the automated name inside applyReview, and pass the stored reviewer into the clip gate. Smaller form: One shared name check at the top of applyReview, plus adding by to the object clipApprovalCheck already builds.
- **Acceptance:** Clip approval should refuse the automated reviewer the same way decide() does.
- **Regression tests:** Unit-test applyReview with the automated name. Do not generate a clip.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Clips already stored under that exact automated name would stop counting as approved.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-027 — P2

- **File:** `src/lib/ugc/store.ts` lines 61-67
- **Confidence:** high. Status: confirmed. Category: recovery.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A clip counts as existing when its directory exists. The exclusive media write refuses to replace a file that is already there. The index file can still be missing.
- **Evidence and reproduction:** Parent read ugcClipExists and writeBufferExclusive. The specialist's full crash sequence across scenes and renders was not re-traced. Verification: Fixture: a clip folder without clip.json should not throw already-exists. No GPU.
- **Consequences:** A process that dies after the media file is written and before clip.json is updated can block the next run of that same id. If left as it is: The owner has to move the file by hand before that id can be used again.
- **Affected dependencies:** AGENT-20. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Treat the id as taken only when clip.json parses. Do not delete the orphan file automatically. Smaller form: Require clip.json in ugcClipExists, and keep the exclusive rename.
- **Acceptance:** A retry should attach a finished file, or choose a new id, when the index was never written.
- **Regression tests:** Fixture: a clip folder without clip.json should not throw already-exists. No GPU.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Two writers could pick the same id if the existence check ignores a partial directory. The exclusive rename must stay.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-028 — P2

- **File:** `src/lib/production/references.ts` lines 155-158
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A keyframe reference list admits an actor master when approval.status is the string approved. It does not apply the pin check used for angles.
- **Evidence and reproduction:** Parent read availableReferences. Angle status uses effectiveApproval. This list compares the status string. Verification: Fixture actor with status approved and pins for a different hash. The dry path should refuse. No GPU.
- **Consequences:** A stale approved portrait can condition a still that is not stamped experimental. If left as it is: A portrait approved against an older file can still drive a keyframe.
- **Affected dependencies:** AGENT-20. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Admit the master only through the same pin-aware check the scene review already uses. Smaller form: Replace the status string test with the existing actor reference check.
- **Acceptance:** A production keyframe should refuse a master whose pins no longer match, unless the run is experimental.
- **Regression tests:** Fixture actor with status approved and pins for a different hash. The dry path should refuse. No GPU.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Keyframes that ran on a status-only approval with mismatched pins would start failing until the owner re-approves.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-029 — P2

- **File:** `src/lib/projects/generate.ts` lines 200-203,262
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A talking clip from a file still checks the shot image approval. B-roll from a file still checks only that the file exists and the hash matches.
- **Evidence and reproduction:** Parent read both branches in generate.ts. Verification: Fixture with a pending image approval. The dry path should throw. No GPU.
- **Consequences:** B-roll can be generated from a still nobody has approved, without an experimental stamp. If left as it is: An unapproved uploaded still can be animated as production b-roll.
- **Affected dependencies:** AGENT-20. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Pass the same image approval check into the b-roll gate. Smaller form: Add that one check beside the existing file checks.
- **Acceptance:** An unapproved project still should be refused for b-roll the same way it is refused for a talking clip, unless the run is experimental.
- **Regression tests:** Fixture with a pending image approval. The dry path should throw. No GPU.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** B-roll jobs that used an unapproved file start will refuse until the still is approved or the run is experimental.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-036 — P3

- **File:** `src/lib/ugc/gate.ts` lines 54-56
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The clip use gate treats production_approved as approved. It does not read the technical status. The review function does require a technical pass before it sets production_approved.
- **Evidence and reproduction:** Parent read clipApprovalCheck and applyReview. applyReview throws unless technical validation has passed. A later edit of the saved JSON can separate the two fields. Verification: A fixture clip with production_approved and technical pending should fail the gate. No GPU.
- **Consequences:** A saved clip can say production_approved while technical validation is pending, and the use gate will accept it. If left as it is: A hand-edited or partially written clip record can pass the use gate without a technical pass.
- **Affected dependencies:** AGENT-05. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Have the clip gate require both production_approved and technical_validation_passed. Smaller form: Add the technical status to the check the gate already builds.
- **Acceptance:** A clip whose technical status is no longer a pass should not count as approved.
- **Regression tests:** A fixture clip with production_approved and technical pending should fail the gate. No GPU.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Clips that were approved through the review function stay valid, because that function already required the technical pass.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-040 — P2

- **File:** `scripts/scenes-bg/apply_qa.py` lines 6-16
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The script writes approval status approved onto every latest plate whose angle was not named on the command line. The reviewer string is a builder QA label. The library path is hardcoded to D:\AI-Movie-Studio\_library\scenes-bg.
- **Evidence and reproduction:** Parent read apply_qa.py. It was not executed. Verification: Read the assignment to approval.status. Do not run the script and do not write D:.
- **Consequences:** Running the script rewrites location sidecars on D: as approved for every angle it was not told to reject. If left as it is: One run can mark a set of plates approved without an owner review.
- **Affected dependencies:** AGENT-10. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Remove the approved write. If a verdict file is still useful, write a separate note that cannot satisfy the scene approval gate. Smaller form: Leave the script untracked from daily use and do not run it. Do not delete it during this audit.
- **Acceptance:** A script should not mark a library plate approved. Approval stays with the owner.
- **Regression tests:** Read the assignment to approval.status. Do not run the script and do not write D:.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Stopping the script does not change plates already written. Those stay until the owner reviews them.
- **Owner approval required:** no. Breaking change justified: true. Disposition: REMOVE.

### AUD-047 — P2

- **File:** `src/lib/library/continue.ts` lines 88-91,199-200,252-254
- **Confidence:** high. Status: confirmed. Category: recovery.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A wardrobe board, a location master, and a prop reference each stop when the png is already there. The json record is written after the png. A retry never writes the missing record.
- **Evidence and reproduction:** Parent read the three skip checks and the writes that follow them. This is the same class of gap as AUD-027, on these three generators rather than the clip index. Verification: A fixture png without json should not return skipped. No GPU.
- **Consequences:** A crash after the image write and before the json write leaves an image that every later run skips. If left as it is: The owner has to move the image by hand before that id can be recorded.
- **Affected dependencies:** AGENT-08. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Skip only when the png and its json both exist. Do not delete the image. Smaller form: If the png exists and the json does not, write the json from the png hash and return.
- **Acceptance:** A retry should write the missing sidecar, or it should not treat a png without that sidecar as finished.
- **Regression tests:** A fixture png without json should not return skipped. No GPU.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A png that was intentionally left without a record would gain a pending sidecar. That is the unfinished state the crash already produced.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-056 — P3

- **File:** `AGENTS.md` lines 58
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** AGENTS.md, studio.mdc, and APPROVAL_GATES.md say an experimental clip can never be marked approved. PROMOTION_POLICY.md says the normal review stays closed and promotion is a separate path. promote.ts clears experimental and then applies the ordinary owner review. The one-line rule does not mention that path.
- **Evidence and reproduction:** Parent read AGENTS.md line 58, APPROVAL_GATES.md lines 3-5, PROMOTION_POLICY.md lines 3-14, and promote.ts lines 94-96. The gates file already links to the promotion policy. Verification: An experimental clip still fails ordinary review. Promotion still requires the checks in PROMOTION_POLICY.md. Do not promote a D: clip.
- **Consequences:** An agent that reads only the standing sentence can treat the promotion path as forbidden. The code does not approve a clip while the experimental flag is still set. If left as it is: A later edit can remove promotion to satisfy the absolute sentence.
- **Affected dependencies:** RDP-02. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Add the promotion exception to the standing sentence. Leave preview renders unapprovable. Smaller form: Point the standing sentence at PROMOTION_POLICY.md and leave the policy as the detail.
- **Acceptance:** The standing sentence should say preview renders stay unapprovable, and an experimental clip or scene becomes approved only after promotion clears the experimental flag.
- **Regression tests:** An experimental clip still fails ordinary review. Promotion still requires the checks in PROMOTION_POLICY.md. Do not promote a D: clip.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The change is a sentence. It does not approve any existing clip.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-064 — P2

- **File:** `src/lib/projects/story.ts` lines 46-54
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** When the script text changes, saveStory stores the new lines and sets the script approval to pending_review. Shots keep their approval, audio, takes, and image approval. A line id that still matches stays on the shot. shots.ts places that same recording on the timeline, and captions spell the current narration against it.
- **Evidence and reproduction:** Parent read story.ts lines 46-54 and shots.ts lines 35-40. saveStory does not clear shot.audio or shot.approval. Verification: A fixture save that changes one narration should leave the linked shot without an approved take. Do not render.
- **Consequences:** The owner can change a spoken line and still have an approved take of the previous sentence on that shot. If left as it is: The rendered cut can play the old recording under the new words.
- **Affected dependencies:** RP-04. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** When a line's narration changes, clear the audio and set the linked shots back to pending review. Smaller form: Refuse the save while any linked shot still has a voice take.
- **Acceptance:** A narration change should drop the voice take and the shot approval that were made for the old words, or the save should refuse until those are cleared.
- **Regression tests:** A fixture save that changes one narration should leave the linked shot without an approved take. Do not render.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Editing one word requires a new voice take. That is the safer result.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-065 — P2

- **File:** `src/lib/projects/locations.ts` lines 15
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** setLocations rejects a location only when it has no plates. The error says the location has no approved angles. Any non-empty plate list is accepted, including plates that are not approved.
- **Evidence and reproduction:** Parent read locations.ts lines 11-16. The condition is !l.plates.length. Verification: A location whose only plate is not approved should be refused. Do not write a D: location.
- **Consequences:** A location with only unapproved plates can be saved on the project. The message tells the owner the failure was about approval. If left as it is: An unapproved plate can become the project's set.
- **Affected dependencies:** RP-05. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-068, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Require at least one plate whose status is approved, and keep the current error text. Smaller form: Change the error to 'has no plates' and leave the check as it is.
- **Acceptance:** The check and the error should both require an approved plate, or the error should say the location has no plates.
- **Regression tests:** A location whose only plate is not approved should be refused. Do not write a D: location.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Projects that saved a location before its plate was approved would need an approved plate before the next save.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-068 — P2

- **File:** `src/app/projects/[id]/advanced/page.tsx` lines 168
- **Confidence:** high. Status: confirmed. Category: generation.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The advanced page posts Generate clip with only { step: 'clip' }. The route leaves benchmarkId and seed optional. prepareTalkingClip stores no benchmark when the id is missing and then uses a random seed. The clip queue sends benchmark b1-cp3b-official-two-stage and seed 42 for a talking shot. The advanced run is not marked experimental.
- **Evidence and reproduction:** Parent read advanced/page.tsx line 168, the generate route lines 9-16, generate.ts lines 206-220, plan.ts lines 41-70, and clip-queue.ts PROVEN_TALKING. No GPU job was started. Verification: The advanced button body should include the B1 id and seed 42, or experimental true. Do not submit a graph.
- **Consequences:** Generate clip on the advanced page can submit a non-experimental talking clip that is not the B1 benchmark. If left as it is: A clip from that button can be reviewed as a normal production take without the proven settings.
- **Affected dependencies:** RESUME-APP-002. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-073, AUD-075, AUD-078, AUD-080.
- **Correction:** Send PROVEN_TALKING from the advanced talking-clip button, or mark that button experimental. Smaller form: Have the route apply the B1 benchmark and seed 42 when the body omits them and the shot is talking.
- **Acceptance:** A talking clip started from the advanced page should use the same proven benchmark and seed as the production queue, or it should be marked experimental.
- **Regression tests:** The advanced button body should include the B1 id and seed 42, or experimental true. Do not submit a graph.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** An advanced user who wanted a random seed would need to pass one. The button does not offer that today.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-073 — P2

- **File:** `src/lib/production/plan-edit.ts` lines 44-48
- **Confidence:** high. Status: confirmed. Category: edit.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** patchPlan sets a shot's role to scene-master when its id is a scene masterShotId. It never sets that role back to shot. The default cut list in shots.ts omits every scene-master.
- **Evidence and reproduction:** Parent read plan-edit.ts lines 44-48 and shots.ts line 26. The comment on line 44 says a scene-master is left out of the default edit. Verification: A fixture that moves masterShotId from shot A to shot B should leave A as role shot. Do not render.
- **Consequences:** A shot that stops being the scene master stays out of the default edit. If left as it is: A former master disappears from the cut list after the plan is saved again.
- **Affected dependencies:** RESUME-A-003. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-075, AUD-078, AUD-080.
- **Correction:** Set role to shot when the id is no longer in the master set, then set scene-master only for the current masters. Smaller form: Derive the role at read time from masterShotId and stop storing it.
- **Acceptance:** Moving or clearing masterShotId should return the previous shot to role shot.
- **Regression tests:** A fixture that moves masterShotId from shot A to shot B should leave A as role shot. Do not render.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A shot that was intentionally left as scene-master without a masterShotId would re-enter the edit.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-075 — P2

- **File:** `src/lib/comfy/jobs.ts` lines 94-98
- **Confidence:** high. Status: confirmed. Category: generation.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** pickOutput accepts the first file whose subfolder and filename start with the expected prefix. There is no boundary after the prefix. A filename such as board-v2 starts with the prefix board.
- **Evidence and reproduction:** Parent read jobs.ts lines 88-99. The test is full.startsWith(expectedPrefix). Verification: A file named board-v2.png should be refused when the prefix is board. Do not call ComfyUI.
- **Consequences:** A later job that shares the stem can be imported as the earlier job's output. If left as it is: A wardrobe board and a board-v2 file can be confused when both are in the history entry.
- **Affected dependencies:** RESUME-A-005. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-078, AUD-080.
- **Correction:** Require the prefix to be followed by the end of the string or by a slash. Smaller form: Compare the filename to the exact prefix plus the extension the node was asked to write.
- **Acceptance:** The imported file should match the job prefix at a path boundary, not as a string prefix of a longer name.
- **Regression tests:** A file named board-v2.png should be refused when the prefix is board. Do not call ComfyUI.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A prefix that was intentionally a partial stem would stop matching. Current jobs use a directory prefix.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-078 — P2

- **File:** `src/lib/scenes/register.ts` lines 104-108
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** replaceSceneImage sets experimental to the passed boolean, or to false when the option is omitted. It also clears promotion and sets approval back to pending. The scene image route treats a missing experimental field as false. A later ordinary review can approve that version. Promotion is no longer required.
- **Evidence and reproduction:** Parent read register.ts lines 99-110 and the scene image route line 16. The route defaults experimental to false. Verification: Replacing an experimental scene image with no experimental field should leave experimental true. Do not write a D: scene.
- **Consequences:** Uploading a new still for an experimental scene makes the next version eligible for ordinary approval. If left as it is: An experiment can become a normal scene through an image replace.
- **Affected dependencies:** LIBB-005. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-080.
- **Correction:** Keep scene.experimental when the form field is omitted. Set false only when the field is explicitly false. Smaller form: Have the route send the scene's current experimental flag when the form omits the field.
- **Acceptance:** Replacing the image on an experimental scene should leave the experimental flag set unless the caller is the promotion path.
- **Regression tests:** Replacing an experimental scene image with no experimental field should leave experimental true. Do not write a D: scene.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A caller that omitted the field in order to clear the flag would need to send false.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-080 — P3

- **File:** `src/lib/ugc/promote.ts` lines 55-59
- **Confidence:** high. Status: confirmed. Category: approval.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The stored-workflow check joins ugcDir(clip.id) with repro.workflowFile and passes when that path exists. It does not use resolveUnder, and it does not require the file to be the clip's workflow.api.json. The reason text still says that file is missing.
- **Evidence and reproduction:** Parent read promote.ts lines 55-59. path.join is the only path check. The fingerprint check does not read this file. Reassessed 2026-12-14. The promote request cannot change workflowFile, and the other promotion checks still run. The exists() join remains a weak check. Lowered from P2. Verification: A fixture workflowFile of clip.mp4 should fail the workflow check. Do not promote a D: clip.
- **Consequences:** A workflowFile of the clip video, or a path that leaves the clip directory and names some other existing file, satisfies the workflow requirement. If left as it is: Promotion can proceed after the graph file is gone.
- **Affected dependencies:** LIBB-006. Same correction phase: AUD-012, AUD-018, AUD-026, AUD-027, AUD-028, AUD-029, AUD-036, AUD-040, AUD-047, AUD-056, AUD-064, AUD-065, AUD-068, AUD-073, AUD-075, AUD-078.
- **Correction:** Resolve workflow.api.json with resolveUnder inside the clip directory and require that path. Smaller form: Accept the check only when workflowFile is exactly workflow.api.json.
- **Acceptance:** Promotion should require workflow.api.json inside that clip directory.
- **Regression tests:** A fixture workflowFile of clip.mp4 should fail the workflow check. Do not promote a D: clip.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A clip that stored the graph under another name would need that name moved to workflow.api.json.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

## Phase 1 Stop a read or a partial body from replacing a record

### AUD-019 — P2

- **File:** `src/lib/projects/store.ts` lines 51-55
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** updateProject parses the request body as a full project input. Omitted fields receive schema defaults, including brandId null and shots empty, then those defaults replace the saved project.
- **Evidence and reproduction:** Parent read updateProject and ProjectInputSchema. schema.ts sets brandId default null and shots default empty. PUT /api/projects/[id] passes the raw JSON through. Verification: Fixture: PUT a body with only the title and expect brandId and shots to remain. Do not write a D: project.
- **Consequences:** A small JSON body can clear the brand and the shot list. If left as it is: One incomplete save can wipe the plan. Renders and history are kept.
- **Affected dependencies:** AGENT-09. Same correction phase: AUD-034, AUD-038, AUD-045, AUD-046, AUD-062, AUD-069, AUD-070, AUD-074.
- **Correction:** Merge only keys present on the body, after reading the current project. Smaller form: Reject a body that does not include brandId and shots, so a partial write cannot succeed.
- **Acceptance:** A partial body should change only the fields that were sent.
- **Regression tests:** Fixture: PUT a body with only the title and expect brandId and shots to remain. Do not write a D: project.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** Callers that relied on defaults for a new field must send that field.
- **Owner approval required:** no. Breaking change justified: true. Disposition: IMPROVE.

### AUD-034 — P2

- **File:** `src/lib/projects/claims.ts` lines 26-37
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** Claim ids are not required to be unique. Reviewing one id updates every claim with that id. The render check keeps only the last claim with that id.
- **Evidence and reproduction:** Parent read reviewClaim and claimChecks. The schema is an array of claim objects with no unique-id check. Verification: Fixture with two claims sharing an id. reviewClaim should not mark both, or the schema should refuse the file.
- **Consequences:** One approval can mark two different sentences verified, while the edit gate judges only the last one. If left as it is: A duplicated id can approve a sentence the edit never checks, or hide one it does.
- **Affected dependencies:** AGENT-05. Same correction phase: AUD-019, AUD-038, AUD-045, AUD-046, AUD-062, AUD-069, AUD-070, AUD-074.
- **Correction:** Refuse a project whose claim ids repeat. Review the matching row by index only if a legacy file already has duplicates. Smaller form: Reject duplicate ids in the project schema.
- **Acceptance:** One id should mean one claim, and one review should change that claim only.
- **Regression tests:** Fixture with two claims sharing an id. reviewClaim should not mark both, or the schema should refuse the file.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** An existing project with duplicate ids would fail to load until the ids are made unique.
- **Owner approval required:** no. Breaking change justified: true. Disposition: IMPROVE.

### AUD-038 — P3

- **File:** `src/lib/projects/store.ts` lines 35-41
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** writeProject replaces the whole project file. It does not compare a revision. Callers read the project, change it, and write it back.
- **Evidence and reproduction:** Parent read writeProject. There is no revision field in that function. This is separate from AUD-019, which is a partial body filling defaults. Verification: Two fixture writes from the same read. The second should fail or merge. Do not write a D: project.
- **Consequences:** Two overlapping saves in one process can drop whichever update writes first. If left as it is: A voice batch and a shot save can each drop the other's change.
- **Affected dependencies:** AGENT-02. Same correction phase: AUD-019, AUD-034, AUD-045, AUD-046, AUD-062, AUD-069, AUD-070, AUD-074.
- **Correction:** Keep an updatedAt check and refuse the write when the file is newer than the copy that was edited. Smaller form: Serialize project writes in one in-process queue.
- **Acceptance:** A save should fail or retry when the file changed after it was read.
- **Regression tests:** Two fixture writes from the same read. The second should fail or merge. Do not write a D: project.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A stale editor tab will get an error instead of silently overwriting newer work.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-045 — P2

- **File:** `src/lib/provenance/store.ts` lines 56-67
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** A provenance reference is copied straight to inputs/<hash><ext>. If that path already exists, the copy is skipped. The destination is not hashed. A crash during the copy leaves a short file at the final name, and the next call keeps it.
- **Evidence and reproduction:** Parent read keepInput. copyFile writes the final path. stat success is the only check. No D: provenance file was opened. Verification: A fixture destination that is shorter than the source should be replaced. Do not write the D: provenance folder.
- **Consequences:** A truncated copy is kept under the source hash. Later opens use that short file. If left as it is: One interrupted copy can poison that reference for later opens.
- **Affected dependencies:** AGENT-08. Same correction phase: AUD-019, AUD-034, AUD-038, AUD-046, AUD-062, AUD-069, AUD-070, AUD-074.
- **Correction:** Copy to a temp name, hash it, and rename it only when the hash matches. If the destination exists, replace it when its hash differs. Smaller form: Skip an existing file only when its size equals the source size.
- **Acceptance:** The stored file should match the source hash before it is treated as the reference.
- **Regression tests:** A fixture destination that is shorter than the source should be replaced. Do not write the D: provenance folder.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A destination whose hash does not match gets rewritten. Complete copies stay.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-046 — P3

- **File:** `src/lib/storage/atomic.ts` lines 21-28
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** writeBufferExclusive treats an access failure as missing, then renames a temp file onto the destination. Two overlapping creates of a new file can both pass the access check. The last rename wins. A file that already exists is refused.
- **Evidence and reproduction:** Parent read writeBufferExclusive and writeBufferAtomic. The two-caller probe in the specialist evidence was not repeated. The second pack job through the GPU lock is already AUD-032. Reassessed 2026-12-14. writeBufferExclusive throws when the path already exists. The remaining case is two creators of a path that was absent. Lowered from P2. Verification: Two overlapping calls in a temp directory. One should fail and the surviving bytes should be the first call. Do not write D:.
- **Consequences:** Two creates of the same new image can replace each other. A sidecar written by only one of them can then describe the other bytes. If left as it is: A double-fired create can replace the file the helper says it will not replace.
- **Affected dependencies:** AGENT-08. Same correction phase: AUD-019, AUD-034, AUD-038, AUD-045, AUD-062, AUD-069, AUD-070, AUD-074.
- **Correction:** Publish with a link that fails when the destination exists, and delete the temp if the link fails. Smaller form: Open the destination with the exclusive-create flag. A crash can still leave a short file, which AUD-045 also covers.
- **Acceptance:** The first creator publishes the file. A second creator fails and leaves the first bytes in place.
- **Regression tests:** Two overlapping calls in a temp directory. One should fail and the surviving bytes should be the first call. Do not write D:.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A caller that relied on last-write-wins will receive the refusal.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-062 — P2

- **File:** `src/lib/projects/write-story.ts` lines 16, 55-59
- **Confidence:** high. Status: confirmed. Category: story-brief.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** productionNarrative says the selected title stays the title. importDirector then copies a paste TOPIC onto brief.topic when the brief is not locked. After that, writeStory writes the project again and puts back the display name, brand, and locations from the project read before the model call.
- **Evidence and reproduction:** Parent read write-story.ts lines 16-20 and 46-61, and apply.ts lines 194-196. The location list written back is p.locations from before generate(). Verification: A fixture paste with a different TOPIC should leave brief.topic unchanged when called from writeStory. Do not call the writer model.
- **Consequences:** The writer can replace the confirmed title. A location change made during the call is discarded. If left as it is: Write the story can rename the project the owner already confirmed, and can drop a location chosen during the wait.
- **Affected dependencies:** RP-02. Same correction phase: AUD-019, AUD-034, AUD-038, AUD-045, AUD-046, AUD-069, AUD-070, AUD-074.
- **Correction:** Keep brief.topic when the paste runs from writeStory. Re-read locations immediately before the final write, and keep the newer list. Smaller form: Set briefLocked for topic before importDirector, and stop restoring locations from the stale project.
- **Acceptance:** The selected title should survive the writer import unless the brief is locked for another reason. A location saved while the writer is running should not be replaced by the earlier list.
- **Regression tests:** A fixture paste with a different TOPIC should leave brief.topic unchanged when called from writeStory. Do not call the writer model.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A paste that was meant to retitle the project from the writer page would keep the old title.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-069 — P3

- **File:** `src/app/api/actors/[id]/route.ts` lines 32-35
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** PATCH writes displayName, appearance, and personality when those keys are valid, and only then parses casting. A body with a valid name and a casting value the schema rejects renames the actor and then returns the validation error.
- **Evidence and reproduction:** Parent read the actor route lines 25-36. updateActorText runs before CastingSchema.partial(). Verification: A fixture PATCH with a valid name and an over-long goodFor should leave the actor unchanged.
- **Consequences:** A rejected casting edit can still rename the actor. If left as it is: One bad casting field still applies the name change.
- **Affected dependencies:** RESUME-APP-003. Same correction phase: AUD-019, AUD-034, AUD-038, AUD-045, AUD-046, AUD-062, AUD-070, AUD-074.
- **Correction:** Parse casting before either write. Write text and casting only after both parses succeed. Smaller form: Parse the whole body first and return the validation error before updateActorText.
- **Acceptance:** The actor file should change only when the whole patch is valid.
- **Regression tests:** A fixture PATCH with a valid name and an over-long goodFor should leave the actor unchanged.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A client that relied on the partial write will get no write until the casting value is valid.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-070 — P3

- **File:** `src/app/api/brands/route.ts` lines 8-10
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** GET catches a failure from listProjects and continues with an empty id list. listBrands merges project brand ids into the brand list. An empty list omits brands that exist only as a project brandId, and the response looks like a normal empty project index.
- **Evidence and reproduction:** Parent read brands/route.ts lines 8-10 and listBrands in store.ts lines 29-30. Verification: A listProjects rejection should not return HTTP 200 with an empty project-brand set.
- **Consequences:** A project-index failure hides brands that are known only from projects, and the page does not say the index failed. If left as it is: The brand page can look complete while project-only brands are missing.
- **Affected dependencies:** RESUME-APP-004. Same correction phase: AUD-019, AUD-034, AUD-038, AUD-045, AUD-046, AUD-062, AUD-069, AUD-074.
- **Correction:** Let listProjects throw, and return that error from the route. Smaller form: Return the brands plus an error field when the project index cannot be read.
- **Acceptance:** A failed project index should be an error, not an empty brand list.
- **Regression tests:** A listProjects rejection should not return HTTP 200 with an empty project-brand set.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A disk error on the project index becomes a visible failure instead of a short list.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-074 — P2

- **File:** `src/lib/brands/topic-history.ts` lines 38-46, 96-104
- **Confidence:** high. Status: confirmed. Category: data-integrity.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** readRaw returns an empty brands map when topic-history.json fails to parse or fails the schema. The catch comment says the file is new. appendConfirmedTopic then writes that empty map plus the new row over the file.
- **Evidence and reproduction:** Parent read topic-history.ts lines 38-46 and 96-104. safeParse failure falls through to the empty map. writeJsonAtomic follows. Verification: A fixture file with invalid JSON should still be on disk after a failed append. Do not write the D: brand folder.
- **Consequences:** One invalid history file loses every saved topic the next time a topic is confirmed. If left as it is: The used-topic list can collapse to a single confirmation.
- **Affected dependencies:** RESUME-A-006. Same correction phase: AUD-019, AUD-034, AUD-038, AUD-045, AUD-046, AUD-062, AUD-069, AUD-070.
- **Correction:** Throw when the file exists and does not parse. Use the empty map only when the file is missing. Smaller form: Write the new row to a sibling file and leave the unreadable file in place.
- **Acceptance:** A corrupt history file should fail the append. It should not be replaced by one new row.
- **Regression tests:** A fixture file with invalid JSON should still be on disk after a failed append. Do not write the D: brand folder.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** A genuinely new missing file still starts empty. A broken file starts raising an error instead.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

## Phase 5 Make tests fail when the safeguard is removed

### AUD-085 — P3

- **File:** `src/components/start-project-files/workflow-guards.test.ts` lines 41-49
- **Confidence:** high. Status: confirmed. Category: testing.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The delayed confirm tests call simulateConfirm, a local copy. The comment says it mirrors confirmTopic. confirmTopic in start-project.tsx is not imported. confirmStillValid is tested on its own.
- **Evidence and reproduction:** Parent read workflow-guards.test.ts lines 41-49. The helper is defined in the test file. Verification: The test file should import the function the page calls. Do not confirm a D: project.
- **Consequences:** The confirm click can drift from the copy and the suite still passes. If left as it is: A regression in confirmTopic is invisible to this file.
- **Affected dependencies:** RESUME-TESTS-003. Same correction phase: AUD-086.
- **Correction:** Import the guard the page uses, or move the delayed-confirm steps into that module and test them there. Smaller form: Delete the simulated copy and keep the confirmStillValid tests, and say the click itself is not covered.
- **Acceptance:** A change to the real confirm handler should fail a test that calls that handler.
- **Regression tests:** The test file should import the function the page calls. Do not confirm a D: project.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The test has to render or call the real function. It should still use a fake fetch.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.

### AUD-086 — P3

- **File:** `src/lib/projects/identity-flow.test.ts` lines 11-19
- **Confidence:** high. Status: confirmed. Category: testing.
- **Baseline:** File matches the frozen baseline except where a finding says otherwise.
- **Root cause:** The non-dry keyframe test replaces runWorkflow with a counter and replaces assertQueueIdle and assertModelFiles with empty functions. It expects one run and a saved identity verdict. It does not expect a refusal when the queue is busy.
- **Evidence and reproduction:** Parent read identity-flow.test.ts lines 8-35. The preflight mock is an empty async function. Verification: A thrown assertQueueIdle should reject before runs increments.
- **Consequences:** Removing the queue check from the keyframe path stays green. If left as it is: The only non-dry keyframe test does not notice a missing idle check.
- **Affected dependencies:** RESUME-TESTS-006. Same correction phase: AUD-085.
- **Correction:** Add one case where assertQueueIdle throws and generateLockedKeyframe rejects. Keep the fake image. Smaller form: Leave this test on the identity verdict and add the queue refusal next to the other preflight tests.
- **Acceptance:** A busy queue should reject this path. The identity verdict can still be tested with a fake image.
- **Regression tests:** A thrown assertQueueIdle should reject before runs increments.
- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.
- **Correction risk:** The new case needs a mock that throws. It does not need a GPU.
- **Owner approval required:** no. Breaking change justified: false. Disposition: IMPROVE.
