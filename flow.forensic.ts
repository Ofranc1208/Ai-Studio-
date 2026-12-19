/**
 * Forensic capture of the Creative Studio information flow.
 * Read-only against D:. Everything runs in a temp library copy. Every provider call is mocked:
 * global fetch records the outgoing request and returns a deterministic reply. Nothing leaves the machine.
 */
import { cp, mkdir, mkdtemp, readFile, writeFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const OUT = "C:/Users/oscar/AppData/Local/Temp/claude/s/134229115766/scratchpad/forensic/out";
const REAL_LIB = "D:/AI-Movie-Studio/_library";

type Captured = { stage: string; url: string; body: any };
const captured: Captured[] = [];
let stage = "unset";
let reply: (body: any) => any = () => ({ output_text: "" });

function openAi(text: string) {
  return new Response(JSON.stringify({ output_text: text, usage: { input_tokens: 1000, output_tokens: 200 } }), { status: 200, headers: { "Content-Type": "application/json" } });
}

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = typeof input === "string" ? input : input.url;
  if (url.endsWith("/v1/models")) {
    return new Response(JSON.stringify({ data: ["gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna", "gpt-6.2-astra"].map((id) => ({ id })) }), { status: 200 });
  }
  if (url.endsWith("/v1/responses")) {
    const body = JSON.parse(init.body);
    captured.push({ stage, url, body });
    const r = reply(body);
    return openAi(typeof r === "string" ? r : JSON.stringify(r));
  }
  throw new Error(`Blocked network call in forensic harness: ${url}`);
}) as typeof fetch;
void realFetch;

async function save(name: string, data: unknown) {
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, name), typeof data === "string" ? data : JSON.stringify(data, null, 2), "utf8");
}

function lastFor(stagePrefix: string): Captured[] {
  return captured.filter((c) => c.stage.startsWith(stagePrefix));
}

async function dumpRequests(prefix: string, file: string) {
  const reqs = lastFor(prefix);
  const text = reqs.map((c, i) => [
    `===== ${c.stage} #${i + 1}`,
    `model: ${c.body.model}`,
    `reasoning: ${JSON.stringify(c.body.reasoning)}`,
    `max_output_tokens: ${c.body.max_output_tokens}`,
    `response format: ${c.body.text?.format ? JSON.stringify({ type: c.body.text.format.type, name: c.body.text.format.name }) : "free text"}`,
    `instructions chars: ${(c.body.instructions ?? "").length}`,
    `input chars: ${typeof c.body.input === "string" ? c.body.input.length : JSON.stringify(c.body.input).length}`,
    "----- INSTRUCTIONS (system)",
    c.body.instructions,
    "----- INPUT (user)",
    typeof c.body.input === "string" ? c.body.input : JSON.stringify(c.body.input, null, 2),
  ].join("\n")).join("\n\n");
  await save(file, text || `(no request captured for ${prefix})`);
  return reqs;
}

async function call(mod: any, method: string, body: unknown, params?: Record<string, string>) {
  const req = new Request("http://127.0.0.1:5000/x", { method, headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:5000" }, body: method === "GET" ? undefined : JSON.stringify(body) });
  const res: Response = params ? await mod[method](req, { params: Promise.resolve(params) }) : await mod[method](req);
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

const log: string[] = [];
const note = (s: string) => { log.push(s); };

async function freshLibrary(copyReal: boolean): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "forensic-lib-"));
  await mkdir(path.join(root, "_library", "ai-ledger"), { recursive: true });
  await mkdir(path.join(root, "_library", "projects"), { recursive: true });
  if (copyReal) {
    await cp(path.join(REAL_LIB, "brands"), path.join(root, "_library", "brands"), { recursive: true });
  }
  process.env.STUDIO_LIBRARY_ROOT = root;
  process.env.STUDIO_HISTORY_ROOT = path.join(root, "history");
  process.env.STUDIO_PROVENANCE_ROOT = path.join(root, "provenance");
  return root;
}

beforeAll(() => {
  // Same model routing as this machine's .env.local (model lines only were read); a fake key; no other providers.
  process.env.STUDIO_OPENAI_ENABLED = "true";
  process.env.OPENAI_API_KEY = "sk-forensic-mock-not-a-real-key";
  process.env.STUDIO_DIRECTOR_TOPICS_MODEL = "gpt-6.2-astra";
  process.env.STUDIO_DIRECTOR_MODEL = "gpt-6.1-terra";
  process.env.STUDIO_DIRECTOR_SCORE_MODEL = "gpt-6-luna";
  process.env.STUDIO_DIRECTOR_BRAND_MODEL = "gpt-6-luna";
  process.env.STUDIO_DIRECTOR_ACTORS_MODEL = "gpt-6-luna";
  process.env.STUDIO_DIRECTOR_STORY_MODEL = "gpt-6.2-sol";
  delete process.env.TAVILY_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.STUDIO_GEMINI_ENABLED;
});

afterAll(async () => {
  await save("log.txt", log.join("\n"));
});

const STORY_REAL_2050 = async () => {
  const rows = (await readFile(path.join(REAL_LIB, "ai-ledger", "creative-studio.jsonl"), "utf8")).split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
  return rows.filter((r) => r.kind === "inspire").at(-1);
};

const longStory = (marker: string) => `${marker} ${"A shopper in a pharmacy aisle holds two bottles of magnesium and notices the serving sizes differ, so the cheaper sticker is not the cheaper dose. ".repeat(5)} ${marker}-END`;

describe("1. Real Zynava data: what Astra and Sol actually receive", () => {
  it("captures Inspire, Explore and Evaluate requests through the real routes", async () => {
    await freshLibrary(true);
    const inspire = await import("@/app/api/projects/inspire/route");
    const explore = await import("@/app/api/projects/explore/route");
    const evaluate = await import("@/app/api/projects/evaluate/route");

    stage = "real-inspire-zynava";
    reply = () => ({ concept: longStory("[MOCK-ASTRA-STORY]") });
    const r1 = await call(inspire, "POST", { brandId: "zynava" });
    note(`real inspire zynava: status ${r1.status}, source ${r1.json?.source}, reason ${r1.json?.reason ?? "-"}, model ${r1.json?.model}`);
    await dumpRequests("real-inspire-zynava", "01-real-inspire-zynava.txt");

    const real = await STORY_REAL_2050();
    stage = "real-explore-zynava";
    reply = () => ({ topics: ["What does a clerk's handwriting on an old grocery bag have to do with a sealed letter?", "An empty oatmeal package could give an archaeologist something to read long after the last bowl was gone.", "A grocer with oatmeal to wrap and a letter writer counting sheets had good reason to look twice at a used page."] });
    const r2 = await call(explore, "POST", { idea: real.direction, brandId: "zynava" });
    note(`real explore zynava (source = recorded 20:50 Astra story, ${real.direction.length} chars stored): status ${r2.status}, source ${r2.json?.source}`);
    await dumpRequests("real-explore-zynava", "02-real-explore-zynava.txt");

    stage = "real-evaluate-zynava";
    reply = () => ({ evaluations: [] , comparison: "x" });
    const r3 = await call(evaluate, "POST", { idea: real.direction, brandId: "zynava", topics: r2.json?.topics ?? [] });
    note(`real evaluate zynava: status ${r3.status}, source ${r3.json?.source}, reason ${r3.json?.reason ?? "-"}`);
    await dumpRequests("real-evaluate-zynava", "03-real-evaluate-zynava.txt");

    // Second company with no business intelligence: does the route refuse, and what does Explore send?
    stage = "real-inspire-biznuvita";
    const r4 = await call(inspire, "POST", { brandId: "biznuvita" });
    note(`real inspire biznuvita: status ${r4.status}, body ${JSON.stringify(r4.json)}`);
    stage = "real-explore-biznuvita";
    reply = () => ({ topics: ["Biznuvita title one about something specific", "Biznuvita title two about a different angle", "Biznuvita title three about a third thing"] });
    const r5 = await call(explore, "POST", { idea: "A small business owner discovers her invoices are paid late because of one missing line.", brandId: "biznuvita" });
    note(`real explore biznuvita: status ${r5.status}, source ${r5.json?.source}`);
    await dumpRequests("real-explore-biznuvita", "04-real-explore-biznuvita.txt");
  });
});

describe("2. Company switching with a second approved company (synthetic fixture)", () => {
  it("Inspire for biznuvita with its own approved research", async () => {
    const root = await freshLibrary(true);
    const brandsFile = path.join(root, "_library", "brands", "brands.json");
    const brands = JSON.parse(await readFile(brandsFile, "utf8"));
    const z = brands.profiles.zynava;
    brands.profiles.biznuvita = { ...z, id: "biznuvita", name: "Biznuvita", status: "confirmed", whatItIs: "[BIZ-IDENTITY] Biznuvita fixture identity.", audience: "[BIZ-AUDIENCE] fixture audience", tone: "[BIZ-TONE]", dontRules: ["[BIZ-DONT]"], businessResearch: { ...(z.businessResearch ?? {}), approvedAt: "2026-12-10T00:00:00Z" } };
    await writeFile(brandsFile, JSON.stringify(brands, null, 2));
    await mkdir(path.join(root, "_library", "brands", "biznuvita"), { recursive: true });
    const report = ["# Biznuvita fixture", "", "## A. Core Business Profile", "a ".repeat(200), "## B. Audience and Market Intelligence", "b", "## C. Creative and Content Intelligence", "c", "## D. AI-Ready Business Knowledge Summary", "[BIZ-KNOWLEDGE] Biznuvita fixture knowledge.", "## E. Supporting Sources and Owner Confirmation Checklist", "e"].join("\n");
    await writeFile(path.join(root, "_library", "brands", "biznuvita", "business-research.approved.md"), report);
    const inspire = await import("@/app/api/projects/inspire/route");
    stage = "switch-inspire-biznuvita";
    reply = () => ({ concept: longStory("[MOCK-BIZ-STORY]") });
    const r = await call(inspire, "POST", { brandId: "biznuvita" });
    note(`switch inspire biznuvita: status ${r.status}, source ${r.json?.source}, reason ${r.json?.reason ?? "-"}, note ${r.json?.note ?? r.json?.error ?? "-"}`);
    const reqs = await dumpRequests("switch-inspire-biznuvita", "05-switch-inspire-biznuvita.txt");
    const sys = reqs[0]?.body.instructions ?? "";
    note(`  biznuvita request contains BIZ-IDENTITY=${sys.includes("[BIZ-IDENTITY]")} BIZ-KNOWLEDGE=${sys.includes("[BIZ-KNOWLEDGE]")} any 'Zynava'=${/zynava/i.test(sys + (reqs[0]?.body.input ?? ""))}`);
  });
});

describe("3. Marker continuity: company to storyboard", () => {
  for (const scenario of ["S1-owner-types-direction", "S2-create-a-story"] as const) {
    it(scenario, async () => {
      const root = await freshLibrary(true);
      // Markers on identity, approved knowledge, editorial.
      const brandsFile = path.join(root, "_library", "brands", "brands.json");
      const brands = JSON.parse(await readFile(brandsFile, "utf8"));
      brands.profiles.zynava.whatItIs = `[M-IDENTITY] ${brands.profiles.zynava.whatItIs}`;
      await writeFile(brandsFile, JSON.stringify(brands, null, 2));
      const approved = path.join(root, "_library", "brands", "zynava", "business-research.approved.md");
      const md = await readFile(approved, "utf8");
      await writeFile(approved, md.replace("### D.1 Company and offering", "### D.1 Company and offering\n\n[M-KNOWLEDGE] marker in approved Section D."));
      const ed = path.join(root, "_library", "brands", "zynava", "topic-editorial.md");
      await writeFile(ed, `[M-EDITORIAL]\n${await readFile(ed, "utf8")}`);

      const inspire = await import("@/app/api/projects/inspire/route");
      const explore = await import("@/app/api/projects/explore/route");
      const evaluate = await import("@/app/api/projects/evaluate/route");
      const confirm = await import("@/app/api/projects/confirm-topic/route");
      const P = `${scenario}`;

      let box: string;
      if (scenario === "S2-create-a-story") {
        stage = `${P}:inspire`;
        reply = () => ({ concept: longStory("[M-STORY]") });
        const r = await call(inspire, "POST", { brandId: "zynava" });
        box = r.json?.direction ?? "";
        note(`${P} inspire status ${r.status}; box now starts: ${box.slice(0, 40)}`);
        await dumpRequests(`${P}:inspire`, `10-${P}-inspire.txt`);
      } else {
        box = "[M-DIRECTION] Make an entertaining educational video for Zynava about something people notice in everyday life. Do not force a price comparison.";
        note(`${P} owner typed a direction into the story box`);
      }

      stage = `${P}:explore`;
      reply = () => ({ topics: ["[M-TITLE-1] Why the cheaper magnesium bottle can cost more per dose", "[M-TITLE-2] Serving sizes hide the real price per dose", "[M-TITLE-3] Two bottles, one shelf, and a sticker that tells half the story"] });
      const ex = await call(explore, "POST", { idea: box, brandId: "zynava" });
      note(`${P} explore status ${ex.status} source ${ex.json?.source} topics ${JSON.stringify(ex.json?.topics)?.slice(0, 120)}`);
      await dumpRequests(`${P}:explore`, `11-${P}-explore.txt`);
      const topics: string[] = ex.json?.topics ?? [];

      stage = `${P}:evaluate`;
      const row = (id: string, s: number) => ({ id, curiosity: s, audience: s, engagement: s, novelty: s, value: s, brand: s, eligible: true, credibilityNote: "ok", assessment: `assessment ${id}`, curiosityNote: "n", audienceNote: "n", engagementNote: "n", noveltyNote: "n", valueNote: "n", brandNote: "n" });
      reply = () => ({ evaluations: [row("01", 3), row("02", 5), row("03", 2)], comparison: "02 best" });
      const ev = await call(evaluate, "POST", { idea: box, brandId: "zynava", topics });
      note(`${P} evaluate status ${ev.status} source ${ev.json?.source} recommended ${ev.json?.recommendedId}`);
      await dumpRequests(`${P}:evaluate`, `12-${P}-evaluate.txt`);

      const headline = topics[1] ?? "[M-TITLE-2] fallback";
      const cf = await call(confirm, "POST", { idea: headline, brandId: "zynava", decisionId: `forensic-${scenario.toLowerCase()}-0001`, displayName: headline.slice(0, 80), originalTopic: box, lunaTopics: topics, solRecommendedId: ev.json?.recommendedId ?? null });
      note(`${P} confirm status ${cf.status} id ${cf.json?.id} ${cf.json?.error ?? ""}`);
      const id = cf.json?.id as string;
      if (!id) return;
      const { readProject } = await import("@/lib/projects/store");
      const p0 = await readProject(id);
      await save(`13-${P}-project-after-confirm.json`, { brief: p0.brief, topicDecision: p0.topicDecision, objective: p0.objective, displayName: p0.displayName });
      note(`${P} stored: brief.topic="${p0.brief.topic.slice(0, 60)}" | topicDecision.originalTopic starts "${(p0.topicDecision?.originalTopic ?? "").slice(0, 40)}"`);

      // Research brief (Sol briefSynth), no pages.
      const research = await import("@/app/api/projects/[id]/research/route");
      stage = `${P}:briefSynth`;
      reply = () => ({ centralMessage: "[M-BRIEF] central message", audience: "adults comparing supplements", whyTheyCare: "money", discoveries: [{ text: "[M-BRIEF-DISCOVERY] serving size changes price per dose", whyInteresting: "x", creativeUse: "x", type: "inference", sourceIds: [] }], questions: [], opportunities: [], comparisons: [], before: "b", after: "a", engagement: [], claims: [], limits: [], topicReviewRequired: false });
      const rs = await call(research, "POST", {}, { id });
      note(`${P} research status ${rs.status} brief status ${rs.json?.status ?? rs.json?.current?.status ?? JSON.stringify(rs.json)?.slice(0, 160)}`);
      await dumpRequests(`${P}:briefSynth`, `14-${P}-briefSynth.txt`);
      // Approve the brief inside the temp fixture only, to test whether an approved brief reaches the writer.
      try {
        const { reviewBrief } = await import("@/lib/projects/research");
        await reviewBrief(id, { decision: "approve", by: "Forensic fixture (temp library only)" });
        note(`${P} brief approved in temp fixture`);
      } catch (e) { note(`${P} brief approve failed: ${(e as Error).message}`); }

      // Screenplay writer (Terra) through the Story step route.
      const story = await import("@/app/api/projects/[id]/story/route");
      const PASTE = `PROJECT\nID: ${id}\nTITLE: forensic\nDURATION: 5\nHOOK: 3\n\nHOOK OPTIONS\n1. One\n2. Two\n3. Three\n\nLINE L1\nNARRATION: [M-SCREENPLAY] narration line.\n\nSHOT 1: s01-hook\nTECHNIQUE: still-motion\nDURATION: 3\nLINES: L1\nIMAGE PROMPT\n[M-SHOT-IMAGE] Two supplement bottles on a pharmacy shelf.\nMOTION PROMPT\nSlow push in.\n\nSHOT 2: s02-label\nTECHNIQUE: still-motion\nDURATION: 2\nIMAGE PROMPT\n[M-SHOT-IMAGE-2] Close-up of a serving size line.\n`;
      stage = `${P}:writer`;
      reply = (body) => (body.model === "gpt-6-luna" ? { total: 95, scores: {}, criticalFailures: [], fixes: [] } : `BEGIN STUDIO BLOCKS\n${PASTE}\nEND STUDIO BLOCKS`);
      const ws = await call(story, "POST", { action: "write" }, { id });
      note(`${P} writeStory status ${ws.status} ${ws.json?.error ?? ""}`);
      await dumpRequests(`${P}:writer`, `15-${P}-writer-and-scoring.txt`);

      // The other writer entry point: /api/director/generate with projectId.
      const gen = await import("@/app/api/director/generate/route");
      stage = `${P}:director-generate`;
      const dg = await call(gen, "POST", { projectId: id });
      note(`${P} director/generate status ${dg.status} ${dg.json?.error ?? ""}`);
      await dumpRequests(`${P}:director-generate`, `16-${P}-director-generate.txt`);

      // Manual ChatGPT prompt.
      try {
        const { manualDirectorPrompt } = await import("@/lib/projects/director-prompt");
        const m = await manualDirectorPrompt({ projectId: id });
        await save(`17-${P}-manual-director-prompt.txt`, typeof m === "string" ? m : JSON.stringify(m, null, 2));
      } catch (e) { note(`${P} manual prompt failed: ${(e as Error).message}`); }

      // Mode B: planContext and the first (concept) request.
      try {
        const orch = await import("@/lib/intelligence/orchestrator");
        const p1 = await readProject(id);
        const ctx = await orch.planContext(p1);
        await save(`18-${P}-modeB-planContext.json`, ctx);
        const { verifyModels } = await import("@/lib/intelligence/models");
        await verifyModels();
        stage = `${P}:modeB-concept`;
        reply = () => ({});
        try { await orch.runTask(id, "concept" as any); } catch (e) { note(`${P} modeB concept run ended: ${(e as Error).message.slice(0, 160)}`); }
        await dumpRequests(`${P}:modeB-concept`, `19-${P}-modeB-concept.txt`);
      } catch (e) { note(`${P} modeB failed: ${(e as Error).message}`); }

      // Storyboard dry run: what the keyframe prompts carry.
      try {
        const sb = await import("@/app/api/projects/[id]/storyboard/route");
        const d = await call(sb, "POST", { dryRun: true }, { id });
        await save(`20-${P}-storyboard-dryrun.json`, d);
        note(`${P} storyboard dry run status ${d.status}`);
      } catch (e) { note(`${P} storyboard failed: ${(e as Error).message}`); }

      const pFinal = await readProject(id);
      await save(`21-${P}-project-final.json`, pFinal);

      // Marker table.
      const markers = ["[M-IDENTITY]", "[M-KNOWLEDGE]", "[M-EDITORIAL]", "[M-DIRECTION]", "[M-STORY]", "[M-TITLE-2]", "[M-BRIEF]", "[M-BRIEF-DISCOVERY]", "[M-SCREENPLAY]", "[M-SHOT-IMAGE]"];
      const rows: string[] = [`stage | ${markers.join(" | ")}`];
      const stages = [...new Set(captured.filter((c) => c.stage.startsWith(P)).map((c) => c.stage))];
      for (const s of stages) {
        const all = captured.filter((c) => c.stage === s).map((c) => `${c.body.instructions}\n${typeof c.body.input === "string" ? c.body.input : JSON.stringify(c.body.input)}`).join("\n");
        rows.push(`${s} | ${markers.map((m) => (all.includes(m) ? "Y" : "-")).join(" | ")}`);
      }
      const files = await readdir(OUT);
      for (const f of files.filter((f) => f.startsWith(`17-${P}`) || f.startsWith(`18-${P}`) || f.startsWith(`20-${P}`))) {
        const t = await readFile(path.join(OUT, f), "utf8");
        rows.push(`${f} | ${markers.map((m) => (t.includes(m) ? "Y" : "-")).join(" | ")}`);
      }
      await save(`22-${P}-marker-table.txt`, rows.join("\n"));
    });
  }
});

describe("4. The real project's story field", () => {
  it("what the writer would receive for the-gaps-in-a-grocery-barcode-carry-info", async () => {
    const root = await freshLibrary(true);
    await cp(path.join(REAL_LIB, "projects", "the-gaps-in-a-grocery-barcode-carry-info"), path.join(root, "_library", "projects", "the-gaps-in-a-grocery-barcode-carry-info"), { recursive: true });
    const { storyFacts, productionNarrative } = await import("@/lib/projects/write-story");
    const { readProject } = await import("@/lib/projects/store");
    const p = await readProject("the-gaps-in-a-grocery-barcode-carry-info");
    await save("30-real-project-narrative.json", productionNarrative(p as any));
    await save("31-real-project-storyFacts.txt", await storyFacts(p.id));
  });
});

describe("5. Confirm with an ordinary title", () => {
  it("a real-looking title whose 40-character slug ends in a hyphen", async () => {
    await freshLibrary(true);
    const confirm = await import("@/app/api/projects/confirm-topic/route");
    const title = "The serving line that quietly doubles a supplement's real price";
    const r = await call(confirm, "POST", { idea: title, brandId: "zynava", decisionId: "forensic-slug-check-0001", displayName: title, originalTopic: "A story.", lunaTopics: [title], solRecommendedId: null });
    const { brandSlug } = await import("@/lib/brands/brands");
    note(`slug check: "${brandSlug(title)}" -> confirm status ${r.status} ${JSON.stringify(r.json)}`);
  });
});
