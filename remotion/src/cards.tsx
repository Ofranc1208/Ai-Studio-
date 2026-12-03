import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export type Colors = { bg: string; accent: string; highlight: string; paper: string };
export const DEFAULT_COLORS: Colors = { bg: "#121e31", accent: "#65ad16", highlight: "#ff8700", paper: "#fffcf7" };
const FONT = '"Segoe UI", "Arial", sans-serif';

const rise = (frame: number, fps: number, delay: number) => spring({ frame: frame - delay, fps, config: { damping: 18, stiffness: 140 } });
const fadeOut = (frame: number, total: number) => interpolate(frame, [total - 6, total], [1, 0.85], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

function Backdrop({ colors }: { colors: Colors }) {
  const frame = useCurrentFrame();
  const shift = interpolate(frame, [0, 120], [0, 60]);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% ${30 + shift / 10}%, ${colors.bg}ee 0%, ${colors.bg} 55%, #0a111d 100%)` }}>
      <div style={{ position: "absolute", left: -200 + shift, top: 260, width: 700, height: 700, borderRadius: 999, background: colors.accent, opacity: 0.08, filter: "blur(40px)" }} />
      <div style={{ position: "absolute", right: -220 - shift, bottom: 300, width: 640, height: 640, borderRadius: 999, background: colors.highlight, opacity: 0.07, filter: "blur(40px)" }} />
    </AbsoluteFill>
  );
}

export type HeadlineProps = { lines: string[]; colors?: Colors; kicker?: string };
export const Headline: React.FC<HeadlineProps> = ({ lines, colors = DEFAULT_COLORS, kicker }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width } = useVideoConfig();
  const longest = Math.max(...lines.map((l) => l.length), 1);
  const size = Math.min(150, Math.floor((width * 0.86) / (longest * 0.58)));
  const bar = interpolate(rise(frame, fps, 8 + lines.length * 5), [0, 1], [0, 1]);
  return (
    <AbsoluteFill style={{ fontFamily: FONT, opacity: fadeOut(frame, durationInFrames) }}>
      <Backdrop colors={colors} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", padding: 80 }}>
        {kicker ? <div style={{ color: colors.highlight, fontSize: 44, fontWeight: 800, letterSpacing: 6, marginBottom: 40, opacity: rise(frame, fps, 0) }}>{kicker}</div> : null}
        {lines.map((l, i) => {
          const s = rise(frame, fps, 3 + i * 5);
          return (
            <div key={i} style={{ color: colors.paper, fontSize: size, fontWeight: 900, lineHeight: 1.08, textAlign: "center", transform: `translateY(${(1 - s) * 80}px)`, opacity: s }}>
              {l}
            </div>
          );
        })}
        <div style={{ marginTop: 50, height: 16, width: 520 * bar, borderRadius: 8, background: colors.accent }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export type PriceRow = { label: string; price: number; servings: number; winner?: boolean };
export type PriceCardProps = { rows: PriceRow[]; tag: string; title?: string; footnote?: string; colors?: Colors };
const money = (n: number) => `$${n.toFixed(2)}`;
export const PriceCard: React.FC<PriceCardProps> = ({ rows, tag, title = "PRICE PER SERVING", footnote, colors = DEFAULT_COLORS }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ fontFamily: FONT, opacity: fadeOut(frame, durationInFrames) }}>
      <Backdrop colors={colors} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 300, flexDirection: "column" }}>
        <div style={{ background: colors.highlight, color: colors.bg, fontWeight: 900, fontSize: 46, letterSpacing: 5, padding: "14px 34px", borderRadius: 999, opacity: rise(frame, fps, 0) }}>{tag}</div>
        <div style={{ color: colors.paper, fontWeight: 900, fontSize: 92, marginTop: 50, opacity: rise(frame, fps, 3) }}>{title}</div>
        {rows.map((r, i) => {
          const s = rise(frame, fps, 8 + i * 10);
          const per = r.price / Math.max(1, r.servings);
          const count = interpolate(frame, [12 + i * 10, 30 + i * 10], [0, per], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const win = r.winner && frame > 34 + i * 10;
          return (
            <div key={i} style={{ marginTop: 60, width: 900, borderRadius: 36, padding: "40px 50px", background: win ? colors.accent : "rgba(255,252,247,0.08)", border: `4px solid ${win ? colors.accent : "rgba(255,252,247,0.25)"}`, transform: `translateX(${(1 - s) * (i % 2 ? 300 : -300)}px) scale(${win ? 1.04 : 1})`, opacity: s }}>
              <div style={{ color: colors.paper, fontSize: 46, fontWeight: 700, opacity: 0.9 }}>{`${r.label} - ${r.servings} servings`}</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 10 }}>
                <div style={{ color: colors.paper, fontSize: 64, fontWeight: 800 }}>{money(r.price)}</div>
                <div style={{ color: win ? colors.bg : colors.highlight, fontSize: 104, fontWeight: 900 }}>{money(count)}</div>
              </div>
              <div style={{ color: win ? colors.bg : colors.paper, fontSize: 38, fontWeight: 800, textAlign: "right", opacity: 0.85 }}>{win ? "PER SERVING - BETTER DEAL" : "PER SERVING"}</div>
            </div>
          );
        })}
        {footnote ? <div style={{ color: colors.paper, opacity: 0.75, fontSize: 38, marginTop: 60, fontWeight: 600 }}>{footnote}</div> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export type EndCardProps = { headline: string; sub?: string; small?: string; logo?: string | null; colors?: Colors };
export const EndCard: React.FC<EndCardProps> = ({ headline, sub, small, logo, colors = DEFAULT_COLORS }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const l = rise(frame, fps, 0);
  const h = rise(frame, fps, 8);
  const b = rise(frame, fps, 16);
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <Backdrop colors={colors} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", padding: 80 }}>
        {logo ? (
          <div style={{ background: colors.paper, borderRadius: 40, padding: "40px 60px", transform: `scale(${0.8 + 0.2 * l})`, opacity: l }}>
            <Img src={staticFile(logo)} style={{ width: 560, height: "auto", display: "block" }} />
          </div>
        ) : null}
        <div style={{ color: colors.paper, fontSize: 104, fontWeight: 900, textAlign: "center", lineHeight: 1.1, marginTop: 90, transform: `translateY(${(1 - h) * 60}px)`, opacity: h }}>{headline}</div>
        {sub ? <div style={{ marginTop: 50, background: colors.accent, color: colors.paper, fontSize: 50, fontWeight: 800, padding: "18px 44px", borderRadius: 999, opacity: b, transform: `scale(${0.9 + 0.1 * b})` }}>{sub}</div> : null}
        {small ? <div style={{ position: "absolute", bottom: 160, color: colors.paper, opacity: 0.7 * b, fontSize: 34, fontWeight: 600, textAlign: "center", padding: "0 80px" }}>{small}</div> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export type LabelBox = { x: number; y: number; w: number; h: number; rotate?: number; lines: Array<{ text: string; size: number; weight?: number }>; ink?: string; fill?: string; radius?: number; blur?: number };
export type LabelStillProps = { image: string; labels: LabelBox[] };
/** Paints label text onto blank labels; the photo's light shows through (multiply), with a soft curve at the edges. */
export const LabelStill: React.FC<LabelStillProps> = ({ image, labels }) => (
  <AbsoluteFill>
    <Img src={staticFile(image)} style={{ width: "100%", height: "100%" }} />
    {labels.map((b, i) => (
      <div key={i} style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, transform: `rotate(${b.rotate ?? 0}deg)`, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", mixBlendMode: b.fill ? "normal" : "multiply", background: b.fill, borderRadius: b.radius ?? 0, filter: b.blur ? `blur(${b.blur}px)` : undefined, fontFamily: FONT, color: b.ink ?? "#141414", overflow: "hidden" }}>
        {b.lines.map((l, k) => (
          <div key={k} style={{ fontSize: l.size, fontWeight: l.weight ?? 900, lineHeight: 1.05, letterSpacing: l.size > 40 ? 1 : 0, transform: "scaleY(1.05)", whiteSpace: "nowrap", opacity: 0.92 }}>{l.text}</div>
        ))}
        {b.lines.length || b.w > 60 ? <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(0,0,0,0.22), rgba(0,0,0,0.04) 18%, rgba(255,255,255,0.06) 45%, rgba(0,0,0,0.03) 80%, rgba(0,0,0,0.24))" }} /> : null}
      </div>
    ))}
  </AbsoluteFill>
);
