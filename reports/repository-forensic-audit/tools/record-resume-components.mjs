import { readFileSync, writeFileSync } from "node:fs";

const coveragePath = "reports/repository-forensic-audit/file-coverage.jsonl";
const evidence = JSON.parse(readFileSync("reports/repository-forensic-audit/agent-evidence/RESUME-pack-src-components.json", "utf8"));
const lines = readFileSync(coveragePath, "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));

const parentVerified = new Set([
  "src/components/draft-video.tsx",
  "src/components/director-paste.tsx",
  "src/components/actor-actions.tsx",
  "src/components/voice-actions.tsx",
  "src/components/story-editor.tsx",
  "src/components/intelligence-panel.tsx",
  "src/components/made-with.tsx",
]);

const findingLinks = {
  "src/components/draft-video.tsx": ["AUD-050"],
  "src/components/director-paste.tsx": ["AUD-051"],
  "src/components/actor-actions.tsx": ["AUD-052"],
  "src/components/voice-actions.tsx": ["AUD-052"],
  "src/components/story-editor.tsx": ["AUD-052"],
  "src/components/intelligence-panel.tsx": ["AUD-053"],
  "src/components/made-with.tsx": ["AUD-054"],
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
  record.reviewedBy = parentVerified.has(file.path) ? "PARENT+RESUME-pack-src-components" : "RESUME-pack-src-components";
  record.confidence = parentVerified.has(file.path) ? "high" : "medium";
  record.lineRanges = [{ start: 1, end: record.lines || file.linesRead || 1, by: record.reviewedBy, note: parentVerified.has(file.path) ? "parent re-read the cited lines" : "specialist listed the file as read; parent did not re-read the whole file" }];
  if (findingLinks[file.path]) record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingLinks[file.path]]));
}

writeFileSync(coveragePath, lines.map((record) => JSON.stringify(record)).join("\n") + "\n");

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const existing = new Set(doc.findings.map((finding) => finding.id));
const add = [
  {
    id: "AUD-050",
    agentIds: ["RESUME-COMP-001"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "generation-feedback",
    file: "src/components/draft-video.tsx",
    lines: "18-22, 44-46",
    observed: "The draft status poll turns a failed fetch or a non-JSON body into an empty object and stores job as null. It does not read the response status. Stop posts a cancel and does not read the response. Start does show an HTTP error.",
    expected: "A failed status read should stay on the error line and should not clear a job that is already on screen. Stop should report a failed cancel.",
    evidence: "Parent read draft-video.tsx lines 18-46. poll uses fetch().then(r => r.json()).catch(() => ({})), then setJob(j.job ?? null). cancel awaits fetch and then calls poll.",
    impact: "A failed poll removes the in-progress job, which hides Stop and shows Draft my video again. The owner is not told the status read failed.",
    recommendation: "If the status response is not ok or not JSON, set the error and leave the last job in place. Have Stop set the error when the cancel response is not ok.",
    simplerAlternative: "Set the error in the poll catch and do not call setJob(null) there.",
    riskIfUnchanged: "A dropped status read looks like no draft is running.",
    riskOfRemediation: "A real empty job still shows as no draft. Only the failure path changes.",
    verification: "A fixture status route that returns 500 or a non-JSON body should leave the previous job visible and set the error. Do not start a GPU draft.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-051",
    agentIds: ["RESUME-COMP-002"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "generation-feedback",
    file: "src/components/director-paste.tsx",
    lines: "27, 44, 80",
    observed: "projectId is parsed from the endpoint. Generate draft is disabled only when that parse fails and the subject is shorter than three characters. The POST body is JSON.stringify({ subject, facts, projectId }). A missing id is omitted. The component does not set its own error for that case. Copy prompt sends the same body.",
    expected: "Update mode should refuse to generate or copy a prompt when the endpoint has no project id.",
    evidence: "Parent read director-paste.tsx lines 27, 41-47, and 80. The button condition is busy || (!projectId && subject.trim().length < 3).",
    impact: "An update panel whose endpoint does not match the project path can send a Director request with no project id. Create mode can still draft from a subject of three or more characters.",
    recommendation: "In update mode, return before fetch when the id did not parse, and say the id is missing. Keep the three-character rule for create mode.",
    simplerAlternative: "Disable Generate draft and Copy whenever projectId is missing, including create mode.",
    riskIfUnchanged: "A mis-wired update panel spends a Director call without a project.",
    riskOfRemediation: "Create mode that already drafts from a subject keeps working if the mode check stays.",
    verification: "Render the component with mode update and an endpoint that does not match. The click should not fetch. Do not call the Director.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-052",
    agentIds: ["RESUME-COMP-003", "RESUME-COMP-004"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "generation-feedback",
    file: "src/components/actor-actions.tsx",
    lines: "16-25; voice-actions.tsx 15-24; story-editor.tsx 44-48",
    observed: "Portrait generate, voice generate, and the story writer set a busy flag, then await fetch and res.json() with no catch around the fetch. A thrown fetch never clears the busy flag. A JSON error body does clear it and shows the error. The story writer also leaves the green 'Writing your story' message in place when fetch throws.",
    expected: "A dropped portrait, speech, or writer request returns the button to idle and shows an error.",
    evidence: "Parent read actor-actions.tsx 16-25, voice-actions.tsx 15-24, and story-editor.tsx 41-50. setPending(false) and setBusy(null) sit after the await. story-editor catches res.json() only.",
    impact: "After a dropped connection the portrait button stays on Working, speech stays on Generating, and the story page still says the writer is running.",
    recommendation: "Clear the busy flag in finally and set the error in catch. The talking-clip form already does this.",
    simplerAlternative: "Add one catch on each of the three functions. Do not change the JSON error path.",
    riskIfUnchanged: "A network failure looks like a job that is still running.",
    riskOfRemediation: "The success path and the JSON error path stay the same.",
    verification: "A test that rejects fetch should end with pending false and an error string. Do not generate a portrait or call the writer.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-053",
    agentIds: ["RESUME-COMP-005"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "generation-feedback",
    file: "src/components/intelligence-panel.tsx",
    lines: "43-63",
    observed: "post() awaits fetch and r.json() inside try/finally and has no catch. A thrown fetch or a non-JSON body clears the spinner in finally and rejects. run() does not catch that rejection. The paid-run confirm dialog has already been accepted. setErr runs only for a JSON error response.",
    expected: "A dropped or non-JSON intelligence request, including one the owner just confirmed as paid, is written into the panel error.",
    evidence: "Parent read intelligence-panel.tsx lines 43-63. finally always setBusy(null). run() calls post() and only calls load() when post returns a falsy value.",
    impact: "After the owner confirms the spend, a dropped request ends with no error and an idle panel.",
    recommendation: "Catch inside post(), setErr, and return null so run() reloads instead of rejecting.",
    simplerAlternative: "Wrap the post() call in run() with the same catch.",
    riskIfUnchanged: "A paid click can fail with no message after the confirm.",
    riskOfRemediation: "JSON error responses already set the error. The new catch covers the throw path only.",
    verification: "A rejected fetch after confirm should set the error and clear busy. Do not call OpenAI.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-054",
    agentIds: ["RESUME-COMP-006"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "generation-feedback",
    file: "src/components/made-with.tsx",
    lines: "67-71, 98",
    observed: "A provenance response whose found field is not true is stored as none, and the catch path stores 'Could not read the generation record.' The visible sentence is always 'No recorded graph (made before recording)'. The stored reason is only the title tooltip.",
    expected: "A failed read shows that failure. The made-before-recording sentence is for a record that is actually absent.",
    evidence: "Parent read made-with.tsx lines 67-71 and 98. The none branch returns that sentence with title={state.reason}.",
    impact: "A lookup failure looks like an older asset that has no graph. The reason is off the page unless the owner hovers.",
    recommendation: "Show the stored reason as the visible sentence when it is present. Keep the made-before-recording wording when the reason says the graph was not recorded.",
    simplerAlternative: "Show state.reason under the existing sentence.",
    riskIfUnchanged: "The owner can treat a failed provenance read as an old asset.",
    riskOfRemediation: "A genuinely missing graph still uses the current sentence when the reason says so.",
    verification: "A 500 from /api/provenance should not render the made-before-recording sentence as the only text. Do not open a D: asset.",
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
const progressPath = "reports/repository-forensic-audit/audit-progress.json";
const progress = JSON.parse(readFileSync(progressPath, "utf8"));
progress.corpus.unreviewedNow = counts.unreviewed || 0;
progress.corpus.reviewedNow = counts.reviewed || 0;
progress.lastResumePack = "pack-src-components";
progress.findings = doc.findings.length;
progress.next = "Component pack is on the ledger. Other resume packs are still out. Reports 00-19 are not written.";
writeFileSync(progressPath, JSON.stringify(progress, null, 2) + "\n");
console.log(JSON.stringify({ marked, missing, findings: doc.findings.length, unreviewed: counts.unreviewed, reviewed: counts.reviewed }));
