import { readFileSync, writeFileSync } from "node:fs";

const coveragePath = "reports/repository-forensic-audit/file-coverage.jsonl";
const evidence = JSON.parse(readFileSync("reports/repository-forensic-audit/agent-evidence/RESUME-pack-tests.json", "utf8"));
const lines = readFileSync(coveragePath, "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));
const parentVerified = new Set([
  "src/lib/projects/research.test.ts",
  "src/lib/finish/kandinsky.test.ts",
  "src/lib/finish/kandinsky.ts",
  "src/components/start-project-files/workflow-guards.test.ts",
  "src/lib/wardrobe/store.test.ts",
  "src/lib/director/profiles.test.ts",
  "src/lib/projects/identity-flow.test.ts",
]);
const findingLinks = {
  "src/lib/projects/research.test.ts": ["AUD-024"],
  "src/lib/finish/kandinsky.test.ts": ["AUD-084"],
  "src/lib/finish/kandinsky.ts": ["AUD-084"],
  "src/components/start-project-files/workflow-guards.test.ts": ["AUD-085"],
  "src/lib/wardrobe/store.test.ts": ["AUD-037"],
  "src/lib/director/profiles.test.ts": ["AUD-009"],
  "src/lib/projects/identity-flow.test.ts": ["AUD-086"],
};

let marked = 0;
let missing = 0;
for (const file of evidence.filesRead) {
  const record = by.get(file.path);
  if (!record) {
    missing += 1;
    continue;
  }
  if (record.reviewStatus === "excluded-secret" || record.reviewStatus === "reviewed-empty") continue;
  if (record.reviewStatus === "unreviewed" || record.reviewStatus === "sectioned") {
    record.reviewStatus = "reviewed";
    marked += 1;
  }
  const parent = parentVerified.has(file.path);
  if (!String(record.reviewedBy || "").startsWith("PARENT")) {
    record.reviewedBy = parent ? "PARENT+RESUME-pack-tests" : "RESUME-pack-tests";
    record.confidence = parent ? "high" : "medium";
  }
  record.lineRanges = [{ start: 1, end: record.lines || file.linesRead || 1, by: record.reviewedBy, note: parent ? "parent re-read the cited lines" : "specialist listed the file as read; parent did not re-read the whole file" }];
  if (findingLinks[file.path]) record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingLinks[file.path]]));
}
writeFileSync(coveragePath, lines.map((record) => JSON.stringify(record)).join("\n") + "\n");

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
function note(id, text) {
  const finding = doc.findings.find((item) => item.id === id);
  if (finding && !finding.evidence.includes(text.slice(0, 40))) finding.evidence += " " + text;
}
note("AUD-024", "research.test.ts lines 115-119 require a matched quote to keep support direct. The test locks this behavior in.");
note("AUD-037", "wardrobe/store.test.ts lines 12-15 require listOutfits on an empty library to return every starter outfit.");
note("AUD-009", "profiles.test.ts lines 58-61 require healthRulesApply('zynava') to be false and a magnesium question with a null brand to be true.");

const existing = new Set(doc.findings.map((finding) => finding.id));
const add = [
  {
    id: "AUD-084",
    agentIds: ["RESUME-TESTS-002"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "reliability",
    file: "src/lib/finish/kandinsky.ts",
    lines: "91-93",
    observed: "assertGpuReady treats a thrown queue probe as an empty queue. The comment says an unreachable ComfyUI runs nothing. A non-empty queue, low VRAM, and a null VRAM reading are refused. kandinsky.test.ts line 36 requires the thrown probe to resolve. AUD-011 is the same fail-open result in the GPU-lock probe, which is a different function.",
    expected: "A queue probe that throws should refuse the finish, the same way a null VRAM reading does.",
    evidence: "Parent read kandinsky.ts lines 90-97 and kandinsky.test.ts lines 32-36. No finish job was started.",
    impact: "A timeout or a bad queue response lets the Kandinsky finish start while ComfyUI may still be running.",
    recommendation: "Let the queue error throw. Keep the empty-queue path for a response that really is empty.",
    simplerAlternative: "Catch the probe and throw 'Could not read the ComfyUI queue' instead of substituting an empty queue.",
    riskIfUnchanged: "Finish can start on top of a job the probe failed to see.",
    riskOfRemediation: "Finish will refuse when ComfyUI is actually down. That matches the VRAM check, which already refuses when nvidia-smi cannot be read.",
    verification: "A probe that throws should reject. The existing test that expects a resolved 30000 MiB result has to change with the code. Do not run the finisher.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-085",
    agentIds: ["RESUME-TESTS-003"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "testing",
    file: "src/components/start-project-files/workflow-guards.test.ts",
    lines: "41-49",
    observed: "The delayed confirm tests call simulateConfirm, a local copy. The comment says it mirrors confirmTopic. confirmTopic in start-project.tsx is not imported. confirmStillValid is tested on its own.",
    expected: "A change to the real confirm handler should fail a test that calls that handler.",
    evidence: "Parent read workflow-guards.test.ts lines 41-49. The helper is defined in the test file.",
    impact: "The confirm click can drift from the copy and the suite still passes.",
    recommendation: "Import the guard the page uses, or move the delayed-confirm steps into that module and test them there.",
    simplerAlternative: "Delete the simulated copy and keep the confirmStillValid tests, and say the click itself is not covered.",
    riskIfUnchanged: "A regression in confirmTopic is invisible to this file.",
    riskOfRemediation: "The test has to render or call the real function. It should still use a fake fetch.",
    verification: "The test file should import the function the page calls. Do not confirm a D: project.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-086",
    agentIds: ["RESUME-TESTS-006"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "testing",
    file: "src/lib/projects/identity-flow.test.ts",
    lines: "11-19",
    observed: "The non-dry keyframe test replaces runWorkflow with a counter and replaces assertQueueIdle and assertModelFiles with empty functions. It expects one run and a saved identity verdict. It does not expect a refusal when the queue is busy.",
    expected: "A busy queue should reject this path. The identity verdict can still be tested with a fake image.",
    evidence: "Parent read identity-flow.test.ts lines 8-35. The preflight mock is an empty async function.",
    impact: "Removing the queue check from the keyframe path stays green.",
    recommendation: "Add one case where assertQueueIdle throws and generateLockedKeyframe rejects. Keep the fake image.",
    simplerAlternative: "Leave this test on the identity verdict and add the queue refusal next to the other preflight tests.",
    riskIfUnchanged: "The only non-dry keyframe test does not notice a missing idle check.",
    riskOfRemediation: "The new case needs a mock that throws. It does not need a GPU.",
    verification: "A thrown assertQueueIdle should reject before runs increments.",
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
progress.lastResumePack = "pack-tests";
progress.findings = doc.findings.length;
progress.next = "Test pack is on the ledger. Reports 00-19 are not written. Unreviewed files remain if the count is not zero.";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2) + "\n");
console.log(JSON.stringify({ marked, missing, read: evidence.filesRead.length, findings: doc.findings.length, unreviewed: counts.unreviewed, reviewed: counts.reviewed, sectioned: counts.sectioned }));
