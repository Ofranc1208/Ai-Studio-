import { readFileSync, writeFileSync } from "node:fs";

const coveragePath = "reports/repository-forensic-audit/file-coverage.jsonl";
const evidence = JSON.parse(readFileSync("reports/repository-forensic-audit/agent-evidence/RESUME-pack-docs-prompts.json", "utf8"));
const lines = readFileSync(coveragePath, "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));

const parentVerified = new Set([
  "AGENTS.md",
  "README.md",
  "docs/reference/MODEL_CHOICE.md",
  "docs/06-production/PROMOTION_POLICY.md",
  "docs/06-production/APPROVAL_GATES.md",
  "docs/06-production/PIPELINES.md",
  "docs/06-production/LTX_BENCHMARK.md",
  "docs/reference/08-checklists.md",
  "docs/06-production/DIRECTOR_PROMPT.md",
  "docs/reference/06-cinematography.md",
  "docs/reference/08-realistic-short-look.md",
  "docs/reference/12-topic-evaluation.md",
  "STORY_PIPELINE_FINDINGS_2026-12-10.md",
]);

const findingLinks = {
  "AGENTS.md": ["AUD-055", "AUD-056"],
  "README.md": ["AUD-055"],
  "docs/reference/MODEL_CHOICE.md": ["AUD-055"],
  ".cursor/rules/studio.mdc": ["AUD-056"],
  "docs/06-production/APPROVAL_GATES.md": ["AUD-056"],
  "docs/06-production/PROMOTION_POLICY.md": ["AUD-056"],
  "docs/reference/08-checklists.md": ["AUD-057"],
  "docs/06-production/DIRECTOR_PROMPT.md": ["AUD-057", "AUD-058"],
  "docs/06-production/LTX_BENCHMARK.md": ["AUD-057"],
  "docs/06-production/PIPELINES.md": ["AUD-057", "AUD-060"],
  "docs/reference/06-cinematography.md": ["AUD-058"],
  "docs/reference/08-realistic-short-look.md": ["AUD-058"],
  "STORY_PIPELINE_FINDINGS_2026-12-10.md": ["AUD-059"],
  "docs/reference/12-topic-evaluation.md": ["AUD-059"],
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
  record.reviewedBy = parent ? "PARENT+RESUME-pack-docs-prompts" : "RESUME-pack-docs-prompts";
  record.confidence = parent ? "high" : "medium";
  record.lineRanges = [{ start: 1, end: record.lines || file.linesRead || 1, by: record.reviewedBy, note: parent ? "parent re-read the cited lines" : "specialist listed the file as read; parent did not re-read the whole file" }];
  if (findingLinks[file.path]) record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingLinks[file.path]]));
}
writeFileSync(coveragePath, lines.map((record) => JSON.stringify(record)).join("\n") + "\n");

const inventoryPath = "reports/repository-forensic-audit/documentation-inventory.json";
const inventory = JSON.parse(readFileSync(inventoryPath, "utf8"));
const readPaths = new Set(evidence.filesRead.map((file) => file.path));
if (Array.isArray(inventory)) {
  for (const record of inventory) {
    if (!readPaths.has(record.path)) continue;
    record.reviewStatus = "reviewed";
    record.reviewedBy = parentVerified.has(record.path) ? "PARENT+RESUME-pack-docs-prompts" : "RESUME-pack-docs-prompts";
    if (findingLinks[record.path]) record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingLinks[record.path]]));
  }
  writeFileSync(inventoryPath, JSON.stringify(inventory, null, 2) + "\n");
}

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const existing = new Set(doc.findings.map((finding) => finding.id));
const add = [
  {
    id: "AUD-055",
    agentIds: ["RDP-01"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "agent-instructions",
    file: "AGENTS.md",
    lines: "82",
    observed: "AGENTS.md says no OpenAI generation, and Gemini only as imported voice audio. README.md line 25 tells the owner the Director stays off unless STUDIO_OPENAI_ENABLED or STUDIO_GEMINI_ENABLED is set. MODEL_CHOICE.md lines 47-48 say the OpenAI Director path is on when that flag and a key are set, and lines 61-63 recommend gpt-6.2-sol for script writing.",
    expected: "The standing rule should say whether an owner-enabled Director text model is allowed, and the model note should point at that sentence.",
    evidence: "Parent read AGENTS.md line 82, README.md line 25, and MODEL_CHOICE.md lines 47-63. No key was opened.",
    impact: "An agent that stops at the standing ban will refuse the Director path the README documents. An agent that follows the model note will enable a paid text model the standing sentence forbids.",
    recommendation: "Name the owner-enabled Director exception in AGENTS.md, or remove the enable instructions from README and MODEL_CHOICE until the owner changes the rule.",
    simplerAlternative: "Add one sentence to AGENTS.md: the Director text model stays off unless the owner sets the flag.",
    riskIfUnchanged: "The next agent can either block a path the owner already documented or turn on a paid model the standing rule forbids.",
    riskOfRemediation: "Writing the exception does not enable a key. Deleting the README sentence hides a flag the code already reads.",
    verification: "The three files should name the same condition for a Director text call. Do not set a key or call a model.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: true,
  },
  {
    id: "AUD-056",
    agentIds: ["RDP-02"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "AGENTS.md",
    lines: "58",
    observed: "AGENTS.md, studio.mdc, and APPROVAL_GATES.md say an experimental clip can never be marked approved. PROMOTION_POLICY.md says the normal review stays closed and promotion is a separate path. promote.ts clears experimental and then applies the ordinary owner review. The one-line rule does not mention that path.",
    expected: "The standing sentence should say preview renders stay unapprovable, and an experimental clip or scene becomes approved only after promotion clears the experimental flag.",
    evidence: "Parent read AGENTS.md line 58, APPROVAL_GATES.md lines 3-5, PROMOTION_POLICY.md lines 3-14, and promote.ts lines 94-96. The gates file already links to the promotion policy.",
    impact: "An agent that reads only the standing sentence can treat the promotion path as forbidden. The code does not approve a clip while the experimental flag is still set.",
    recommendation: "Add the promotion exception to the standing sentence. Leave preview renders unapprovable.",
    simplerAlternative: "Point the standing sentence at PROMOTION_POLICY.md and leave the policy as the detail.",
    riskIfUnchanged: "A later edit can remove promotion to satisfy the absolute sentence.",
    riskOfRemediation: "The change is a sentence. It does not approve any existing clip.",
    verification: "An experimental clip still fails ordinary review. Promotion still requires the checks in PROMOTION_POLICY.md. Do not promote a D: clip.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-057",
    agentIds: ["RDP-03"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "prompts",
    file: "docs/06-production/DIRECTOR_PROMPT.md",
    lines: "18, 59-60",
    observed: "The director prompt defaults to 1080x1920 at 30 fps, and its block template sets SIZE 1080x1920 and FPS 30. The checklist render line matches that. Benchmark B1 records the approved talking clip as 1088x1920 at 24 fps. PIPELINES.md line 14 says not to resample LTX output to 30 fps.",
    expected: "The director prompt, the checklist, and the benchmark should name one frame size and one frame rate, or say the edit timeline is 30 fps and the LTX clip stays 24 fps.",
    evidence: "Parent read DIRECTOR_PROMPT.md lines 18 and 59-60, 08-checklists.md line 59, LTX_BENCHMARK.md line 7, and PIPELINES.md line 14.",
    impact: "A Director paste asks for 30 fps at 1080x1920. The proven talking recipe emits 24 fps at 1088x1920. Resampling that clip is the step the pipeline note says to avoid.",
    recommendation: "Put the B1 size and frame rate in the director prompt, and say whether the edit timeline is allowed to differ.",
    simplerAlternative: "Add one line to the director prompt: talking clips stay 1088x1920 at 24 fps and are not resampled.",
    riskIfUnchanged: "The next storyboard can request a frame rate the approved recipe does not emit.",
    riskOfRemediation: "Existing storyboards that say 30 fps would disagree with the new prompt until they are regenerated. No media is rewritten by the doc change.",
    verification: "The prompt default, the checklist, and LTX_BENCHMARK.md should cite the same talking-clip size and frame rate.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-058",
    agentIds: ["RDP-04"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "prompts",
    file: "docs/reference/06-cinematography.md",
    lines: "5, 80, 106",
    observed: "The cinematography file says not to use the adjective cinematic, asks the image model for negative space, and ends the Z-Image template with premium photorealistic vertical 9:16. The look guide and DIRECTOR_PROMPT.md line 40 require the ending that starts Cinematic film still and forbid asking for negative space for later text.",
    expected: "The writer reference, the look guide, and the live director prompt should end an image prompt with the same sentence.",
    evidence: "Parent read 06-cinematography.md lines 5, 80, and 106, 08-realistic-short-look.md lines 5 and 13-15, and DIRECTOR_PROMPT.md line 40. Quoted speech in the same cinematography file is already AUD-008.",
    impact: "A writer using the cinematography template emits the ending the live director prompt replaced, and avoids the word that prompt requires.",
    recommendation: "Replace the template ending with the director prompt ending, and remove the line that bans the word cinematic.",
    simplerAlternative: "Point the cinematography template at DIRECTOR_PROMPT.md line 40 and delete the local ending.",
    riskIfUnchanged: "New image prompts can go back to the stock-photo ending the look guide was written to stop.",
    riskOfRemediation: "Saved prompts are not rewritten. Only the next prompt built from the template changes.",
    verification: "The three files should share one ending sentence. Do not generate an image.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-059",
    agentIds: ["RDP-05"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "documentation",
    file: "STORY_PIPELINE_FINDINGS_2026-12-10.md",
    lines: "25",
    observed: "The 2026-12-10 report says Sol scores titles, with brand at 10 percent and curiosity at 25 percent. Protocol 12 and scoring.ts weight brand at 25 percent on the story, curiosity at 20, engagement at 15, and novelty and value at 10. AUD-017 already says not to commit this untracked report.",
    expected: "A deletion note should quote the protocols as they are now. This file should stay a dated snapshot.",
    evidence: "Parent read the report line 25 and protocol 12 lines 21-26. scoring.ts lines 14-21 match the protocol. The report's HEALTH_BRANDS claim is already AUD-009.",
    impact: "An agent that applies the report will change weights and protocol 05 to match numbers and a sentence that are already gone.",
    recommendation: "Leave the file untracked and do not apply its weight table. Archive it when the audit reports are written.",
    simplerAlternative: "Add a banner at the top that the weights were superseded by protocol 12.",
    riskIfUnchanged: "The next pass can 'restore' the 10 percent brand weight.",
    riskOfRemediation: "Archiving does not change scoring.ts. Do not delete the file during the audit.",
    verification: "WEIGHTS.brand in scoring.ts stays 25. The report stays out of git unless the owner asks.",
    breakingChangeJustified: false,
    disposition: "ARCHIVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-060",
    agentIds: ["RDP-06"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "documentation",
    file: "docs/06-production/PIPELINES.md",
    lines: "3",
    observed: "PIPELINES.md, dated 2026-11-30, says every pipeline is proposed and none has been run end to end. It still names a studio CLI or Resolve for assembly and local Whisper for captions. AGENTS.md line 59 and LTX_BENCHMARK.md describe the owner-accepted LTX-2.5 A2V two-stage path. ARCHITECTURE.md saying recipes are none built is already AUD-005.",
    expected: "The pipeline chapter should describe the talking-clip path that has been run, and should mark only the unbuilt steps as proposed.",
    evidence: "Parent read PIPELINES.md lines 3 and 20-27, AGENTS.md line 59, and LTX_BENCHMARK.md lines 1-7. No pipeline was executed.",
    impact: "An agent that opens this chapter can treat the live talking-clip path as unrun and rebuild the proposed CLI or Whisper step.",
    recommendation: "Replace the opening sentence with what benchmark B1 proved. Keep assembly and captions under a proposed heading.",
    simplerAlternative: "Add a dated banner that the 2026-11-30 status is superseded by LTX_BENCHMARK.md.",
    riskIfUnchanged: "The next production change can follow the proposed toolchain instead of the recipe the app submits.",
    riskOfRemediation: "A doc edit does not change recipes or ComfyUI.",
    verification: "The opening status should name ltx-2.5-a2v-two-stage. Do not submit a graph.",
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
progress.lastResumePack = "pack-docs-prompts";
progress.findings = doc.findings.length;
progress.next = "Prompt and agent-instruction pack is on the ledger. Other resume packs are still out. Reports 00-19 are not written.";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2) + "\n");
console.log(JSON.stringify({ marked, missing, findings: doc.findings.length, unreviewed: counts.unreviewed, reviewed: counts.reviewed }));
