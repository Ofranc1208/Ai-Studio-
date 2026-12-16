/**
 * Shared platform-navigation config for the Content and Review stages.
 * Purpose: the order, labels, and honest availability of each platform tab.
 * Holds no platform knowledge, prompts, or generation behaviour; those belong
 * in each platform's own folder (see docs/03-studios/creative-studio.md).
 */

export const PLATFORMS = [
  { slug: "youtube-shorts", label: "YouTube Shorts" },
  { slug: "youtube-long", label: "YouTube Long" },
  { slug: "tiktok", label: "TikTok" },
  { slug: "instagram", label: "Instagram" },
  { slug: "facebook", label: "Facebook" },
  { slug: "reddit", label: "Reddit" },
  { slug: "x", label: "X" },
  { slug: "quora", label: "Quora" },
  { slug: "medium", label: "Medium" },
] as const;

export type PlatformSlug = (typeof PLATFORMS)[number]["slug"];

/** YouTube Shorts can write a content brief. The other platforms are still reserved. */
export const IMPLEMENTED: ReadonlySet<PlatformSlug> = new Set<PlatformSlug>(["youtube-shorts"]);

/** The platform scheduled to be developed first. */
export const FIRST_PLATFORM: PlatformSlug = "youtube-shorts";

export function platformLabel(slug: PlatformSlug): string {
  return PLATFORMS.find((p) => p.slug === slug)?.label ?? slug;
}
