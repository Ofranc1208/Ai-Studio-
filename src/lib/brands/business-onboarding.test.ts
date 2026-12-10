import { describe, expect, it, vi } from "vitest";
import { DEFAULT_BRANDS, defaultProfile } from "@/lib/brands/brands";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { StudioError } from "@/lib/comfy/errors";
import { assertPublicHttpUrl } from "@/lib/projects/research-files/retrieval";
import { htmlToText, preprocessHtml } from "@/lib/brands/business-onboarding/html-text";
import {
  MAX_DOWNLOAD_BYTES,
  SUFFICIENT_HOME_TEXT,
  fetchCompanyPages,
} from "@/lib/brands/business-onboarding/fetch-pages";
import { CompanyOverviewDoc } from "@/lib/brands/business-onboarding/overview";
import {
  STUDIO_CREATIVE_OBJECTIVES,
  generateResearchAssignment,
} from "@/lib/brands/business-onboarding/research-assign";
import { loadResearchPromptTemplate } from "@/lib/brands/business-knowledge/prompt";
import type { Chat } from "@/lib/director/llm";
import { confirmCompanyOverview, getCompanyDiscoveryState } from "@/lib/brands/business-onboarding/discover";
import { savePendingOverview } from "@/lib/brands/business-onboarding/store";

const SAMPLE_BODY =
  "We compare prices for supplements at many retailers nationwide with independent, educational guidance for shoppers. ";
const SAMPLE_HTML = `<html><head><title>Acme</title></head><body><h1>About us</h1><p>${SAMPLE_BODY.repeat(48)}</p></body></html>`;

function htmlResponse(html: string, url: string, contentLength?: number) {
  const bytes = new TextEncoder().encode(html);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return {
    status: 200,
    ok: true,
    url,
    headers: {
      get: (name: string) => {
        if (name === "content-type") return "text/html; charset=utf-8";
        if (name === "content-length") return contentLength !== undefined ? String(contentLength) : String(bytes.length);
        return null;
      },
    },
    arrayBuffer: async () => buffer,
    body: null,
  };
}

describe("business onboarding", () => {
  useTempLibrary();

  it("refuses unsafe discovery URLs", async () => {
    await expect(assertPublicHttpUrl("http://127.0.0.1/")).rejects.toBeInstanceOf(StudioError);
    await expect(assertPublicHttpUrl("http://localhost/")).rejects.toBeInstanceOf(StudioError);
  });

  it("strips HTML and embedded app payloads", () => {
    const noisy = `<html><body><p>Visible copy</p><script id="__NEXT_DATA__">${"x".repeat(200_000)}</script></body></html>`;
    expect(htmlToText(noisy)).toBe("Visible copy");
    expect(preprocessHtml(noisy).length).toBeLessThan(500);
  });

  describe.sequential("fetchCompanyPages", () => {
    it("reads homepage with mocked fetch", async () => {
      const mockFetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
        htmlResponse(SAMPLE_HTML, String(input)) as Response,
      );
      try {
        const { pages } = await fetchCompanyPages("https://example.com");
        expect(mockFetch.mock.calls.length).toBeGreaterThan(0);
        expect(pages.length).toBeGreaterThan(0);
        expect(pages[0]!.text).toContain("compare prices");
        expect(pages[0]!.text.length).toBeGreaterThanOrEqual(SUFFICIENT_HOME_TEXT);
      } finally {
        mockFetch.mockRestore();
      }
    });

    it("skips oversized secondary page and continues", async () => {
      const shortHome = `<html><head><title>Acme</title></head><body><p>${SAMPLE_BODY}</p></body></html>`;
      const huge = `<html><body><p>Products</p><script>${"a".repeat(MAX_DOWNLOAD_BYTES + 50_000)}</script></body></html>`;
      const mockFetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const u = String(input);
        if (u.includes("/products")) {
          return htmlResponse(huge, u, MAX_DOWNLOAD_BYTES + 50_000) as Response;
        }
        const path = new URL(u).pathname;
        if (path === "/" || path === "") return htmlResponse(shortHome, u) as Response;
        return htmlResponse(SAMPLE_HTML, u) as Response;
      });
      try {
        const { pages, skipped } = await fetchCompanyPages("https://example.com");
        expect(pages.length).toBeGreaterThan(0);
        expect(skipped.some((s) => s.url.includes("/products") && s.reason.includes("download limit"))).toBe(true);
      } finally {
        mockFetch.mockRestore();
      }
    });

    it("allows truncated homepage over download cap when text is useful", async () => {
      const body =
        "<html><head><title>Co</title></head><body><p>" +
        "We help shoppers compare supplement prices across retailers nationwide with independent guidance. ".repeat(80) +
        `</p><script>${"z".repeat(MAX_DOWNLOAD_BYTES)}</script></body></html>`;
      const mockFetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
        htmlResponse(body, String(input), body.length) as Response,
      );
      try {
        const { pages, skipped } = await fetchCompanyPages("https://example.com");
        expect(pages).toHaveLength(1);
        expect(pages[0]!.text.length).toBeGreaterThan(SUFFICIENT_HOME_TEXT);
        expect(skipped.length).toBe(0);
      } finally {
        mockFetch.mockRestore();
      }
    });

    it("fails clearly when no readable pages", async () => {
      const mockFetch = vi.spyOn(globalThis, "fetch").mockImplementation(
        async (input) =>
          ({
            status: 404,
            ok: false,
            url: String(input),
            headers: { get: () => null },
            body: null,
          }) as unknown as Response,
      );
      try {
        await expect(fetchCompanyPages("https://example.com")).rejects.toMatchObject({
          kind: "validation",
        });
      } finally {
        mockFetch.mockRestore();
      }
    });
  });

  it("confirms pending company overview", async () => {
    const overview = CompanyOverviewDoc.parse({
      identity: { text: "Supplement price comparison", basis: "website", sourceUrl: "https://zynava.com/" },
      valueProposition: { text: "Save money comparing retailers", basis: "website", sourceUrl: "https://zynava.com/" },
      businessModel: { text: "Free comparison", basis: "inference" },
      productsAndServices: { text: "Search and guides", basis: "website", sourceUrl: "https://zynava.com/" },
      intendedAudience: { text: "Supplement shoppers", basis: "inference" },
      brandPositioning: { text: "Independent and educational", basis: "inference" },
      businessObjective: { text: "Build trust and awareness", basis: "proposed" },
      discoveredAt: new Date().toISOString(),
      website: "https://zynava.com",
    });
    await savePendingOverview("zynava", overview);
    expect((await getCompanyDiscoveryState("zynava")).status).toBe("pending");
    await confirmCompanyOverview("zynava");
    expect((await getCompanyDiscoveryState("zynava")).status).toBe("confirmed");
  });

  it("falls back to template personalization when researchAssign LLM is off", async () => {
    const profile = { ...defaultProfile(DEFAULT_BRANDS[0]!), website: "https://zynava.com" };
    const out = await generateResearchAssignment(profile, null, undefined);
    expect(out.fullPromptMarkdown).toContain("Zynava");
    expect(out.fullPromptMarkdown).not.toContain("{{COMPANY_NAME}}");
    expect(out.fullPromptMarkdown).toMatch(/creative director/i);
  });

  it("delivers creative objectives and company context to Sol mock chat", async () => {
    const template = await loadResearchPromptTemplate();
    const captured: { system?: string; user?: string } = {};
    const chat: Chat = async (system, user) => {
      captured.system = system;
      captured.user = user;
      const body = `## Company-specific research priorities\n### Education\nTeach supplement science basics.\n### Entertainment\nRelatable counter moments.\n### Brand awareness\nTrust without hard sell.\n\n${template}`;
      return JSON.stringify({
        fullPromptMarkdown: body,
        researchFocus: [
          "Education: myth-busting vitamin basics",
          "Entertainment: kitchen-shelf mini-stories",
          "Brand awareness: helpful friend tone",
          "Social: qualitative Shorts in supplement niche",
        ],
      });
    };
    const profile = {
      ...defaultProfile(DEFAULT_BRANDS[0]!),
      website: "https://zynava.com",
      ownerNotes: "Explore habits beyond price checks.",
    };
    const out = await generateResearchAssignment(profile, null, chat);
    expect(captured.system).toMatch(/creative director/i);
    expect(captured.user).toContain(STUDIO_CREATIVE_OBJECTIVES);
    expect(captured.user).toContain("Explore habits beyond price checks");
    expect(captured.user).toContain("BOUNDARIES");
    expect(out.fullPromptMarkdown).toContain("## A. Core Business Profile");
    expect(out.researchFocus.some((l) => /education/i.test(l))).toBe(true);
  });

  it("personalizes assignments per brand without collapsing to generic text", async () => {
    const template = await loadResearchPromptTemplate();
    const chatForBrand =
      (name: string): Chat =>
      async () =>
        JSON.stringify({
          fullPromptMarkdown: `## Company-specific research priorities\n### Education\n${name} edu.\n### Entertainment\n${name} fun.\n### Brand awareness\n${name} trust.\n\n${template}`,
          researchFocus: [
            `Education: ${name} learning angles`,
            `Entertainment: ${name} relatable beats`,
            `Brand awareness: ${name} recognition`,
            "Social: qualitative short-form patterns",
          ],
        });

    const brands = [
      { ...defaultProfile(DEFAULT_BRANDS[0]!), website: "https://zynava.com" },
      { ...defaultProfile(DEFAULT_BRANDS[1]!), website: "https://biznuvita.com" },
      { ...defaultProfile(DEFAULT_BRANDS[2]!), website: "https://smartrepayouts.com" },
    ] as const;

    const results = await Promise.all(brands.map((p) => generateResearchAssignment(p, null, chatForBrand(p.name))));
    expect(results[0]!.fullPromptMarkdown).toContain("Zynava edu");
    expect(results[1]!.fullPromptMarkdown).toContain("Biznuvita edu");
    expect(results[2]!.fullPromptMarkdown).toContain("Smart Repayouts edu");
    expect(results[0]!.fullPromptMarkdown).not.toContain("Biznuvita edu");
  });
});