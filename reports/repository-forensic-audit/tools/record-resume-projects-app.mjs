import { readFileSync, writeFileSync } from "node:fs";

const coveragePath = "reports/repository-forensic-audit/file-coverage.jsonl";
const packs = [
  "reports/repository-forensic-audit/agent-evidence/RESUME-pack-src-projects.json",
  "reports/repository-forensic-audit/agent-evidence/RESUME-pack-src-app.json",
];
const lines = readFileSync(coveragePath, "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));

const parentVerified = new Set([
  "src/lib/projects/production-intent.ts",
  "src/lib/projects/write-story.ts",
  "src/lib/director/apply.ts",
  "src/lib/projects/polish.ts",
  "src/lib/projects/story.ts",
  "src/lib/projects/locations.ts",
  "src/lib/projects/dialogue.ts",
  "src/lib/projects/shots.ts",
  "src/lib/brands/business-knowledge/paths.ts",
  "src/app/api/brands/[id]/research/route.ts",
  "src/app/api/projects/[id]/shots/[shotId]/generate/route.ts",
  "src/lib/projects/generate.ts",
  "src/lib/ugc/plan.ts",
  "src/app/projects/[id]/advanced/page.tsx",
  "src/app/api/actors/[id]/route.ts",
  "src/app/api/brands/route.ts",
  "src/lib/brands/store.ts",
  "src/app/api/actors/directory/route.ts",
  "src/lib/director/profiles.ts",
  "src/lib/storage/paths.ts",
  "src/lib/projects/clip-queue.ts",
]);

const findingLinks = {
  "src/lib/projects/production-intent.ts": ["AUD-061"],
  "src/lib/projects/write-story.ts": ["AUD-062"],
  "src/lib/director/apply.ts": ["AUD-062"],
  "src/lib/projects/polish.ts": ["AUD-063"],
  "src/lib/projects/story.ts": ["AUD-064"],
  "src/lib/projects/locations.ts": ["AUD-065"],
  "src/lib/projects/dialogue.ts": ["AUD-066"],
  "src/lib/projects/shots.ts": ["AUD-066"],
  "src/lib/brands/business-knowledge/paths.ts": ["AUD-067"],
  "src/app/api/brands/[id]/research/route.ts": ["AUD-067"],
  "src/app/api/projects/[id]/shots/[shotId]/generate/route.ts": ["AUD-068"],
  "src/lib/projects/generate.ts": ["AUD-068"],
  "src/lib/ugc/plan.ts": ["AUD-068"],
  "src/app/projects/[id]/advanced/page.tsx": ["AUD-068"],
  "src/lib/projects/clip-queue.ts": ["AUD-068"],
  "src/app/api/actors/[id]/route.ts": ["AUD-069"],
  "src/app/api/brands/route.ts": ["AUD-070"],
  "src/lib/brands/store.ts": ["AUD-070"],
  "src/app/api/actors/directory/route.ts": ["AUD-071"],
  "src/lib/director/profiles.ts": ["AUD-071"],
};

let marked = 0;
let missing = 0;
const seen = new Set();
for (const packPath of packs) {
  const evidence = JSON.parse(readFileSync(packPath, "utf8"));
  const reviewer = evidence.pack;
  for (const file of evidence.filesRead) {
    if (seen.has(file.path)) continue;
    seen.add(file.path);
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
    record.reviewedBy = parent ? `PARENT+${reviewer}` : reviewer;
    record.confidence = parent ? "high" : "medium";
    record.lineRanges = [{ start: 1, end: record.lines || file.linesRead || 1, by: record.reviewedBy, note: parent ? "parent re-read the cited lines" : "specialist listed the file as read; parent did not re-read the whole file" }];
    if (findingLinks[file.path]) record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingLinks[file.path]]));
  }
}
writeFileSync(coveragePath, lines.map((record) => JSON.stringify(record)).join("\n") + "\n");

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const existing = new Set(doc.findings.map((finding) => finding.id));
const add = [
  {
    id: "AUD-061",
    agentIds: ["RP-01"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "story-brief",
    file: "src/lib/projects/production-intent.ts",
    lines: "51-72",
    observed: "productionIntent reads master-brief.v1.json, which is a separate project file from story.json. briefApproved is true only when status is approved. The central message is labeled when it is not approved. Discoveries and factual limits are still inserted for a brief that is not approved, with no matching label.",
    expected: "An unapproved brief should not feed discoveries or limits to the writer, or those blocks should say they are not approved.",
    evidence: "Parent read production-intent.ts lines 37-75. storyState reads topicDecision.originalTopic. None of this file reads story.json.",
    impact: "A pending brief can still supply discoveries and limits to the writer while the central message is marked unapproved.",
    recommendation: "Emit discoveries and limits only when briefApproved is true, or prefix them the same way as the unapproved central message.",
    simplerAlternative: "Leave the blocks and add the words 'not approved' to both headings.",
    riskIfUnchanged: "The writer can treat an unreviewed discovery as part of the job.",
    riskOfRemediation: "A pending brief would stop contributing discoveries until the owner approves it.",
    verification: "A fixture brief with status pending_review should omit discoveries, or label them. Do not write a D: brief.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-062",
    agentIds: ["RP-02"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "story-brief",
    file: "src/lib/projects/write-story.ts",
    lines: "16, 55-59",
    observed: "productionNarrative says the selected title stays the title. importDirector then copies a paste TOPIC onto brief.topic when the brief is not locked. After that, writeStory writes the project again and puts back the display name, brand, and locations from the project read before the model call.",
    expected: "The selected title should survive the writer import unless the brief is locked for another reason. A location saved while the writer is running should not be replaced by the earlier list.",
    evidence: "Parent read write-story.ts lines 16-20 and 46-61, and apply.ts lines 194-196. The location list written back is p.locations from before generate().",
    impact: "The writer can replace the confirmed title. A location change made during the call is discarded.",
    recommendation: "Keep brief.topic when the paste runs from writeStory. Re-read locations immediately before the final write, and keep the newer list.",
    simplerAlternative: "Set briefLocked for topic before importDirector, and stop restoring locations from the stale project.",
    riskIfUnchanged: "Write the story can rename the project the owner already confirmed, and can drop a location chosen during the wait.",
    riskOfRemediation: "A paste that was meant to retitle the project from the writer page would keep the old title.",
    verification: "A fixture paste with a different TOPIC should leave brief.topic unchanged when called from writeStory. Do not call the writer model.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-063",
    agentIds: ["RP-03"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "story-brief",
    file: "src/lib/projects/polish.ts",
    lines: "4-6, 47-56",
    observed: "The file header says facts, the brand name, the call to action, and the line count are kept. parsePolish enforces the line count. keepsProtected enforces the brand name and brief.cta. A line whose numbers or other facts changed is still saved, and the script approval returns to pending review.",
    expected: "A polish reply that changes a number or a protected fact should be ignored, as the header says.",
    evidence: "Parent read polish.ts lines 1-57. The protected list is brand name and CTA only.",
    impact: "A polish pass can change a dose, a date, or a price and then send the script back to review with the new words.",
    recommendation: "Reject a line whose digits differ from the original, or stop claiming that every fact is kept.",
    simplerAlternative: "Change the header so it names only the brand, the CTA, and the line count.",
    riskIfUnchanged: "The owner can approve a polished line that no longer matches the fact they wrote.",
    riskOfRemediation: "A legitimate rewrite that spells out a number would be refused.",
    verification: "A fixture reply that changes a digit should leave that line untouched. Do not call the writer.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-064",
    agentIds: ["RP-04"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "src/lib/projects/story.ts",
    lines: "46-54",
    observed: "When the script text changes, saveStory stores the new lines and sets the script approval to pending_review. Shots keep their approval, audio, takes, and image approval. A line id that still matches stays on the shot. shots.ts places that same recording on the timeline, and captions spell the current narration against it.",
    expected: "A narration change should drop the voice take and the shot approval that were made for the old words, or the save should refuse until those are cleared.",
    evidence: "Parent read story.ts lines 46-54 and shots.ts lines 35-40. saveStory does not clear shot.audio or shot.approval.",
    impact: "The owner can change a spoken line and still have an approved take of the previous sentence on that shot.",
    recommendation: "When a line's narration changes, clear the audio and set the linked shots back to pending review.",
    simplerAlternative: "Refuse the save while any linked shot still has a voice take.",
    riskIfUnchanged: "The rendered cut can play the old recording under the new words.",
    riskOfRemediation: "Editing one word requires a new voice take. That is the safer result.",
    verification: "A fixture save that changes one narration should leave the linked shot without an approved take. Do not render.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-065",
    agentIds: ["RP-05"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "src/lib/projects/locations.ts",
    lines: "15",
    observed: "setLocations rejects a location only when it has no plates. The error says the location has no approved angles. Any non-empty plate list is accepted, including plates that are not approved.",
    expected: "The check and the error should both require an approved plate, or the error should say the location has no plates.",
    evidence: "Parent read locations.ts lines 11-16. The condition is !l.plates.length.",
    impact: "A location with only unapproved plates can be saved on the project. The message tells the owner the failure was about approval.",
    recommendation: "Require at least one plate whose status is approved, and keep the current error text.",
    simplerAlternative: "Change the error to 'has no plates' and leave the check as it is.",
    riskIfUnchanged: "An unapproved plate can become the project's set.",
    riskOfRemediation: "Projects that saved a location before its plate was approved would need an approved plate before the next save.",
    verification: "A location whose only plate is not approved should be refused. Do not write a D: location.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-066",
    agentIds: ["RP-06"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "edit",
    file: "src/lib/projects/dialogue.ts",
    lines: "215",
    observed: "voiceFirstCuts rebuilds the cut list and sets edit.audio to an empty array. shots.ts says extra edit.audio entries are ambience beds beside the dialogue.",
    expected: "Rebuilding the cuts should keep ambience beds, or the rebuild should say it clears them.",
    evidence: "Parent read dialogue.ts line 215 and shots.ts lines 35-40.",
    impact: "A voice-first rebuild drops ambience beds that were placed on the timeline.",
    recommendation: "Copy forward edit.audio entries that are not the dialogue being rebuilt.",
    simplerAlternative: "Leave the clear, and name it in the function comment so the owner expects the beds to go.",
    riskIfUnchanged: "A refit of the cut list silently removes a bed.",
    riskOfRemediation: "A bed that was meant to be cleared by the rebuild would remain.",
    verification: "A fixture project with one ambience entry should still have it after voiceFirstCuts. Do not render.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-067",
    agentIds: ["RESUME-APP-001"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "security",
    file: "src/lib/brands/business-knowledge/paths.ts",
    lines: "12-13",
    observed: "brandDir joins the brand id onto the brands root with no assertSafeId and no resolveUnder. The research POST passes the URL id straight into savePendingResearch. Actor, project, and story ids go through assertSafeId, which allows only lowercase letters, numbers, and hyphens.",
    expected: "A brand id from a URL should be a single safe segment, and the resulting path should stay under the brands root.",
    evidence: "Parent read paths.ts lines 12-13, the research route lines 48-51, and assertSafeId in storage/paths.ts lines 30-36. No request was sent. The app binds to 127.0.0.1.",
    impact: "A brand id containing parent-directory segments can write the pending research file outside the brands root.",
    recommendation: "Run the brand id through assertSafeId and resolveUnder before any brand research path is joined.",
    simplerAlternative: "Reject the id in the route when it is not a single safe segment.",
    riskIfUnchanged: "One local request can write markdown outside the brand folder.",
    riskOfRemediation: "A brand id that already contains uppercase letters or spaces would be refused. Current slugs are lowercase.",
    verification: "A fixture id of dot-dot should throw and should not create a directory. Do not write D:.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-068",
    agentIds: ["RESUME-APP-002"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "generation",
    file: "src/app/projects/[id]/advanced/page.tsx",
    lines: "168",
    observed: "The advanced page posts Generate clip with only { step: 'clip' }. The route leaves benchmarkId and seed optional. prepareTalkingClip stores no benchmark when the id is missing and then uses a random seed. The clip queue sends benchmark b1-cp3b-official-two-stage and seed 42 for a talking shot. The advanced run is not marked experimental.",
    expected: "A talking clip started from the advanced page should use the same proven benchmark and seed as the production queue, or it should be marked experimental.",
    evidence: "Parent read advanced/page.tsx line 168, the generate route lines 9-16, generate.ts lines 206-220, plan.ts lines 41-70, and clip-queue.ts PROVEN_TALKING. No GPU job was started.",
    impact: "Generate clip on the advanced page can submit a non-experimental talking clip that is not the B1 benchmark.",
    recommendation: "Send PROVEN_TALKING from the advanced talking-clip button, or mark that button experimental.",
    simplerAlternative: "Have the route apply the B1 benchmark and seed 42 when the body omits them and the shot is talking.",
    riskIfUnchanged: "A clip from that button can be reviewed as a normal production take without the proven settings.",
    riskOfRemediation: "An advanced user who wanted a random seed would need to pass one. The button does not offer that today.",
    verification: "The advanced button body should include the B1 id and seed 42, or experimental true. Do not submit a graph.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-069",
    agentIds: ["RESUME-APP-003"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/app/api/actors/[id]/route.ts",
    lines: "32-35",
    observed: "PATCH writes displayName, appearance, and personality when those keys are valid, and only then parses casting. A body with a valid name and a casting value the schema rejects renames the actor and then returns the validation error.",
    expected: "The actor file should change only when the whole patch is valid.",
    evidence: "Parent read the actor route lines 25-36. updateActorText runs before CastingSchema.partial().",
    impact: "A rejected casting edit can still rename the actor.",
    recommendation: "Parse casting before either write. Write text and casting only after both parses succeed.",
    simplerAlternative: "Parse the whole body first and return the validation error before updateActorText.",
    riskIfUnchanged: "One bad casting field still applies the name change.",
    riskOfRemediation: "A client that relied on the partial write will get no write until the casting value is valid.",
    verification: "A fixture PATCH with a valid name and an over-long goodFor should leave the actor unchanged.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-070",
    agentIds: ["RESUME-APP-004"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/app/api/brands/route.ts",
    lines: "8-10",
    observed: "GET catches a failure from listProjects and continues with an empty id list. listBrands merges project brand ids into the brand list. An empty list omits brands that exist only as a project brandId, and the response looks like a normal empty project index.",
    expected: "A failed project index should be an error, not an empty brand list.",
    evidence: "Parent read brands/route.ts lines 8-10 and listBrands in store.ts lines 29-30.",
    impact: "A project-index failure hides brands that are known only from projects, and the page does not say the index failed.",
    recommendation: "Let listProjects throw, and return that error from the route.",
    simplerAlternative: "Return the brands plus an error field when the project index cannot be read.",
    riskIfUnchanged: "The brand page can look complete while project-only brands are missing.",
    riskOfRemediation: "A disk error on the project index becomes a visible failure instead of a short list.",
    verification: "A listProjects rejection should not return HTTP 200 with an empty project-brand set.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-071",
    agentIds: ["RESUME-APP-006"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "prompts",
    file: "src/app/api/actors/directory/route.ts",
    lines: "18",
    observed: "The actor directory payload tells writers and models to keep shots 3 seconds or shorter. PROFILE_MAX_CUT_S sets cinematic-short to 6 seconds and the other profiles to 3. The route comment says this payload is the cast list those writers and models use.",
    expected: "The directory rule should match the profile cut limit, including the 6 second cinematic exception.",
    evidence: "Parent read directory/route.ts lines 14-18 and profiles.ts lines 20-27.",
    impact: "A writer using the directory will cap a cinematic shot at 3 seconds even though the profile allows 6.",
    recommendation: "State the profile exception in the rules string, or point at PROFILE_MAX_CUT_S.",
    simplerAlternative: "Change the sentence to '3 seconds, or 6 for a cinematic short.'",
    riskIfUnchanged: "Casting guidance and the director profile disagree on the same cut.",
    riskOfRemediation: "The directory text changes. No shot is rewritten.",
    verification: "The rules string and PROFILE_MAX_CUT_S should name the same cinematic limit.",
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
progress.lastResumePack = "pack-src-projects+pack-src-app";
progress.findings = doc.findings.length;
progress.next = "Projects library and app routes are on the ledger. Other resume packs are still out. Reports 00-19 are not written.";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2) + "\n");
console.log(JSON.stringify({ marked, missing, findings: doc.findings.length, unreviewed: counts.unreviewed, reviewed: counts.reviewed }));
