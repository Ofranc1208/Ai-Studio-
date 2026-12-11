import { NextResponse } from "next/server";
import { z } from "zod";
import { ANGLES } from "@/lib/actors/schema";
import { addAngleVersion, reviewAngle, setAngleVersion } from "@/lib/actors/angles";
import { generateAngle } from "@/lib/actors/generate-angle";
import { StudioError } from "@/lib/comfy/errors";
import { errorResponse } from "@/lib/http/responses";
import { sniffImage } from "@/lib/media/normalize";
import { DecisionBodySchema } from "@/lib/quality/approval";

export const dynamic = "force-dynamic";
export const maxDuration = 900;

const Angle = z.enum(ANGLES);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("generate"), angle: Angle, dryRun: z.boolean().default(false), seed: z.number().int().nonnegative().optional(), prompt: z.string().max(2000).optional() }),
  z.object({ action: z.literal("use"), angle: Angle, version: z.number().int().positive() }),
  DecisionBodySchema.extend({ action: z.literal("review"), angle: Angle }),
]);

/** One angle of the reference set: generate (from the master only; dryRun previews), use an older version, or approve/reject the current one. Multipart {angle, file} uploads your own picture as a new version. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const form = await request.formData();
      const angle = Angle.parse(form.get("angle"));
      const file = form.get("file");
      if (!(file instanceof File)) throw new StudioError("validation", "Choose an image file.");
      const bytes = Buffer.from(await file.arrayBuffer());
      const kind = sniffImage(bytes);
      if (kind !== "png" && kind !== "jpg") throw new StudioError("validation", "Use a PNG or JPG image.");
      return NextResponse.json({ actor: await addAngleVersion(id, angle, { bytes, ext: kind === "png" ? ".png" : ".jpg" }, { prompt: `uploaded ${file.name}` }) });
    }
    const b = Body.parse(await request.json());
    if (b.action === "generate") return NextResponse.json(await generateAngle(id, { angle: b.angle, dryRun: b.dryRun, seed: b.seed, prompt: b.prompt }));
    if (b.action === "use") return NextResponse.json({ actor: await setAngleVersion(id, b.angle, b.version) });
    const { action: _a, angle, ...decision } = b;
    return NextResponse.json({ actor: await reviewAngle(id, angle, decision) });
  } catch (error) {
    return errorResponse(error);
  }
}
