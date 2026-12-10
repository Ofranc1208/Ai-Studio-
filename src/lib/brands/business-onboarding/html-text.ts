/** Strip HTML to plain text for onboarding excerpts. No browser engine. */

/** Remove scripts, styles, and other non-visible payloads before tag stripping. */
export function preprocessHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<script\b[^>]*type=["']application\/(?:ld\+)?json["'][^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<script[\s\S]*/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<style[\s\S]*/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

export function htmlToText(html: string, max = 12_000): string {
  let t = preprocessHtml(html);
  t = t.replace(/<[^>]+>/g, " ");
  t = t
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  return t.replace(/\s+/g, " ").trim().slice(0, max);
}

export function titleFromHtml(html: string): string {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return m?.[1]?.replace(/\s+/g, " ").trim().slice(0, 200) ?? "";
}