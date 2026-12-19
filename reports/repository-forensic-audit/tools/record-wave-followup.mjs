import { readFileSync, writeFileSync } from "node:fs";

const lines = readFileSync("reports/repository-forensic-audit/file-coverage.jsonl", "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));

function mark(path, byWhom, findingIds) {
  const record = by.get(path);
  if (!record || record.reviewStatus === "excluded-secret" || record.reviewStatus === "reviewed-empty") return;
  if (record.reviewStatus === "unreviewed") {
    record.reviewStatus = "reviewed";
    record.reviewedBy = byWhom;
    record.confidence = "high";
    record.lineRanges = [{ start: 1, end: record.lines || 1, by: byWhom, note: "parent verified the cited lines; not every line of a long file was re-read" }];
  }
  record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingIds]));
}

mark("src/lib/projects/gpu-lock.ts", "PARENT", ["AUD-006", "AUD-011"]);
mark("src/lib/projects/voice-takes.ts", "PARENT", ["AUD-006"]);
mark("src/lib/recipes/load.ts", "PARENT", ["AUD-014"]);
mark("src/app/api/voices/[id]/approve/route.ts", "PARENT", ["AUD-012"]);
mark("src/lib/voices/approval.ts", "PARENT", ["AUD-013"]);
mark("src/lib/brands/business-knowledge/parse.ts", "PARENT", ["AUD-015"]);
mark("docs/DEVELOPER_GUIDE.md", "PARENT", ["AUD-016"]);
mark("recipes/ltx-2.5-talking-clip/manifest.json", "PARENT", ["AUD-016"]);

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const prior = doc.findings.find((finding) => finding.id === "AUD-006");
if (prior) {
  prior.observed = "holdGpu is an in-process owner string plus a lock file. src/lib/voices does not call it. makeVoiceTakes in voice-takes.ts does claimGpu with owner `voices <projectId>` around the project batch. The voice-library generate and design routes do not. qwen3-designed-engine.ts defaults the device to cuda:0. generate.py defaults to cuda:0.";
  prior.evidence = "Parent read gpu-lock.ts 129-149 and 69-79, voice-takes.ts 113-116, and the approve-route file. Grep of holdGpu( found no caller under src/lib/voices. qwen3-designed-engine.ts line 28 defaults cuda:0.";
  prior.impact = "A project voice batch takes the lock. A voice-library Generate or Design call does not, so it can start while Comfy holds the GPU.";
  prior.recommendation = "Take holdGpu around local synthesize and design calls. Do not use claimGpu inside generateSpeech, because the project batch already holds a voices owner and claimGpu would refuse the nested call.";
  prior.parentNote = "Refined after the voice review. The project batch is locked. The library routes are not. Still P2: overlap is confirmed, a crash was not measured.";
}

const add = [
  {
    id: "AUD-011",
    agentIds: ["AGENT-17"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "gpu-lock",
    file: "src/lib/projects/gpu-lock.ts",
    lines: "69-79",
    observed: "comfyHasWork curls http://127.0.0.1:8188/queue directly. If curl throws, it returns false, which means the queue is treated as idle. It does not use the Comfy client's loopback check.",
    expected: "A failed queue probe should not look like an empty queue when the lock is about to be cleared.",
    evidence: "Parent read gpu-lock.ts lines 69-79. The catch block returns false.",
    impact: "A lock left by a dead process can be cleared while Comfy still has work, if the probe fails for a reason other than an empty queue.",
    recommendation: "Treat a probe failure as busy, or reuse the adapter's queue read and fail closed.",
    simplerAlternative: "Return true from the catch so a failed probe keeps the lock.",
    riskIfUnchanged: "The next process can start a GPU job on top of a Comfy queue the probe could not see.",
    riskOfRemediation: "A missing curl.exe would leave the lock held until it expires another way. That is safer than overlapping jobs.",
    verification: "Unit-test the catch path. Do not call port 8188.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-012",
    agentIds: ["AGENT-19-003"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "src/app/api/voices/[id]/approve/route.ts",
    lines: "9-12",
    observed: "The voice-profile approval body defaults by to owner when the field is omitted.",
    expected: "An approval records the reviewer's name. It does not fill in the owner.",
    evidence: "Parent read the route. The Zod object sets by: z.string().min(1).default(\"owner\").",
    impact: "A request without a reviewer name is stored as an owner approval.",
    recommendation: "Require by, with no default. Reject an empty reviewer.",
    simplerAlternative: "Remove the default and keep the minimum length of 1.",
    riskIfUnchanged: "The app can record the owner as the approver without the owner typing that name.",
    riskOfRemediation: "Clients that omitted by will get a validation error. They should send the reviewer field.",
    verification: "POST the route without by and expect a 400. Do not approve a real voice.",
    breakingChangeJustified: true,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-013",
    agentIds: ["AGENT-19-001"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "voice-identity",
    file: "src/lib/voices/approval.ts",
    lines: "16-19",
    observed: "A designed-voice profile pin hashes the sha256 string stored on the profile. It does not hash the reference WAV again. Take checks re-hash the spoken file.",
    expected: "Synthesis should refuse when the reference file bytes no longer match the stored hash.",
    evidence: "Parent read voiceProfilePin. It uses voice.reference.sha256. The specialist's claim that no later path re-hashes the file was not separately proven.",
    impact: "Replacing the reference WAV can leave an approved profile pin unchanged while later clones use the new bytes. Take approval still requires a listen.",
    recommendation: "Hash the reference file before synthesize and throw if it differs from the stored hash. Do not change the pin formula.",
    simplerAlternative: "Compare hashes at the start of the designed-voice synthesize function.",
    riskIfUnchanged: "An approved designed profile can clone a different file than the one that was approved.",
    riskOfRemediation: "A mismatched file stops generation until the reference is set again. Profiles with no reference are unchanged.",
    verification: "A unit test with two buffers. Do not run TTS.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-014",
    agentIds: ["AGENT-17"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "path-handling",
    file: "src/lib/recipes/load.ts",
    lines: "8-15",
    observed: "loadRecipe joins the recipe id onto the recipes directory and reads manifest.json and workflow.api.json. The id is not restricted to a single path segment. Project schema stores recipe.id as a string.",
    expected: "A recipe id should name one folder inside recipes/.",
    evidence: "Parent read load.ts lines 8-15. This is a local single-user app. The id comes from local project data, not from the public internet.",
    impact: "A recipe id containing parent-directory segments can read JSON outside recipes/. The owner can already read those files.",
    recommendation: "Reject an id that is not a single safe folder name before joining.",
    simplerAlternative: "Use the same safe-id check the story store uses.",
    riskIfUnchanged: "A bad id in a local project file reads outside the recipe folder.",
    riskOfRemediation: "Ids that were never legal folder names start failing. Current recipe folder names are single segments.",
    verification: "loadRecipe with an id containing .. throws. Do not submit a workflow.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-015",
    agentIds: ["AGENT-03"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "coupling",
    file: "src/lib/brands/business-knowledge/parse.ts",
    lines: "6",
    observed: "parse.ts imports mdSection from director/profiles.ts. profiles.ts loads the business-knowledge barrel. That is a real import cycle between brand parsing and Director profiles.",
    expected: "A markdown-section helper should not pull the Director profile loader into brand parsing.",
    evidence: "Parent read the import in parse.ts line 6 and the export of mdSection in profiles.ts. The regex import graph had already shown this cycle.",
    impact: "Brand research loads Director profile code. A change to profile loading can break parsing, and the cycle is easy to widen.",
    recommendation: "Move mdSection to a small helper. Re-export it from profiles.ts so current callers keep working.",
    simplerAlternative: "Leave the cycle and do not add more imports across it.",
    riskIfUnchanged: "The cycle stays. It is not a runtime crash by itself.",
    riskOfRemediation: "Import path change. profiles.test.ts and business-knowledge tests should still pass.",
    verification: "Typecheck. No model call.",
    breakingChangeJustified: false,
    disposition: "REFACTOR",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-016",
    agentIds: ["AGENT-03", "AGENT-17"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "documentation",
    file: "docs/DEVELOPER_GUIDE.md",
    lines: "213",
    observed: "The developer guide lists ltx-2.5-talking-clip among recipes in use. That recipe's manifest status is superseded, with supersededBy ltx-2.5-a2v-two-stage.",
    expected: "The guide should name the recipe the lip-sync engine actually registers.",
    evidence: "Parent read DEVELOPER_GUIDE.md line 213 and the talking-clip manifest status and supersededBy fields.",
    impact: "A later change can wire the superseded single-stage graph because the guide still calls it current.",
    recommendation: "Say the live talking-clip recipe is ltx-2.5-a2v-two-stage, and that talking-clip is kept for reproduction.",
    simplerAlternative: "Add the word superseded next to that id and leave the rest of the list.",
    riskIfUnchanged: "The superseded graph stays one doc edit away from being treated as current.",
    riskOfRemediation: "Documentation only. Do not delete the recipe folder.",
    verification: "The guide text matches the manifest status and the lip-sync recipe id.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-017",
    agentIds: ["AGENT-04"],
    severity: "P4",
    confidence: "high",
    status: "confirmed",
    category: "dead-code",
    file: "flow.forensic.ts",
    lines: "1",
    observed: "flow.forensic.ts, vitest.forensic.config.mts, scripts/probe-zynava-html.mjs, and the root STORY_PIPELINE_FINDINGS note are untracked. package.json does not name them. npm test includes only src/**/*.test.ts.",
    expected: "Scratch probes stay out of the application tree that agents and eslint will treat as product code.",
    evidence: "package.json scripts do not mention these files. They were untracked at the baseline. The GPU lock probe and the acceptance runner were reported in use and were not classified as dead.",
    impact: "eslint . will scan the forensic script. A commit would add a second copy of an investigation harness.",
    recommendation: "Do not commit those four files. Keep the checkpoint copy of the story-pipeline note. Do not delete gpu-lock.probe.ts.",
    simplerAlternative: "Leave them untracked and add the forensic names to the local ignore list if eslint noise matters.",
    riskIfUnchanged: "The files remain untracked. They are not in the running app.",
    riskOfRemediation: "Deleting them loses the local scratch copies. Do not delete them during this audit.",
    verification: "git status still shows them untracked. npm test does not load them.",
    breakingChangeJustified: false,
    disposition: "REMOVE",
    ownerApprovalRequired: false,
    parentNote: "REMOVE means do not commit. Do not delete them in this investigation.",
  },
];

doc.findings = doc.findings.filter((finding) => !add.some((item) => item.id === finding.id)).concat(add);
writeFileSync("reports/repository-forensic-audit/findings.json", JSON.stringify(doc, null, 2));
writeFileSync("reports/repository-forensic-audit/file-coverage.jsonl", `${lines.map((record) => JSON.stringify(record)).join("\n")}\n`);

const progress = JSON.parse(readFileSync("reports/repository-forensic-audit/audit-progress.json", "utf8"));
const notes = {
  "AGENT-17": "AUD-011 queue probe fails open. AUD-014 recipe id join. AUD-016 superseded recipe. Single Comfy submit adapter accepted. No request was sent to 8188.",
  "AGENT-03": "Platform scaffold repeats AUD-001 and was not re-filed. AUD-015 extracts mdSection. AUD-016 guide. Four untracked leftovers agree with AGENT-04.",
  "AGENT-14": "Story file path story.json under storiesRoot was confirmed. The confirm-creates-a-project sequence was not re-traced, so it is not a finding yet.",
  "AGENT-04": "AUD-017 do not commit four untracked scratch files. In-use entries were not marked dead.",
  "AGENT-19": "AUD-006 refined: project voice batch uses claimGpu. Library routes do not. AUD-012 owner default. AUD-013 designed-voice pin. Lip-sync cycle left as type-only, not re-filed.",
};
for (const [id, note] of Object.entries(notes)) {
  const agent = progress.agents.find((item) => item.id === id);
  if (!agent) continue;
  agent.state = "complete";
  agent.evidence = `reports/repository-forensic-audit/agent-evidence/${id}.json`;
  agent.parentDisposition = note;
}
progress.corpus.unreviewedNow = lines.filter((record) => record.reviewStatus === "unreviewed").length;
progress.lastCompleted = "AGENT-03,AGENT-04,AGENT-14,AGENT-17,AGENT-19";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2));
console.log(JSON.stringify({ unreviewed: progress.corpus.unreviewedNow, findings: doc.findings.length }));
