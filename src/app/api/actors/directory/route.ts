import { NextResponse } from "next/server";
import { actorCapabilities, primaryVoice } from "@/lib/actors/capabilities";
import { ANGLE_USE } from "@/lib/actors/schema";
import { listActors } from "@/lib/actors/store";
import { approvalAuthority } from "@/lib/quality/approval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Compact, machine-readable actor directory for writers and LLMs choosing a cast: what each actor
 * looks like, the casting options, the evidence level of every capability, known limitations and the voice.
 */
export async function GET() {
  const actors = await listActors();
  return NextResponse.json({
    schema: "studio.actor-directory.v2",
    rules: "The master portrait is the identity anchor. At most two approved references are added to it per generation. Never chain generated outputs. An approved still does not prove the same thing on video; untested is not incapable. Potential roles are fictional suggestions, never facts about the performer.",
    angleUse: ANGLE_USE,
    actors: await Promise.all(actors.map(async (a) => ({
      id: a.id,
      name: a.displayName,
      identity: a.identity,
      casting: a.casting,
      limitations: a.limitations,
      doNotPairWith: a.doNotPairWith,
      approval: { status: a.approval.status, authority: approvalAuthority(a.approval) },
      voice: await primaryVoice(a),
      master: a.references.masterPortrait ? `/api/actors/${a.id}/media/${a.references.masterPortrait}` : null,
      sample: a.sample ? { src: `/api/actors/${a.id}/media/${a.sample.file}`, review: a.sample.review?.status ?? "pending_review" } : null,
      capabilities: await actorCapabilities(a),
    }))),
  });
}
