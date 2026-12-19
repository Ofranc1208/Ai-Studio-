import { readFileSync, writeFileSync } from "node:fs";

const coveragePath = "reports/repository-forensic-audit/file-coverage.jsonl";
const packs = [
  "reports/repository-forensic-audit/agent-evidence/RESUME-pack-docs-checkpoints.json",
  "reports/repository-forensic-audit/agent-evidence/RESUME-pack-docs-handbook.json",
  "reports/repository-forensic-audit/agent-evidence/RESUME-pack-src-lib-a.json",
  "reports/repository-forensic-audit/agent-evidence/RESUME-pack-src-lib-b.json",
  "reports/repository-forensic-audit/agent-evidence/RESUME-pack-recipes-scripts-config.json",
];
const lines = readFileSync(coveragePath, "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));
const parentVerified = new Set([
  "src/lib/production/compiler.ts",
  "src/lib/production/plan-edit.ts",
  "src/lib/projects/shots.ts",
  "src/lib/brands/topic-history.ts",
  "src/lib/comfy/jobs.ts",
  "src/lib/stories/store.ts",
  "src/lib/ugc/inputs.ts",
  "src/lib/scenes/register.ts",
  "src/app/api/scenes/[id]/image/route.ts",
  "scripts/wardrobe-after.ts",
  "src/lib/ugc/promote.ts",
  "docs/09-runbooks/TROUBLESHOOTING.md",
  "docs/CURRENT_STATE.md",
  "docs/08-checkpoints/ENGINEERING_BOARD.md",
]);
const findingLinks = {
  "src/lib/production/compiler.ts": ["AUD-072"],
  "src/lib/production/plan-edit.ts": ["AUD-073"],
  "src/lib/projects/shots.ts": ["AUD-073"],
  "src/lib/brands/topic-history.ts": ["AUD-074"],
  "src/lib/comfy/jobs.ts": ["AUD-075"],
  "src/lib/stories/store.ts": ["AUD-076"],
  "src/lib/ugc/inputs.ts": ["AUD-077"],
  "src/lib/scenes/register.ts": ["AUD-078"],
  "src/app/api/scenes/[id]/image/route.ts": ["AUD-078"],
  "scripts/wardrobe-after.ts": ["AUD-079"],
  "src/lib/ugc/promote.ts": ["AUD-080"],
  "docs/09-runbooks/TROUBLESHOOTING.md": ["AUD-081"],
  "docs/CURRENT_STATE.md": ["AUD-082"],
  "docs/08-checkpoints/ENGINEERING_BOARD.md": ["AUD-083"],
};

let marked = 0;
let missing = 0;
const seen = new Set();
for (const packPath of packs) {
  const evidence = JSON.parse(readFileSync(packPath, "utf8"));
  for (const file of evidence.filesRead) {
    if (seen.has(file.path)) continue;
    seen.add(file.path);
    const record = by.get(file.path);
    if (!record) {
      missing += 1;
      continue;
    }
    if (record.reviewStatus === "excluded-secret" || record.reviewStatus === "reviewed-empty") continue;
    const incoming = file.status === "sectioned" ? "sectioned" : "reviewed";
    if (record.reviewStatus === "unreviewed" || (record.reviewStatus === "sectioned" && incoming === "reviewed")) {
      record.reviewStatus = incoming;
      marked += 1;
    } else if (record.reviewStatus === "unreviewed") {
      record.reviewStatus = incoming;
      marked += 1;
    }
    if (record.reviewStatus === "unreviewed") {
      record.reviewStatus = incoming;
      marked += 1;
    }
    const parent = parentVerified.has(file.path);
    if (!String(record.reviewedBy || "").startsWith("PARENT")) {
      record.reviewedBy = parent ? `PARENT+${evidence.pack}` : evidence.pack;
      record.confidence = parent ? "high" : "medium";
    }
    const ranges = Array.isArray(file.ranges)
      ? file.ranges.map((range) => {
          if (Array.isArray(range)) return { start: range[0], end: range[1] };
          const match = String(range).match(/(\d+)-(\d+)/);
          return match ? { start: Number(match[1]), end: Number(match[2]) } : { start: 1, end: file.linesRead || record.lines || 1 };
        })
      : [{ start: 1, end: record.lines || file.linesRead || 1 }];
    record.lineRanges = ranges.map((range) => ({ ...range, by: record.reviewedBy, note: parent ? "parent re-read the cited lines" : incoming === "sectioned" ? "specialist read the listed ranges" : "specialist listed the file as read; parent did not re-read the whole file" }));
    if (findingLinks[file.path]) record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingLinks[file.path]]));
  }
}
writeFileSync(coveragePath, lines.map((record) => JSON.stringify(record)).join("\n") + "\n");

const inventoryPath = "reports/repository-forensic-audit/documentation-inventory.json";
const inventory = JSON.parse(readFileSync(inventoryPath, "utf8"));
if (Array.isArray(inventory)) {
  for (const record of inventory) {
    if (!seen.has(record.path)) continue;
    const coverage = by.get(record.path);
    if (!coverage) continue;
    record.reviewStatus = coverage.reviewStatus;
    record.reviewedBy = coverage.reviewedBy;
    if (findingLinks[record.path]) record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingLinks[record.path]]));
  }
  writeFileSync(inventoryPath, JSON.stringify(inventory, null, 2) + "\n");
}

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const existing = new Set(doc.findings.map((finding) => finding.id));
const add = [
  {
    id: "AUD-072",
    agentIds: ["RESUME-A-001"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "generation",
    file: "src/lib/production/compiler.ts",
    lines: "190-193",
    observed: "The compiler builds motion sections, including a talking-shot framing line. render() returns an empty string when the shot's own motion text is empty, so those sections are dropped.",
    expected: "A talking shot with no motion sentence should still receive the framing line the compiler already built.",
    evidence: "Parent read compiler.ts lines 186-193. render() is gated on shotText.",
    impact: "An empty motion prompt becomes an empty motion string. The framing instruction never reaches the recipe.",
    recommendation: "When the shot motion text is empty, still return the non-empty motion sections.",
    simplerAlternative: "Require a motion sentence before a talking shot can be planned, and say so in the error.",
    riskIfUnchanged: "A talking clip can be planned without the in-frame instruction.",
    riskOfRemediation: "Shots that relied on an empty motion string staying empty would start sending the framing line.",
    verification: "A talking fixture with an empty motion prompt should compile a non-empty motion string. Do not submit a graph.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-073",
    agentIds: ["RESUME-A-003"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "edit",
    file: "src/lib/production/plan-edit.ts",
    lines: "44-48",
    observed: "patchPlan sets a shot's role to scene-master when its id is a scene masterShotId. It never sets that role back to shot. The default cut list in shots.ts omits every scene-master.",
    expected: "Moving or clearing masterShotId should return the previous shot to role shot.",
    evidence: "Parent read plan-edit.ts lines 44-48 and shots.ts line 26. The comment on line 44 says a scene-master is left out of the default edit.",
    impact: "A shot that stops being the scene master stays out of the default edit.",
    recommendation: "Set role to shot when the id is no longer in the master set, then set scene-master only for the current masters.",
    simplerAlternative: "Derive the role at read time from masterShotId and stop storing it.",
    riskIfUnchanged: "A former master disappears from the cut list after the plan is saved again.",
    riskOfRemediation: "A shot that was intentionally left as scene-master without a masterShotId would re-enter the edit.",
    verification: "A fixture that moves masterShotId from shot A to shot B should leave A as role shot. Do not render.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-074",
    agentIds: ["RESUME-A-006"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/lib/brands/topic-history.ts",
    lines: "38-46, 96-104",
    observed: "readRaw returns an empty brands map when topic-history.json fails to parse or fails the schema. The catch comment says the file is new. appendConfirmedTopic then writes that empty map plus the new row over the file.",
    expected: "A corrupt history file should fail the append. It should not be replaced by one new row.",
    evidence: "Parent read topic-history.ts lines 38-46 and 96-104. safeParse failure falls through to the empty map. writeJsonAtomic follows.",
    impact: "One invalid history file loses every saved topic the next time a topic is confirmed.",
    recommendation: "Throw when the file exists and does not parse. Use the empty map only when the file is missing.",
    simplerAlternative: "Write the new row to a sibling file and leave the unreadable file in place.",
    riskIfUnchanged: "The used-topic list can collapse to a single confirmation.",
    riskOfRemediation: "A genuinely new missing file still starts empty. A broken file starts raising an error instead.",
    verification: "A fixture file with invalid JSON should still be on disk after a failed append. Do not write the D: brand folder.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-075",
    agentIds: ["RESUME-A-005"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "generation",
    file: "src/lib/comfy/jobs.ts",
    lines: "94-98",
    observed: "pickOutput accepts the first file whose subfolder and filename start with the expected prefix. There is no boundary after the prefix. A filename such as board-v2 starts with the prefix board.",
    expected: "The imported file should match the job prefix at a path boundary, not as a string prefix of a longer name.",
    evidence: "Parent read jobs.ts lines 88-99. The test is full.startsWith(expectedPrefix).",
    impact: "A later job that shares the stem can be imported as the earlier job's output.",
    recommendation: "Require the prefix to be followed by the end of the string or by a slash.",
    simplerAlternative: "Compare the filename to the exact prefix plus the extension the node was asked to write.",
    riskIfUnchanged: "A wardrobe board and a board-v2 file can be confused when both are in the history entry.",
    riskOfRemediation: "A prefix that was intentionally a partial stem would stop matching. Current jobs use a directory prefix.",
    verification: "A file named board-v2.png should be refused when the prefix is board. Do not call ComfyUI.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-076",
    agentIds: ["LIBB-001"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "story-brief",
    file: "src/lib/stories/store.ts",
    lines: "119-131",
    observed: "credibilityNoteForProject walks story folders in directory order and returns on the first story whose projectId matches. If the title is not in that story, it uses the picked topic's note, or an empty string. Later folders for the same project are not read.",
    expected: "The note should come from the story whose title matches, even when an earlier folder points at the same project.",
    evidence: "Parent read stories/store.ts lines 111-132. The return sits inside the first matching projectId.",
    impact: "The factual note shown for a project can belong to a different saved story that happens to sort first.",
    recommendation: "Collect every story for the project and prefer the one whose topic text matches the title.",
    simplerAlternative: "Keep scanning after a project match until a title match is found.",
    riskIfUnchanged: "A second story linked to the same project can hide the note for the title on screen.",
    riskOfRemediation: "A project that relied on the first folder's note would start showing the title match instead.",
    verification: "Two fixture stories with the same project id should return the note for the requested title. Do not read a D: story body.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-077",
    agentIds: ["LIBB-002"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "security",
    file: "src/lib/ugc/inputs.ts",
    lines: "57-60",
    observed: "When imagePath is set, resolveTalkingInputs reads that path as the conditioning still. It does not resolve the path under a project or library root. The project talking path checks the shot image before it passes a path in. The UGC create body can pass imagePath directly.",
    expected: "A conditioning image should be a file already stored under the library, or the route should refuse an arbitrary path.",
    evidence: "Parent read inputs.ts lines 57-64. portraitPath is assigned req.imagePath. The app binds to 127.0.0.1.",
    impact: "A local request can make the talking-clip reader open a file outside the library.",
    recommendation: "Reject imagePath unless resolveUnder accepts it under the library root.",
    simplerAlternative: "Ignore imagePath on the public UGC route and keep the project path that already checks the shot image.",
    riskIfUnchanged: "The clip job can be conditioned on a file the library did not approve.",
    riskOfRemediation: "A caller that passed a Comfy input path outside the library would need to copy the file in first.",
    verification: "A path outside the library root should throw before the file is read. Do not start a GPU job.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-078",
    agentIds: ["LIBB-005"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "src/lib/scenes/register.ts",
    lines: "104-108",
    observed: "replaceSceneImage sets experimental to the passed boolean, or to false when the option is omitted. It also clears promotion and sets approval back to pending. The scene image route treats a missing experimental field as false. A later ordinary review can approve that version. Promotion is no longer required.",
    expected: "Replacing the image on an experimental scene should leave the experimental flag set unless the caller is the promotion path.",
    evidence: "Parent read register.ts lines 99-110 and the scene image route line 16. The route defaults experimental to false.",
    impact: "Uploading a new still for an experimental scene makes the next version eligible for ordinary approval.",
    recommendation: "Keep scene.experimental when the form field is omitted. Set false only when the field is explicitly false.",
    simplerAlternative: "Have the route send the scene's current experimental flag when the form omits the field.",
    riskIfUnchanged: "An experiment can become a normal scene through an image replace.",
    riskOfRemediation: "A caller that omitted the field in order to clear the flag would need to send false.",
    verification: "Replacing an experimental scene image with no experimental field should leave experimental true. Do not write a D: scene.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-079",
    agentIds: ["RSC-004"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "reliability",
    file: "scripts/wardrobe-after.ts",
    lines: "41-47, 102-112",
    observed: "enrichAlive returns true when the process query throws. The wait loop exits only when that function is false, the lock file is absent, and the ComfyUI queue is idle. There is no attempt limit. The temperature stop inside the loop runs only when enrichAlive is false. AUD-043 is the same fail-open wait in enrich-actors.ts, which is a different file.",
    expected: "A failed process query should not keep the script waiting forever, and it should not look like the enrich job is still running.",
    evidence: "Parent read wardrobe-after.ts lines 41-47 and 99-115. The loop is while (true) with a 20 second sleep. No script was executed.",
    impact: "A PowerShell failure holds the script before holdGpu, and the heat stop does not run while the probe is failing.",
    recommendation: "Treat a thrown process query as unknown, and leave the loop after a fixed number of unknown results.",
    simplerAlternative: "Return false from the catch so a probe failure does not pretend the job is alive.",
    riskIfUnchanged: "The follow-on wardrobe script can wait without a timeout.",
    riskOfRemediation: "A transient probe error could let the script continue while enrich is still running. A retry limit avoids that.",
    verification: "A stub that throws from the process query should stop waiting. Do not launch the script or ComfyUI.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-080",
    agentIds: ["LIBB-006"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "src/lib/ugc/promote.ts",
    lines: "55-59",
    observed: "The stored-workflow check joins ugcDir(clip.id) with repro.workflowFile and passes when that path exists. It does not use resolveUnder, and it does not require the file to be the clip's workflow.api.json. The reason text still says that file is missing.",
    expected: "Promotion should require workflow.api.json inside that clip directory.",
    evidence: "Parent read promote.ts lines 55-59. path.join is the only path check. The fingerprint check does not read this file.",
    impact: "A workflowFile of the clip video, or a path that leaves the clip directory and names some other existing file, satisfies the workflow requirement.",
    recommendation: "Resolve workflow.api.json with resolveUnder inside the clip directory and require that path.",
    simplerAlternative: "Accept the check only when workflowFile is exactly workflow.api.json.",
    riskIfUnchanged: "Promotion can proceed after the graph file is gone.",
    riskOfRemediation: "A clip that stored the graph under another name would need that name moved to workflow.api.json.",
    verification: "A fixture workflowFile of clip.mp4 should fail the workflow check. Do not promote a D: clip.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-081",
    agentIds: ["HND-001"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "documentation",
    file: "docs/09-runbooks/TROUBLESHOOTING.md",
    lines: "10",
    observed: "The runbook says to stop because Gemini and ElevenLabs are not authorized. AGENTS.md line 82 allows Google Gemini voice audio only as an imported WAV after the owner confirms charges and rights, and it forbids an in-app cloud engine. The OpenAI Director flag conflict is already AUD-055.",
    expected: "The runbook should forbid ElevenLabs and an in-app Gemini engine, and it should allow an imported Gemini WAV on the same terms as AGENTS.md.",
    evidence: "Parent read TROUBLESHOOTING.md line 10 and AGENTS.md line 82.",
    impact: "An agent following the runbook will refuse an imported Gemini WAV that the standing rule allows.",
    recommendation: "Replace the Gemini sentence with the imported-WAV rule. Leave ElevenLabs unauthorized.",
    simplerAlternative: "Point the row at AGENTS.md line 82 and delete the absolute stop.",
    riskIfUnchanged: "The next voice task can be blocked, or the standing exception can be ignored.",
    riskOfRemediation: "The sentence change does not enable a paid voice call.",
    verification: "The runbook and AGENTS.md should name the same Gemini condition.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-082",
    agentIds: ["HND-005"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "documentation",
    file: "docs/CURRENT_STATE.md",
    lines: "3, 18, 97",
    observed: "The slate says the next assignment is the Master Content Brief, and the owner next action is the 15-story acceptance test. Line 20 says later sections are historical unless they conflict with that slate. The checkpoint table at line 97 still says the next action is to explore a topic on the home page. That table conflicts with the slate.",
    expected: "One current next action should be named, and the older table should be marked historical.",
    evidence: "Parent read CURRENT_STATE.md lines 3, 18-20, and 91-97.",
    impact: "An agent can follow the home-page explore step, the acceptance test, or the Master Brief, each presented as current.",
    recommendation: "Keep the 2026-12-11 slate as the only current next action and label the checkpoint table as historical.",
    simplerAlternative: "Add one line under the table: superseded by the slate at the top.",
    riskIfUnchanged: "The next session can start the wrong job.",
    riskOfRemediation: "A doc edit does not change the app. The owner still chooses which of the two slate items comes first.",
    verification: "The file should contain one current next-action heading. The line 97 table should say it is historical.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-083",
    agentIds: ["CKPT-006"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "documentation",
    file: "docs/08-checkpoints/ENGINEERING_BOARD.md",
    lines: "135",
    observed: "The board cites commit efbc86c. That object exists and has the same subject as eaf2400, but efbc86c is not an ancestor of HEAD b906bb86. eaf2400 is on this history.",
    expected: "The board should cite the commit that is on this branch.",
    evidence: "Parent read ENGINEERING_BOARD.md line 135. git merge-base --is-ancestor efbc86c HEAD exited 1. The same check for eaf2400 exited 0. git log -1 shows both subjects as the creative-mission governance commit.",
    impact: "A reader cannot check out the cited commit and land on this branch's history.",
    recommendation: "Replace efbc86c with eaf2400 in the board, and in the handoff if it cites the same hash.",
    simplerAlternative: "Add the ancestor hash beside the cited hash and say the cited object is not on master.",
    riskIfUnchanged: "The handover points at a commit this checkout does not contain as history.",
    riskOfRemediation: "The hash change is documentation. It does not move HEAD.",
    verification: "The cited hash should be an ancestor of HEAD.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
];
for (const finding of add) {
  if (!existing.has(finding.id)) doc.findings.push(finding);
}
writeFileSync("reports/repository-forensic-audit/findings.json", JSON.stringify(doc, null, 2) + "\n");
const counts = {};
for (const record of lines) counts[record.reviewStatus] = (counts[record.reviewStatus] || 0) + 1;
const progress = JSON.parse(readFileSync("reports/repository-forensic-audit/audit-progress.json", "utf8"));
progress.corpus.unreviewedNow = counts.unreviewed || 0;
progress.corpus.reviewedNow = counts.reviewed || 0;
progress.corpus.sectionedNow = counts.sectioned || 0;
progress.lastResumePack = "checkpoints+handbook+lib-a+lib-b+recipes";
progress.findings = doc.findings.length;
progress.next = "Five resume packs are on the ledger. The test pack may still be out. Reports 00-19 are not written. docs/07-research was not in the checkpoint evidence list.";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2) + "\n");
console.log(JSON.stringify({ marked, missing, seen: seen.size, findings: doc.findings.length, unreviewed: counts.unreviewed, reviewed: counts.reviewed, sectioned: counts.sectioned }));
