import { writeFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { cardArgs, cardColors, makeTextCards, wrapCard } from "./cards";
import { startImageApproved } from "./refs";
import { createProject, readProject } from "./store";

describe("text cards for graphic shots", () => {
  useTempLibrary();
  it("reads brand colors and wraps text", () => {
    expect(cardColors("#0F766E and white")).toEqual({ bg: "0x0f766e", accent: "0xd9a441" });
    expect(cardColors("navy, gold").accent).toBe("0xd9a441");
    expect(cardColors("#121e31 ink navy, #65ad16 leaf green, #ff8700 orange")).toEqual({ bg: "0x121e31", accent: "0x65ad16" });
    expect(cardColors("")).toEqual({ bg: "0x15120f", accent: "0xffffff" });
    expect(wrapCard("Find the best price at Zynava")).toEqual(["Find the best", "price at Zynava"]);
    const a = cardArgs(["Hi: there"], { bg: "0x111111", accent: "0xffffff" }, 1080, 1920, "C:/f.ttf", "o.png");
    expect(a.join(" ")).toContain("color=c=0x111111:s=1080x1920");
    expect(a.join(" ")).toContain("Hi\\: there");
  });
  it("makes an approved card for each graphic shot without an image", async () => {
    process.env.STUDIO_CARD_FONT = __filename;
    await createProject({ id: "c1", displayName: "C", brandId: "zynava", format: { durationS: 4, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, shots: [{ id: "g1", order: 1, durationS: 2, technique: "graphic", onScreenText: "Find the best price at Zynava" }, { id: "s2", order: 2, durationS: 2, technique: "still-motion" }] });
    const r = await makeTextCards("c1", { render: async (args) => { await writeFile(args.at(-1)!, png(108, 192, "card")); } });
    expect(r.made).toEqual(["g1"]);
    const p = await readProject("c1");
    const g = p.shots.find((s) => s.id === "g1")!;
    expect(g.startImage?.file).toBe("cards/g1-v1.png");
    expect(await startImageApproved(p, g)).toBe(true);
    expect((await makeTextCards("c1", { render: async () => { throw new Error("no"); } })).made).toEqual([]);
    delete process.env.STUDIO_CARD_FONT;
  });
});

describe("closing card logo", () => {
  it("puts the logo on a light panel above the text", async () => {
    const { cardArgs, brandLogo } = await import("./cards");
    const a = cardArgs(["Find the best", "price at Zynava"], { bg: "0x121e31", accent: "0x65ad16" }, 1080, 1920, "f.ttf", "o.png", "logo.png");
    expect(a).toContain("-filter_complex");
    expect(a[a.indexOf("-i", 4) + 1]).toBe("logo.png");
    expect(a.join(" ")).toContain("overlay=");
    expect(brandLogo("missing/logo.png")).toBeNull();
    expect(brandLogo(__filename)).toBe(__filename);
  });
});

describe("phone screens", () => {
  it("turns phone shots into a designed comparison screen with placeholder prices", async () => {
    const { phoneShotsToUi, phoneUiArgs, PHONE_UI } = await import("./cards");
    const { ProjectSchema } = await import("./schema");
    const p = ProjectSchema.parse({
      schema: "studio.project.v1", id: "p", displayName: "P", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, createdAt: "t", updatedAt: "t",
      shots: [{ id: "ph", order: 1, durationS: 2, technique: "still-motion", imagePrompt: "A smartphone with a blank screen on the counter." }, { id: "jar", order: 2, durationS: 2, technique: "still-motion", imagePrompt: "A magnesium bottle on a shelf." }, { id: "t", order: 3, durationS: 2, technique: "talking", imagePrompt: "Diego holds his phone." }],
    });
    const r = phoneShotsToUi(p);
    expect(r.changed).toEqual(["ph"]);
    expect(r.project.shots[0]!.technique).toBe("graphic");
    expect(r.project.shots[0]!.notes).toContain(PHONE_UI);
    const a = phoneUiArgs("Same bottle, 3 stores", { bg: "0x121e31", accent: "0x65ad16" }, 1080, 1920, "f.ttf", "o.png", null).join(" ");
    expect(a).toContain("$—");
    expect(a).toContain("Best price");
    expect(a).not.toMatch(/\$\d/);
  });
});

describe("closing card layout", () => {
  it("long closing text starts below the logo panel", () => {
    const lines = ["Find the best", "price at Zynava", "Free price", "comparison", "Educational only", "• not medical"];
    const g = cardArgs(lines, { bg: "0x111111", accent: "0x22aa66" }, 1080, 1920, "C:/f.ttf", "o.png", "logo.png").join(" ");
    const panel = /drawbox=x=\d+:y=(\d+):w=\d+:h=(\d+):color=0xfffcf7/.exec(g)!;
    const firstY = Number(/fontsize=\d+:x=\(w-text_w\)\/2:y=(\d+)/.exec(g)![1]);
    expect(firstY).toBeGreaterThan(Number(panel[1]) + Number(panel[2]));
  });
});

describe("animated cards", () => {
  useTempLibrary();
  it("renders a Remotion card as a selected video take with its poster", async () => {
    process.env.STUDIO_CARD_FONT = __filename;
    await createProject({ id: "c2", displayName: "C", brandId: "zynava", format: { durationS: 4, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, shots: [{ id: "g1", order: 1, durationS: 2, technique: "graphic", onScreenText: "EXAMPLE PRICES\n$12 / 60\n$18 / 120", notes: "remotion:price" }] });
    let seen: unknown = null;
    const r = await makeTextCards("c2", { render: async () => { throw new Error("no ffmpeg"); }, animate: async (kind, props, mp4, poster, size) => { seen = { kind, props, size }; await writeFile(mp4, "video"); await writeFile(poster, png(108, 192, "p")); } });
    expect(r.made).toEqual(["g1"]);
    expect(seen).toMatchObject({ kind: "price", props: { tag: "EXAMPLE PRICES" }, size: { durationS: 3, fps: 30 } });
    const p = await readProject("c2");
    const g = p.shots.find((s) => s.id === "g1")!;
    expect(g.startImage?.file).toBe("cards/g1-v1.png");
    expect(g.takes.find((t) => t.takeId === g.selectedTakeId)?.file).toBe("cards/g1-v1.mp4");
    expect(g.approval.status).toBe("approved");
    delete process.env.STUDIO_CARD_FONT;
  });
});
