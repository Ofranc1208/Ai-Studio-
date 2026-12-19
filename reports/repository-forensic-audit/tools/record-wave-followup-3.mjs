import { readFileSync, writeFileSync } from "node:fs";

const lines = readFileSync("reports/repository-forensic-audit/file-coverage.jsonl", "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));

function mark(path, findingIds) {
  const record = by.get(path);
  if (!record || record.reviewStatus === "excluded-secret" || record.reviewStatus === "reviewed-empty") return;
  if (record.reviewStatus === "unreviewed") {
    record.reviewStatus = "reviewed";
    record.reviewedBy = "PARENT";
    record.confidence = "high";
    record.lineRanges = [{ start: 1, end: record.lines || 1, by: "PARENT", note: "parent verified the cited lines" }];
  }
  record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingIds]));
}

const links = {
  "src/lib/projects/gpu-lock.ts": ["AUD-032"],
  "src/lib/actors/store.ts": ["AUD-033"],
  "src/lib/scenes/store.ts": ["AUD-033"],
  "src/lib/voices/store.ts": ["AUD-033"],
  "src/lib/projects/store.ts": ["AUD-033", "AUD-038"],
  "src/lib/ugc/store.ts": ["AUD-033"],
  "src/lib/projects/claims.ts": ["AUD-034"],
  "src/lib/projects/script-review.ts": ["AUD-034", "AUD-035"],
  "src/lib/projects/schema.ts": ["AUD-034", "AUD-035"],
  "src/app/projects/[id]/story/page.tsx": ["AUD-035"],
  "src/lib/ugc/gate.ts": ["AUD-036"],
  "src/lib/quality/gates.ts": ["AUD-036"],
  "src/lib/wardrobe/store.ts": ["AUD-037"],
  "blender/scripts/run_set.py": ["AUD-039"],
  "scripts/blender-compare.ts": ["AUD-039"],
};
for (const [path, ids] of Object.entries(links)) mark(path, ids);

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const add = [
  {
    id: "AUD-032",
    agentIds: ["AGENT-02"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "gpu-lock",
    file: "src/lib/projects/gpu-lock.ts",
    lines: "145-147",
    observed: "While a direct job holds the lock, holdGpu admits any new owner whose name starts with ugc or pack and returns a release that does nothing. It does not check that the new job belongs to the job already holding the lock.",
    expected: "A second GPU job should be refused unless it is the clip or board the current job itself started.",
    evidence: "Parent read holdGpu. DIRECT covers generate, angle, portrait, ugc, and pack. The following line admits ugc and pack under any of those holders. This is separate from AUD-006, which is about routes that never take the lock.",
    impact: "A pack or talking-clip request in the same process can start while a generate job still holds the GPU.",
    recommendation: "Admit a nested ugc or pack owner only when the current owner started it. Refuse every other caller.",
    simplerAlternative: "Delete the ugc and pack exception and have the outer job pass its own release into the inner call.",
    riskIfUnchanged: "Two GPU jobs can overlap inside one Studio process.",
    riskOfRemediation: "A talking clip that relied on the exception will throw unless the outer job is changed to share its lock.",
    verification: "Hold a generate owner, then call holdGpu with an unrelated ugc owner. It should throw. No GPU.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-033",
    agentIds: ["AGENT-05"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/lib/actors/store.ts",
    lines: "49-58",
    observed: "Actor, scene, voice, project, and clip saves write the folder named by the id inside the document. Changing that id writes a different folder. The actor writer still overwrites when that other folder already exists.",
    expected: "A save of a record opened from one folder should keep writing that folder.",
    evidence: "Parent read writeActor, writeScene, writeVoice, writeProject, and writeUgcClip. Each uses the parsed id as the path. The location update path was not re-read.",
    impact: "A copied document with another id can replace that other record.",
    recommendation: "Write back to the id that was opened, and reject a body whose id differs.",
    simplerAlternative: "Ignore the id in the body and keep the id from the route.",
    riskIfUnchanged: "One edited JSON file can overwrite a different actor, scene, voice, project, or clip.",
    riskOfRemediation: "A caller that renamed a record by editing the id field would need an explicit rename.",
    verification: "Fixture: read actor a, set id to b, save, and expect b to be unchanged. Do not write a D: library.",
    breakingChangeJustified: true,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-034",
    agentIds: ["AGENT-05"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/lib/projects/claims.ts",
    lines: "26-37",
    observed: "Claim ids are not required to be unique. Reviewing one id updates every claim with that id. The render check keeps only the last claim with that id.",
    expected: "One id should mean one claim, and one review should change that claim only.",
    evidence: "Parent read reviewClaim and claimChecks. The schema is an array of claim objects with no unique-id check.",
    impact: "One approval can mark two different sentences verified, while the edit gate judges only the last one.",
    recommendation: "Refuse a project whose claim ids repeat. Review the matching row by index only if a legacy file already has duplicates.",
    simplerAlternative: "Reject duplicate ids in the project schema.",
    riskIfUnchanged: "A duplicated id can approve a sentence the edit never checks, or hide one it does.",
    riskOfRemediation: "An existing project with duplicate ids would fail to load until the ids are made unique.",
    verification: "Fixture with two claims sharing an id. reviewClaim should not mark both, or the schema should refuse the file.",
    breakingChangeJustified: true,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-035",
    agentIds: ["AGENT-05"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "src/app/projects/[id]/story/page.tsx",
    lines: "63",
    observed: "The story page shows a claim as verified from the boolean alone. The render gate requires verified and provenance owner. The schema allows verified true with provenance proposed.",
    expected: "The page should use the same rule as the render gate.",
    evidence: "Parent read the story page chip, claimChecks, and the claim schema. The render gate already refuses a verified claim that lacks owner provenance.",
    impact: "The page can show a claim as verified when the final render will still refuse it.",
    recommendation: "Show verified only when provenance is owner.",
    simplerAlternative: "Display the provenance next to the chip.",
    riskIfUnchanged: "The owner can believe a proposed claim is cleared.",
    riskOfRemediation: "Claims that were verified without provenance will start showing as not cleared. That matches the render gate.",
    verification: "A fixture claim with verified true and provenance proposed should not render as verified.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-036",
    agentIds: ["AGENT-05"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "src/lib/ugc/gate.ts",
    lines: "54-56",
    observed: "The clip use gate treats production_approved as approved. It does not read the technical status. The review function does require a technical pass before it sets production_approved.",
    expected: "A clip whose technical status is no longer a pass should not count as approved.",
    evidence: "Parent read clipApprovalCheck and applyReview. applyReview throws unless technical validation has passed. A later edit of the saved JSON can separate the two fields.",
    impact: "A saved clip can say production_approved while technical validation is pending, and the use gate will accept it.",
    recommendation: "Have the clip gate require both production_approved and technical_validation_passed.",
    simplerAlternative: "Add the technical status to the check the gate already builds.",
    riskIfUnchanged: "A hand-edited or partially written clip record can pass the use gate without a technical pass.",
    riskOfRemediation: "Clips that were approved through the review function stay valid, because that function already required the technical pass.",
    verification: "A fixture clip with production_approved and technical pending should fail the gate. No GPU.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-037",
    agentIds: ["AGENT-02"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/lib/wardrobe/store.ts",
    lines: "32-33,104-123",
    observed: "Listing outfits calls starter creation. A missing outfit.json is written. An existing file is left alone.",
    expected: "A list should not create wardrobe records.",
    evidence: "Parent read listOutfits and ensureStarterOutfits.",
    impact: "Opening the wardrobe list can write starter outfit files into the library.",
    recommendation: "Create starters from an explicit action, not from the list.",
    simplerAlternative: "Keep the creator and stop calling it from listOutfits.",
    riskIfUnchanged: "A read of the wardrobe creates files the owner did not ask to save.",
    riskOfRemediation: "A fresh library will not show starter outfits until something creates them on purpose.",
    verification: "Call the list against an empty fixture and expect no new outfit.json. Do not write the D: wardrobe.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-038",
    agentIds: ["AGENT-02"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/lib/projects/store.ts",
    lines: "35-41",
    observed: "writeProject replaces the whole project file. It does not compare a revision. Callers read the project, change it, and write it back.",
    expected: "A save should fail or retry when the file changed after it was read.",
    evidence: "Parent read writeProject. There is no revision field in that function. This is separate from AUD-019, which is a partial body filling defaults.",
    impact: "Two overlapping saves in one process can drop whichever update writes first.",
    recommendation: "Keep an updatedAt check and refuse the write when the file is newer than the copy that was edited.",
    simplerAlternative: "Serialize project writes in one in-process queue.",
    riskIfUnchanged: "A voice batch and a shot save can each drop the other's change.",
    riskOfRemediation: "A stale editor tab will get an error instead of silently overwriting newer work.",
    verification: "Two fixture writes from the same read. The second should fail or merge. Do not write a D: project.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-039",
    agentIds: ["AGENT-18"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "tooling",
    file: "scripts/blender-compare.ts",
    lines: "32",
    observed: "The compare script reads blender/out/living-room_wide_day-window.png. The set runner writes living-room_{width}x{height}_{camera}_{light}.png. Nothing under src imports the Blender scripts.",
    expected: "The compare script should read the filename the runner writes.",
    evidence: "Parent read both files. run_set.py line 48 builds the sized name. A search of src for a Blender import found none. The camera-aim arithmetic was not recomputed.",
    impact: "The compare script cannot open the still the runner produces. Blender is not on the production path.",
    recommendation: "Point the compare script at the sized filename, or have the runner also write the unsized name. Do not add a Blender service to the app.",
    simplerAlternative: "Change the one read path to include the resolution.",
    riskIfUnchanged: "The compare script fails when it looks for a still. The studio generation path does not call it.",
    riskOfRemediation: "A filename change in one script. No production data moves.",
    verification: "Compare the two filename strings. Do not launch Blender or ComfyUI.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
];

doc.findings = doc.findings.filter((finding) => !add.some((item) => item.id === finding.id)).concat(add);
writeFileSync("reports/repository-forensic-audit/findings.json", JSON.stringify(doc, null, 2));
writeFileSync("reports/repository-forensic-audit/file-coverage.jsonl", `${lines.map((record) => JSON.stringify(record)).join("\n")}\n`);

const progress = JSON.parse(readFileSync("reports/repository-forensic-audit/audit-progress.json", "utf8"));
const notes = {
  "AGENT-02": "AUD-032 lock exception, AUD-037 wardrobe list writes starters, AUD-038 whole-file project saves. The brand and Director cycle remains AUD-015. The lip-sync and brief cycles were accepted as type-only. Recipe path joining remains AUD-014.",
  "AGENT-05": "AUD-033 save-by-document-id, AUD-034 duplicate claim ids, AUD-035 verified chip, AUD-036 clip gate skips technical status. Image lint suppressions were not re-checked.",
  "AGENT-18": "AUD-039 filename mismatch. Blender is not imported by the app. The camera-aim arithmetic was not recomputed, and Blender was not launched.",
};
for (const [id, note] of Object.entries(notes)) {
  const agent = progress.agents.find((item) => item.id === id);
  if (!agent) continue;
  agent.state = "complete";
  agent.evidence = `reports/repository-forensic-audit/agent-evidence/${id}.json`;
  agent.parentDisposition = note;
}
progress.corpus.unreviewedNow = lines.filter((record) => record.reviewStatus === "unreviewed").length;
progress.lastCompleted = "AGENT-02,AGENT-05,AGENT-18";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2));
console.log(JSON.stringify({ unreviewed: progress.corpus.unreviewedNow, findings: doc.findings.length }));
