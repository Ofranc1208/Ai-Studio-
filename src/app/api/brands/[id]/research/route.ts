import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import {
  approvePendingResearch,
  readApprovedResearch,
  readPendingResearch,
  readPreviousResearch,
  rejectPendingResearch,
  removeApprovedResearch,
  restorePreviousToPending,
  savePendingResearch,
} from "@/lib/brands/business-knowledge";
import { extractSectionD } from "@/lib/brands/business-knowledge/parse";
import { readBrandProfile } from "@/lib/brands/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const profile = await readBrandProfile(id);
    const pending = await readPendingResearch(id);
    const approved = await readApprovedResearch(id);
    const previous = await readPreviousResearch(id);
    let sectionDPreview: string | null = null;
    if (pending) {
      try { sectionDPreview = extractSectionD(pending).slice(0, 2000); } catch { /* invalid until fixed */ }
    } else if (approved) {
      try { sectionDPreview = extractSectionD(approved).slice(0, 2000); } catch { /* legacy file */ }
    }
    return NextResponse.json({
      status: profile.businessResearch?.status ?? "none",
      uploadedAt: profile.businessResearch?.uploadedAt ?? null,
      approvedAt: profile.businessResearch?.approvedAt ?? null,
      hasPending: Boolean(pending),
      hasApproved: Boolean(approved),
      hasPrevious: Boolean(previous?.trim()),
      sectionDPreview,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

const Upload = z.object({ markdown: z.string().min(500).max(500_000) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { markdown } = Upload.parse(await request.json());
    const profile = await savePendingResearch((await context.params).id, markdown);
    return NextResponse.json({ profile });
  } catch (error) {
    return errorResponse(error);
  }
}

const Review = z.object({
  action: z.enum(["approve", "reject", "remove", "restorePrevious"]),
  by: z.string().max(80).optional(),
  replacePending: z.boolean().optional(),
});

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const body = Review.parse(await request.json());
    if (body.action === "approve") {
      return NextResponse.json({ profile: await approvePendingResearch(id, body.by ?? "Owner") });
    }
    if (body.action === "reject") {
      return NextResponse.json({ profile: await rejectPendingResearch(id) });
    }
    if (body.action === "remove") {
      return NextResponse.json({ profile: await removeApprovedResearch(id) });
    }
    return NextResponse.json({ profile: await restorePreviousToPending(id, body.replacePending === true) });
  } catch (error) {
    return errorResponse(error);
  }
}