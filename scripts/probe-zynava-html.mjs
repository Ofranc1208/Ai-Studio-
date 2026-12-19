const MAX = 512_000;
const ua = "AI-Production-Studio-Onboarding/1.0 (+local; company discovery)";

function preprocess(html) {
  let h = html
    .replace(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<script\b[^>]*type=["']application\/(?:ld\+)?json["'][^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<script[\s\S]*/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<style[\s\S]*/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  return h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

async function probe(url) {
  const r = await fetch(url, { headers: { Accept: "text/html", "User-Agent": ua } });
  const buf = await r.arrayBuffer();
  const html = Buffer.from(buf).toString("utf8");
  const capped = html.slice(0, MAX);
  console.log(url, "raw", buf.byteLength, "type", r.headers.get("content-type"), "capText", preprocess(capped).length, "fullText", preprocess(html).length);
}

for (const u of ["https://zynava.com/", "https://zynava.com/about", "https://zynava.com/faq"]) {
  await probe(u);
}