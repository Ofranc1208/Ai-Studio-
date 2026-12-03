/**
 * Measured checks for an automatic dialogue-take decision (no listening):
 * duration vs the text, speaking pace, clipping, and pitch (median in the
 * actor's range, enough movement to not be monotone, no wild jumps). Pure
 * Node, 16-bit PCM WAV only. WER is added when a local ASR result is given.
 */
import { readWavInfo } from "@/lib/media/wav";

export type TakeMeasure = { durationS: number; wordsPerS: number; peak: number; clippedFrac: number; f0Median: number; f0RangeSt: number; voicedFrac: number; wer: number | null };
export type TakeCheck = { label: string; ok: boolean; detail: string };
export type Presentation = "male" | "female" | "any";

const words = (t: string) => t.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;

/** Mono float samples from a 16-bit PCM WAV (channels averaged). */
export function pcmSamples(bytes: Buffer): { samples: Float32Array; sampleRate: number } | null {
  const info = readWavInfo(bytes);
  if (!info || info.format !== 1 || info.bitsPerSample !== 16) return null;
  let off = 12;
  while (off + 8 <= bytes.length && bytes.toString("ascii", off, off + 4) !== "data") off += 8 + bytes.readUInt32LE(off + 4) + (bytes.readUInt32LE(off + 4) % 2);
  const start = off + 8;
  const n = Math.floor(info.dataBytes / 2 / info.channels);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < info.channels; c++) s += bytes.readInt16LE(start + (i * info.channels + c) * 2);
    out[i] = s / info.channels / 32768;
  }
  return { samples: out, sampleRate: info.sampleRate };
}

/** Autocorrelation pitch of one frame (Hz), or 0 when unvoiced. */
function framePitch(x: Float32Array, sr: number): number {
  let energy = 0;
  for (const v of x) energy += v * v;
  if (energy / x.length < 1e-4) return 0;
  const minLag = Math.floor(sr / 400);
  const maxLag = Math.floor(sr / 65);
  let best = 0;
  let bestLag = 0;
  for (let lag = minLag; lag <= maxLag && lag < x.length; lag++) {
    let s = 0;
    for (let i = 0; i + lag < x.length; i++) s += x[i]! * x[i + lag]!;
    if (s > best) { best = s; bestLag = lag; }
  }
  return bestLag && best / energy > 0.45 ? sr / bestLag : 0;
}

const pct = (a: number[], q: number) => a[Math.min(a.length - 1, Math.max(0, Math.round((a.length - 1) * q)))]!;

export function measureTake(bytes: Buffer, text: string, wer: number | null = null): TakeMeasure | null {
  const pcm = pcmSamples(bytes);
  if (!pcm) return null;
  const { samples, sampleRate: sr } = pcm;
  const durationS = samples.length / sr;
  let peak = 0;
  let clipped = 0;
  for (const v of samples) { const a = Math.abs(v); if (a > peak) peak = a; if (a >= 0.999) clipped++; }
  // Pitch on a ~8 kHz copy (enough for 65-400 Hz, about 9x faster).
  const k = Math.max(1, Math.floor(sr / 8000));
  const low = new Float32Array(Math.floor(samples.length / k));
  for (let i = 0; i < low.length; i++) { let s = 0; for (let j = 0; j < k; j++) s += samples[i * k + j]!; low[i] = s / k; }
  const lsr = sr / k;
  const frame = Math.floor(lsr * 0.04);
  const hop = Math.floor(lsr * 0.02);
  const f0: number[] = [];
  let frames = 0;
  for (let i = 0; i + frame <= low.length; i += hop) {
    frames++;
    const p = framePitch(low.subarray(i, i + frame), lsr);
    if (p) f0.push(p);
  }
  f0.sort((a, b) => a - b);
  const med = f0.length ? pct(f0, 0.5) : 0;
  const range = f0.length > 10 ? 12 * Math.log2(pct(f0, 0.9) / pct(f0, 0.1)) : 0;
  return { durationS, wordsPerS: durationS ? words(text) / durationS : 0, peak, clippedFrac: samples.length ? clipped / samples.length : 0, f0Median: med, f0RangeSt: range, voicedFrac: frames ? f0.length / frames : 0, wer };
}

const F0: Record<Presentation, [number, number]> = { male: [70, 190], female: [130, 320], any: [70, 320] };

/** Pass/fail per measured check; a take is auto-approved only when every check passes. */
export function takeChecks(m: TakeMeasure, text: string, who: Presentation): TakeCheck[] {
  const n = words(text);
  const [lo, hi] = F0[who];
  const checks: TakeCheck[] = [
    { label: "length fits the line", ok: m.durationS >= Math.max(0.6, n / 5) && m.durationS <= n / 1.2 + 1.5, detail: `${m.durationS.toFixed(2)} s for ${n} words` },
    { label: "speaking pace", ok: m.wordsPerS >= 1.4 && m.wordsPerS <= 4.3, detail: `${m.wordsPerS.toFixed(2)} words/s` },
    { label: "no clipping", ok: m.clippedFrac < 0.001 && m.peak > 0.05, detail: `peak ${m.peak.toFixed(2)}, clipped ${(m.clippedFrac * 100).toFixed(3)}%` },
    { label: "pitch in the actor's range", ok: m.f0Median >= lo && m.f0Median <= hi, detail: `median ${m.f0Median.toFixed(0)} Hz (want ${lo}-${hi})` },
    { label: "natural pitch movement", ok: m.f0RangeSt >= 1.5 && m.f0RangeSt <= 16, detail: `${m.f0RangeSt.toFixed(1)} semitones p10-p90` },
    { label: "mostly speech", ok: m.voicedFrac >= 0.2, detail: `${Math.round(m.voicedFrac * 100)}% voiced frames` },
  ];
  if (m.wer !== null) checks.push({ label: "words match (WER)", ok: m.wer <= 0.15, detail: `WER ${(m.wer * 100).toFixed(0)}%` });
  return checks;
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** 0..999999 in words ("120" -> "one hundred twenty"); larger numbers are left as digits. */
export function numberWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) return String(n);
  if (n < 20) return ONES[n]!;
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${numberWords(n % 100)}` : ""}`;
  return `${numberWords(Math.floor(n / 1000))} thousand${n % 1000 ? ` ${numberWords(n % 1000)}` : ""}`;
}
const NUMBER_WORD = new Set([...ONES, ...TENS.filter(Boolean), "hundred", "thousand"]);
/** Say digits the way a voice reads them: "$12" -> "twelve dollars", "$0.20" -> "twenty cents", "20¢" -> "twenty cents", "1,200" -> "one thousand two hundred", "50%" -> "fifty percent". */
export function spellNumbers(text: string): string {
  const int = (d: string) => numberWords(Number(d.replace(/,/g, "")));
  return text
    .replace(/\$\s?(\d[\d,]*)(?:\.(\d{2}))?/g, (_, d: string, c?: string) => {
      const dollars = Number(d.replace(/,/g, ""));
      const cents = c ? Number(c) : 0;
      const parts = [dollars ? `${int(d)} ${dollars === 1 ? "dollar" : "dollars"}` : "", cents ? `${numberWords(cents)} ${cents === 1 ? "cent" : "cents"}` : ""].filter(Boolean);
      return ` ${parts.join(" ") || "zero dollars"} `;
    })
    .replace(/(\d[\d,]*)\s?¢/g, (_, d: string) => ` ${int(d)} cents `)
    .replace(/(\d[\d,]*)\s?%/g, (_, d: string) => ` ${int(d)} percent `)
    .replace(/\d{1,3}(?:,\d{3})+|\d+/g, (d) => ` ${int(d)} `);
}
const werWords = (s: string) => {
  const w = spellNumbers(s).toLowerCase().replace(/[’`]/g, "'").replace(/-/g, " ").replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
  // "one hundred and twenty" reads the same as "one hundred twenty"
  return w.filter((x, i) => !(x === "and" && NUMBER_WORD.has(w[i - 1] ?? "") && NUMBER_WORD.has(w[i + 1] ?? "")));
};
function edits(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]!;
    d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]!; d[j] = Math.min(d[j]! + 1, d[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return d[b.length]!;
}

/**
 * Word error rate of a transcript against the line. Names in `tolerate` (brand
 * names the recognizer cannot know, like "Zynava") count as right when the
 * heard word is within two letters of them ("Zinava", "Zenava").
 */
export function wordErrorRate(line: string, heard: string, tolerate: string[] = []): number {
  const r = werWords(line);
  const h = werWords(heard);
  if (!r.length) return h.length ? 1 : 0;
  const names = new Set(tolerate.flatMap(werWords));
  const same = (a: string, b: string) => a === b || (names.has(a) && edits(a, b) <= 2);
  const d = Array.from({ length: h.length + 1 }, (_, j) => j);
  for (let i = 1; i <= r.length; i++) {
    let prev = d[0]!;
    d[0] = i;
    for (let j = 1; j <= h.length; j++) { const t = d[j]!; d[j] = Math.min(d[j]! + 1, d[j - 1]! + 1, prev + (same(r[i - 1]!, h[j - 1]!) ? 0 : 1)); prev = t; }
  }
  return Math.round((d[h.length]! / r.length) * 1000) / 1000;
}
