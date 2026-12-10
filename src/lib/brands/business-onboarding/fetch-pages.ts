/**
 * Bounded public page fetch for company discovery (homepage, about, products/services).
 */
import { StudioError } from "@/lib/comfy/errors";
import { assertPublicHttpUrl } from "@/lib/projects/research-files/retrieval";
import { htmlToText, titleFromHtml } from "./html-text";

export type FetchedPage = { url: string; title: string; text: string; fetchedAt: string };

export type SkippedPage = {
  url: string;
  reason: string;
  bytes?: number;
  contentType?: string | null;
};

export type PageFetchAttempt = {
  url: string;
  bytes?: number;
  contentType?: string | null;
  outcome: "included" | "skipped";
};

export const MAX_PAGES = 3;
/** Raw response body cap per page (decompressed HTML). */
export const MAX_DOWNLOAD_BYTES = 512_000;
const TIMEOUT_MS = 18_000;
const USER_AGENT = "AI-Production-Studio-Onboarding/1.0 (+local; company discovery)";
const MIN_USEFUL_TEXT = 80;
/** If the homepage yields this much cleaned text, skip about and products/service pages. */
export const SUFFICIENT_HOME_TEXT = 2_500;

const ABOUT_PATHS = ["/about", "/about-us", "/company"];
const SERVICE_PATHS = ["/products", "/services", "/how-it-works", "/product"];

export type FetchCompanyPagesResult = {
  pages: FetchedPage[];
  skipped: SkippedPage[];
  attempted: PageFetchAttempt[];
};

function normalizeSiteUrl(raw: string): string {
  const t = raw.trim();
  const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  const u = new URL(withProto);
  u.hash = "";
  if (!u.pathname.endsWith("/")) u.pathname = `${u.pathname}/`;
  return u.toString();
}

function sameOrigin(a: string, b: string): boolean {
  try {
    const A = new URL(a);
    const B = new URL(b);
    return A.protocol === B.protocol && A.host === B.host;
  } catch {
    return false;
  }
}

type FetchOk = {
  ok: true;
  html: string;
  finalUrl: string;
  bytes: number;
  contentType: string | null;
  truncated: boolean;
  reportedLength: number | null;
};

type FetchFail = {
  ok: false;
  reason: string;
  finalUrl?: string;
  bytes?: number;
  contentType?: string | null;
  reportedLength?: number | null;
};

type BodyRead =
  | { kind: "ok"; html: string; bytes: number; truncated: boolean }
  | { kind: "too_large"; reportedLength: number | null };

async function readHtmlBody(res: Response, allowTruncate: boolean): Promise<BodyRead> {
  const lenHeader = res.headers.get("content-length");
  const reportedLength = lenHeader ? Number(lenHeader) : null;
  if (
    !allowTruncate &&
    reportedLength !== null &&
    Number.isFinite(reportedLength) &&
    reportedLength > MAX_DOWNLOAD_BYTES
  ) {
    return { kind: "too_large", reportedLength };
  }

  const body = res.body;
  if (!body) {
    const buf = await res.arrayBuffer();
    const truncated = buf.byteLength > MAX_DOWNLOAD_BYTES;
    const slice = truncated ? buf.slice(0, MAX_DOWNLOAD_BYTES) : buf;
    const html = new TextDecoder("utf-8", { fatal: false }).decode(slice);
    return { kind: "ok", html, bytes: slice.byteLength, truncated };
  }

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  let truncated = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value?.length) continue;
    if (bytes + value.length > MAX_DOWNLOAD_BYTES) {
      const take = MAX_DOWNLOAD_BYTES - bytes;
      if (take > 0) chunks.push(value.subarray(0, take));
      bytes += take;
      truncated = true;
      try {
        await reader.cancel();
      } catch {
        /* skip */
      }
      break;
    }
    chunks.push(value);
    bytes += value.length;
  }

  const merged = new Uint8Array(bytes);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  const html = new TextDecoder("utf-8", { fatal: false }).decode(merged);
  return { kind: "ok", html, bytes, truncated };
}

async function fetchOne(url: string, allowTruncate: boolean): Promise<FetchOk | FetchFail> {
  await assertPublicHttpUrl(url);
  let current = url;
  for (let hop = 0; hop < 3; hop++) {
    const res = await fetch(current, {
      method: "GET",
      redirect: "manual",
      headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new StudioError("validation", "The website returned a redirect without a destination.");
      const next = new URL(loc, current).toString();
      if (!sameOrigin(next, url)) throw new StudioError("validation", "The website redirected outside the company domain.");
      await assertPublicHttpUrl(next);
      current = next;
      continue;
    }
  const contentType = res.headers.get("content-type");
  const reportedLength = res.headers.get("content-length");
  const reported = reportedLength ? Number(reportedLength) : null;
    if (!res.ok) {
      return {
        ok: false,
        reason: res.status === 404 ? "not_found" : `http_${res.status}`,
        finalUrl: res.url || current,
        contentType,
        reportedLength: reported,
      };
    }
    const bodyRead = await readHtmlBody(res, allowTruncate);
    if (bodyRead.kind === "too_large") {
      return {
        ok: false,
        reason: "response_too_large",
        finalUrl: res.url || current,
        bytes: bodyRead.reportedLength ?? undefined,
        contentType,
        reportedLength: bodyRead.reportedLength,
      };
    }
    const { html, bytes, truncated } = bodyRead;
    if (!allowTruncate && truncated) {
      return {
        ok: false,
        reason: "response_too_large",
        finalUrl: res.url || current,
        bytes: bytes || reported || undefined,
        contentType,
        reportedLength: reported,
      };
    }
    const finalUrl = res.url || current;
    if (!sameOrigin(finalUrl, url)) throw new StudioError("validation", "The website redirected outside the company domain.");
    return { ok: true, html, finalUrl, bytes, contentType, truncated, reportedLength: reported };
  }
  throw new StudioError("validation", "Too many redirects while reading the website.");
}

function skipLabel(reason: string, bytes?: number): string {
  if (reason === "not_found") return "Page not found.";
  if (reason === "response_too_large") {
    const kb = bytes ? ` (~${Math.round(bytes / 1024)} KB)` : "";
    return `Page exceeded the ${Math.round(MAX_DOWNLOAD_BYTES / 1024)} KB download limit${kb}.`;
  }
  if (reason === "insufficient_text") return "Page had too little readable text after cleanup.";
  if (reason.startsWith("http_")) return `Page returned HTTP ${reason.slice(5)}.`;
  return reason;
}

function toFetched(got: FetchOk, at: string): FetchedPage | null {
  const text = htmlToText(got.html);
  if (text.length < MIN_USEFUL_TEXT) return null;
  return { url: got.finalUrl, title: titleFromHtml(got.html) || got.finalUrl, text, fetchedAt: at };
}

async function firstUrlPath(
  origin: string,
  paths: string[],
  allowTruncate: boolean,
  at: string,
  skipped: SkippedPage[],
  attempted: PageFetchAttempt[],
): Promise<FetchedPage | null> {
  for (const p of paths) {
    const url = new URL(p, origin).toString();
    const got = await fetchOne(url, allowTruncate);
    if (!got.ok) {
      skipped.push({
        url,
        reason: skipLabel(got.reason, got.bytes ?? got.reportedLength ?? undefined),
        bytes: got.bytes ?? got.reportedLength ?? undefined,
        contentType: got.contentType,
      });
      attempted.push({ url, bytes: got.bytes, contentType: got.contentType, outcome: "skipped" });
      await delay();
      continue;
    }
    const page = toFetched(got, at);
    if (!page) {
      skipped.push({
        url: got.finalUrl,
        reason: skipLabel("insufficient_text", got.bytes),
        bytes: got.bytes,
        contentType: got.contentType,
      });
      attempted.push({ url: got.finalUrl, bytes: got.bytes, contentType: got.contentType, outcome: "skipped" });
      await delay();
      continue;
    }
    attempted.push({ url: got.finalUrl, bytes: got.bytes, contentType: got.contentType, outcome: "included" });
    return page;
  }
  return null;
}

/** Fetch homepage plus optional about and products/services pages (same origin only). */
export async function fetchCompanyPages(website: string): Promise<FetchCompanyPagesResult> {
  const homeUrl = normalizeSiteUrl(website);
  await assertPublicHttpUrl(homeUrl);
  const origin = new URL(homeUrl).origin;
  const at = new Date().toISOString();
  const pages: FetchedPage[] = [];
  const skipped: SkippedPage[] = [];
  const attempted: PageFetchAttempt[] = [];

  const homeGot = await fetchOne(homeUrl, true);
  let homePage: FetchedPage | null = null;
  if (homeGot.ok) {
    homePage = toFetched(homeGot, at);
    if (homePage) {
      pages.push(homePage);
      attempted.push({
        url: homeGot.finalUrl,
        bytes: homeGot.bytes,
        contentType: homeGot.contentType,
        outcome: "included",
      });
    } else {
      skipped.push({
        url: homeGot.finalUrl,
        reason: homeGot.truncated
          ? skipLabel("insufficient_text", homeGot.bytes)
          : skipLabel("insufficient_text", homeGot.bytes),
        bytes: homeGot.bytes,
        contentType: homeGot.contentType,
      });
      attempted.push({
        url: homeGot.finalUrl,
        bytes: homeGot.bytes,
        contentType: homeGot.contentType,
        outcome: "skipped",
      });
    }
  } else {
    skipped.push({
      url: homeUrl,
      reason: skipLabel(homeGot.reason, homeGot.bytes ?? homeGot.reportedLength ?? undefined),
      bytes: homeGot.bytes ?? homeGot.reportedLength ?? undefined,
      contentType: homeGot.contentType,
    });
    attempted.push({ url: homeUrl, bytes: homeGot.bytes, contentType: homeGot.contentType, outcome: "skipped" });
  }

  if (homePage && homePage.text.length >= SUFFICIENT_HOME_TEXT) {
    return { pages, skipped, attempted };
  }

  if (pages.length < MAX_PAGES) {
    const about = await firstUrlPath(origin, ABOUT_PATHS, false, at, skipped, attempted);
    if (about) pages.push(about);
  }

  if (pages.length < MAX_PAGES) {
    await delay();
    const services = await firstUrlPath(origin, SERVICE_PATHS, false, at, skipped, attempted);
    if (services) pages.push(services);
  }

  if (!pages.length) {
    throw new StudioError(
      "validation",
      "Could not read useful information from the website. Check the URL or enter company details manually in Settings.",
    );
  }
  return { pages, skipped, attempted };
}

function delay(ms = 350) {
  return new Promise((r) => setTimeout(r, ms));
}