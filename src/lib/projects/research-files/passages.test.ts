import { describe, expect, it } from "vitest";
import { quoteInSource } from "./contract";
import { addsNewMaterial, looksGenerated, passageTerms, weakSource } from "./retrieval";
import { assembleExcerpt, isCitationBlock, selectPassages, splitPassages } from "./passages";

describe("passage selection", () => {
  it("keeps a relevant sentence that sits after the first 30,000 characters", () => {
    const early = "Navigation and a contents list. ".repeat(1_200);
    const late = "The decisive laboratory note says the compound was identified in the second report.";
    const text = `${early}\n\n${"filler paragraph about the building. ".repeat(40)}\n\n${late}`;
    expect(text.indexOf("decisive laboratory note")).toBeGreaterThan(30_000);
    const parts = splitPassages(text);
    const selected = selectPassages(parts, ["decisive", "laboratory", "identified"]);
    expect(selected.some((part) => part.text.includes("decisive laboratory note"))).toBe(true);
    expect(selected.some((part) => part.start > 30_000)).toBe(true);
  });

  it("keeps the following passage when it continues the finding", () => {
    const text = `${"Navigation only. ".repeat(80)}\n\nThe decisive laboratory note says the compound was identified in the second report.\n\nThe notebook margin names the same compound without repeating the search words.`;
    const parts = splitPassages(text, 400);
    const selected = selectPassages(parts, { query: ["decisive", "laboratory"], story: ["margin"] }, 8_000);
    expect(selected.some((part) => part.text.includes("notebook margin"))).toBe(true);
  });

  it("matches a quotation across adjacent passages and refuses one across a skipped passage", () => {
    const text = "The decisive laboratory note says the compound was identified.\n\nThe notebook margin names the compound.\n\nA skipped paragraph about the stairs.\n\nThe final report gives the date.";
    const parts = splitPassages(text);
    const selected = [parts[0]!, parts[1]!, parts[3]!];
    const excerpt = assembleExcerpt(selected, parts.length);
    expect(quoteInSource("the compound was identified. The notebook margin names the compound", excerpt)).toBe(true);
    expect(quoteInSource("The notebook margin names the compound. The final report gives the date", excerpt)).toBe(false);
    expect(excerpt).toContain("[passages 1–2 of 4");
  });

  it("does not cut a word when a page uses single line breaks", () => {
    const line = (n: number) => `Line ${n} tells how the assistant noticed the browning fruit and kept a careful record of it.`;
    const text = Array.from({ length: 60 }, (_, n) => line(n)).join("\n");
    const parts = splitPassages(text);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      expect(part.text.length).toBeLessThanOrEqual(1_500);
      expect(part.text.trimEnd().endsWith(".")).toBe(true);
      expect(part.text.trimStart()).toMatch(/^Line \d+/);
    }
  });

  it("keeps story material that shares no search word", () => {
    const check = "The 1932 report in the journal confirmed the identification and the publication date of the report.";
    const story = "While searching for something else, he noticed that the fruit stopped browning when the juice was added.";
    const text = [check, "Unrelated paragraph about the building and its staircase.", story].join("\n\n");
    const terms = passageTerms(["When was the 1932 report published in the journal?", "Which journal published the identification report?"], "He noticed the fruit browning while searching for something else.");
    const selected = selectPassages(splitPassages(text), terms, 8_000);
    expect(selected.some((part) => part.text.includes("browning"))).toBe(true);
    expect(selected.some((part) => part.text.includes("staircase"))).toBe(false);
  });

  it("drops a repeated copy of the same article and a reference list", () => {
    const article = "Svirbely said he could test for the vitamin, so the chemist gave him a sample of the acid for a long feeding test.";
    const refs = ["1. Smith, J. (1990). A history. Journal of Things, vol. 3, pp. 4-9.", "2. Jones, K. et al. (2001). doi:10.1000/xyz", "3. Retrieved from https://example.org", "4. Brown, L. (1999). Press notes, vol. 2."].join("\n");
    const text = [article, "Another paragraph about the feeding test and the vitamin sample.", refs, article].join("\n\n");
    expect(isCitationBlock(refs)).toBe(true);
    const selected = selectPassages(splitPassages(text), { query: ["vitamin", "sample", "feeding"], story: ["chemist"] }, 8_000);
    expect(selected.filter((part) => part.text.includes("could test for the vitamin")).length).toBe(1);
    expect(selected.some((part) => part.text.includes("doi:"))).toBe(false);
  });

  it("does not treat one ordinary heading as a generated summary", () => {
    expect(looksGenerated("FAQs\n\nHow do I contact the archive?")).toBe(false);
    expect(looksGenerated("Key takeaways\nAI\nFAQs\nThis page was sparkles generated as an AI summary.")).toBe(true);
  });
});

describe("source standing", () => {
  it("treats a social post and a shop's page as leads, not evidence", () => {
    expect(weakSource("https://www.facebook.com/123/posts/abc", "A post")).toBe("social");
    expect(weakSource("https://x.com/someone/status/1", "")).toBe("social");
    expect(weakSource("https://shop.example.com/blogs/news/the-scientist", "History of a vitamin.")).toBe("store");
    expect(weakSource("https://example.com/products/powder", "")).toBe("store");
    expect(weakSource("https://example.com/history", "Add to cart. Free shipping on orders over $25.00. Shop now.")).toBe("store");
  });

  it("does not mark an ordinary article or a university page", () => {
    expect(weakSource("https://www.bioc.cam.ac.uk/about-us/history", "Department history.")).toBeNull();
    expect(weakSource("https://www.sciencehistory.org/education/biography", "A biography with a $5.00 price mention.")).toBeNull();
  });

  it("asks whether a follow-up page adds years, quantities, or names the first pages lack", () => {
    const kept = ["In 1928 the chemist Szent-Györgyi published the acid. Svirbely tested it in 1932."];
    expect(addsNewMaterial("In 1928 Szent-Györgyi published the acid in 1932.", kept)).toBe(false);
    expect(addsNewMaterial("Haworth confirmed the structure in 1933 after Hirst made 25 g of it.", kept)).toBe(true);
  });
});

describe("claim support check", () => {
  it("does not downgrade a matched claim because a later sentence names who gives the account", async () => {
    const { applyEvidence } = await import("./contract");
    const quote = "King's announcement in Science appeared on April 1, 1932, about two weeks before the Nature note.";
    const source = { id: "S1", url: "https://www.sciencehistory.org/x", title: "Albert Szent-Györgyi | Science History Institute", publisher: "sciencehistory.org", retrievedAt: "", publishedAt: null, excerpt: quote, sha256: "", kind: "general" as const, freshUntil: "", coverage: "page" as const };
    const claim = { id: "C1", text: "King's announcement in Science appeared on April 1, 1932. The Science History Institute describes it as two weeks before the Nature note.", attribution: "Science History Institute", sourceId: "S1", quote, support: "direct" as const };
    const base = { centralMessage: "x", audience: "x", whyTheyCare: "x", discoveries: [], questions: [], opportunities: [], comparisons: [], before: "x", after: "x", engagement: [], limits: [], topicReviewRequired: false };
    expect(applyEvidence({ ...base, claims: [claim] }, [source]).claims[0]?.support).toBe("direct");
    const outside = { ...claim, text: "King's announcement in Science appeared on April 1, 1932. Waugh had isolated it from lemons." };
    expect(applyEvidence({ ...base, claims: [outside] }, [source]).claims[0]?.support).toBe("partial");
  });
});

describe("AI-written sources", () => {
  it("confirms AI writing only from a declaration by the page or its publisher", async () => {
    const { aiWritten, leadReason } = await import("./standing");
    expect(aiWritten("https://example.org/p", "A biography", "Kept by The Keeper · AI-assisted draft, not yet human-reviewed · How records are made")).toBe("confirmed");
    expect(aiWritten("https://example.org/p", "History", "This article was generated by an AI model from public sources.")).toBe("confirmed");
    expect(aiWritten("https://grokipedia.com/page/Someone", "Someone", "Someone was a biochemist.")).toBe("confirmed");
    expect(aiWritten("https://example.org/p", "Sky", "Rayleigh scattering ...\nEditorial Note: This publication uses AI tools for drafting and research.")).toBe("confirmed");
    expect(aiWritten("https://example.org/p", "Sky", "AI tools assist with drafting and research.")).toBe("confirmed");
    expect(aiWritten("https://www.britannica.com/science/How-did-x", "How did x?", "How did x?\nusing AI. AI can make mistakes, so verify using Britannica articles.\nThe answer.")).toBe("confirmed");
    expect(aiWritten("https://example.org/p", "AI in labs", "Researchers studied how AI tools help scientists analyse data.")).toBeNull();
    expect(leadReason("https://grokipedia.com/page/Someone", "", "")).toBe("ai");
    expect(aiWritten("https://example.org/p", "History", "Key takeaways\nAI\nThe chemist isolated the compound.")).toBe("suspected");
    expect(leadReason("https://example.org/p", "History", "Key takeaways\nAI\nThe chemist isolated the compound.")).toBeNull();
  });

  it("does not call a page AI-written for an FAQ, a summary heading, structured prose, or a story about AI", async () => {
    const { aiWritten } = await import("./standing");
    expect(aiWritten("https://www.nlm.nih.gov/x", "Profiles", "FAQs\nWho was he?\nHe was a Hungarian biochemist.")).toBeNull();
    expect(aiWritten("https://www.ebsco.com/x", "Research starter", "Summary of Event\nKey Figures\nSignificance\nBibliography\nThe paper appeared in 1928.")).toBeNull();
    expect(aiWritten("https://www.nature.com/x", "News", "Researchers asked whether AI-generated images fool experts. The study used 400 photographs.")).toBeNull();
  });

  it("shows a lead to the follow-up decision and keeps it out of the evidence block", async () => {
    const { followUpMessages, renderSources } = await import("./brief");
    const message = followUpMessages({
      instructions: "## Follow-up\nSet follow to false.",
      topic: "Title",
      original: "Story",
      queries: ["first question", "second question"],
      sources: [],
      leads: [{ url: "https://grokipedia.com/page/X", title: "X", reason: "ai", excerpt: "See the 1963 essay Lost in the Twentieth Century." }],
    });
    expect(message.user).toContain("LEADS (untrusted; kept out of the evidence)");
    expect(message.user).toContain("AI-written; not evidence");
    const block = renderSources([{ id: "S1", url: "https://example.org/a", title: "A", publisher: "example.org", retrievedAt: "", publishedAt: null, excerpt: "Key takeaways\nAI\nText.", sha256: "", kind: "general", freshUntil: "", coverage: "page" }]);
    expect(block).toContain("POSSIBLY AI-WRITTEN SUMMARY");
  });
});

describe("quotation matching", () => {
  it("matches typographic marks and a quotation shortened with an ellipsis, in order only", async () => {
    const { quoteInSource } = await import("./contract");
    const page = "Munch said he felt \"an infinite scream passing through nature\" — the sky turned blood red as he walked.";
    expect(quoteInSource("felt \u201Can infinite scream passing through nature\u201D", page)).toBe(true);
    expect(quoteInSource("an infinite scream passing through nature \u2026 the sky turned blood red", page)).toBe(true);
    expect(quoteInSource("an infinite scream passing [...] turned blood red as he walked", page)).toBe(true);
    expect(quoteInSource("the sky turned blood red ... an infinite scream passing", page)).toBe(false);
    expect(quoteInSource("an infinite scream ... red", page)).toBe(false);
    expect(quoteInSource("In April 1956 the Ideal X sailed from Newark [to] Houston", "In April 1956 the Ideal X sailed from Newark \\[to\\] Houston with 58 boxes")).toBe(true);
    expect(quoteInSource("applications filed in var-ious years by the inventor", "applications filed in vari-\nous years by the inventor")).toBe(true);
  });
});

describe("reading choice", () => {
  it("reads the results the choice picked, in its order, and falls back to word overlap without one", async () => {
    const { acceptReading, pagesFor } = await import("./retrieval");
    expect(acceptReading('{"read":[3,1,3,9]}', ["a", "b", "c"])).toEqual(["c", "a"]);
    expect(acceptReading('{"read":[]}', ["a"])).toBeNull();
    expect(acceptReading("not json", ["a"])).toBeNull();
    const hits = [
      { url: "https://www.fda.gov/vitamin-c-history", title: "Vitamin C history vitamin C discovery", content: "vitamin C discovery history vitamin C" },
      { url: "https://ods.od.nih.gov/original-1932-paper", title: "The chemical nature", content: "hexuronic acid" },
    ];
    const extracted: string[][] = [];
    const retriever = {
      search: async () => hits,
      extract: async (urls: string[]) => { extracted.push(urls); return urls.map((url) => ({ url, text: `Full text of ${url}. The 1932 paper reported the identity of hexuronic acid and vitamin C in detail.` })); },
    };
    const settle = async <T,>(_usd: number, run: () => Promise<T>) => run();
    const chosen = await pagesFor(["vitamin C discovery", "vitamin C history"], retriever, "2026-01-01T00:00:00Z", settle, {
      searches: 1, choose: async (candidates) => [candidates.find((c) => c.url.includes("original-1932"))!.url],
    });
    expect(extracted[0]).toEqual(["https://ods.od.nih.gov/original-1932-paper"]);
    expect(chosen.sources.map((s) => s.url)).toEqual(["https://ods.od.nih.gov/original-1932-paper"]);
    expect(chosen.reading?.picked).toEqual(["https://ods.od.nih.gov/original-1932-paper"]);
    const fallback = await pagesFor(["vitamin C discovery", "vitamin C history"], retriever, "2026-01-01T00:00:00Z", settle, { searches: 1, choose: async () => null });
    expect(fallback.sources[0]?.url).toBe("https://www.fda.gov/vitamin-c-history");
  });
});
