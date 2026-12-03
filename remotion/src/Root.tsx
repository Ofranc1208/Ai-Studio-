import React from "react";
import { Composition, Still } from "remotion";
import { EndCard, Headline, LabelStill, PriceCard, DEFAULT_COLORS } from "./cards";

type Sized = { durationS?: number; width?: number; height?: number; fps?: number };
const meta = ({ props }: { props: Record<string, unknown> & Sized }) => {
  const fps = props.fps ?? 30;
  return { durationInFrames: Math.max(15, Math.round((props.durationS ?? 3) * fps)), fps, width: props.width ?? 1080, height: props.height ?? 1920 };
};

export const Root: React.FC = () => (
  <>
    <Composition id="Headline" component={Headline as React.FC<any>} durationInFrames={90} fps={30} width={1080} height={1920} calculateMetadata={meta as any}
      defaultProps={{ lines: ["BOTTLE PRICE", "IS NOT THE DEAL"], colors: DEFAULT_COLORS }} />
    <Composition id="PriceCard" component={PriceCard as React.FC<any>} durationInFrames={90} fps={30} width={1080} height={1920} calculateMetadata={meta as any}
      defaultProps={{ tag: "EXAMPLE PRICES", rows: [{ label: "Bottle A", price: 12, servings: 60 }, { label: "Bottle B", price: 18, servings: 120, winner: true }], footnote: "Example numbers, not real prices", colors: DEFAULT_COLORS }} />
    <Composition id="EndCard" component={EndCard as React.FC<any>} durationInFrames={90} fps={30} width={1080} height={1920} calculateMetadata={meta as any}
      defaultProps={{ headline: "Find the best price at Zynava", sub: "Free price comparison", small: "Educational only, not medical advice", logo: null, colors: DEFAULT_COLORS }} />
    <Still id="LabelStill" component={LabelStill as React.FC<any>} width={1088} height={1920} calculateMetadata={meta as any} defaultProps={{ image: "", labels: [] }} />
  </>
);
