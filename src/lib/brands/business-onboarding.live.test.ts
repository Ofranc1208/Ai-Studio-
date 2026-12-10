import { describe, expect, it } from "vitest";
import { MAX_DOWNLOAD_BYTES, fetchCompanyPages } from "@/lib/brands/business-onboarding/fetch-pages";

/** Run manually: STUDIO_LIVE_WEB_FETCH=1 npx vitest run business-onboarding.live */
describe("business onboarding live web", () => {
  it.skipIf(!process.env.STUDIO_LIVE_WEB_FETCH)("fetch zynava.com without LLM", async () => {
    const { pages, skipped, attempted } = await fetchCompanyPages("https://zynava.com");
    console.info({ attempted, skipped, pageTextLengths: pages.map((p) => ({ url: p.url, len: p.text.length })) });
    expect(pages.length).toBeGreaterThan(0);
    expect(pages[0]!.url).toMatch(/zynava\.com/i);
    expect(pages[0]!.text.length).toBeGreaterThan(500);
    const home = attempted.find((a) => a.outcome === "included");
    expect(home?.bytes).toBeGreaterThan(MAX_DOWNLOAD_BYTES - 1);
    expect(home?.contentType).toMatch(/text\/html/i);
    if (skipped.length) expect(skipped.every((s) => s.reason.length > 0)).toBe(true);
  }, 45_000);
});