import { NextResponse } from "next/server";
import { ANGLES, ANGLE_LABEL, ANGLE_USE } from "@/lib/actors/schema";
import { currentVersion } from "@/lib/actors/angles";
import { castingProfile } from "@/lib/actors/casting-profile";
import { listActors } from "@/lib/actors/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Compact, machine-readable actor directory for writers and LLMs choosing a cast:
 * who each actor is, why and how to use them, when to avoid them, their voice, sample, and which angles exist (with approval state and stated use).
 */
export async function GET() {
  const actors = await listActors();
  return NextResponse.json({
    schema: "studio.actor-directory.v1",
    rules: "The master portrait is the only identity reference unless approved angles exist (up to two approved angles plus the master). Never chain generated outputs. Keep shots 3 seconds or shorter.",
    angleUse: ANGLE_USE,
    actors: actors.map((a) => ({
      id: a.id,
      name: a.displayName,
      goodFor: a.casting.goodFor,
      why: a.casting.why,
      howToUse: a.casting.howToUse,
      avoid: a.casting.avoid,
      bestFormats: a.casting.bestFormats,
      bestSettings: a.casting.bestSettings,
      tags: a.casting.tags,
      gender: a.casting.gender,
      ageRange: a.casting.ageRange,
      ethnicity: a.casting.ethnicity,
      vibe: a.casting.vibe,
      bio: a.casting.bio,
      profile: castingProfile(a),
      promptIdentity: a.casting.promptIdentity,
      voice: { profile: a.references.voiceProfile, local: a.references.localVoiceProfile, recommended: a.casting.voice },
      approval: a.approval.status,
      master: a.references.masterPortrait ? `/api/actors/${a.id}/media/${a.references.masterPortrait}` : null,
      sample: a.sample ? { src: `/api/actors/${a.id}/media/${a.sample.file}`, review: a.sample.review?.status ?? "pending_review", reviewNotes: a.sample.review?.notes ?? "" } : null,
      angles: ANGLES.map((g) => {
        const v = currentVersion(a.angles[g]);
        return { angle: g, label: ANGLE_LABEL[g], use: ANGLE_USE[g], file: v ? `/api/actors/${a.id}/media/${v.file}` : null, version: v?.version ?? null, approval: v ? a.angles[g]?.approval.status ?? "pending_review" : "missing" };
      }),
    })),
  });
}