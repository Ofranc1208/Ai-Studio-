import { describe, expect, it } from "vitest";
import { pendingApproval, decide } from "@/lib/quality/approval";
import { pictureDecision } from "./picture-action";
import { generationBlock } from "./stills";
import { feasibilityLimits, groupRequirements, pictureStatus, requirementsFrom, visibleRequirements, type PictureInput } from "./requirements";

function picture(over: Partial<PictureInput> = {}): PictureInput {
  return {
    beatId: "b1",
    shotIds: ["s01"],
    intent: "A jar sits on the bench.",
    framing: "Close, eye level.",
    stillOrMotion: "still",
    continuity: "",
    person: "",
    place: "",
    wardrobe: "",
    object: "",
    personNeed: "none",
    placeNeed: "none",
    wardrobeNeed: "none",
    objectNeed: "none",
    ...over,
  };
}

const chemist = "A fictional adult chemist with short dark curls and round glasses";
const researcher = "A fictional adult woman researcher with dark hair tied back";

describe("visual requirements", () => {
  it("keeps two people apart, links an explicit reuse, and does not treat identical create wording as one identity", () => {
    const rows = requirementsFrom([
      picture({ shotIds: ["s01", "s02"], person: chemist, personNeed: "create", place: "An illustrated laboratory bench with cream paper", placeNeed: "create", object: "A glass jar with a handwritten label", objectNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s03"], person: researcher, personNeed: "create", place: "An illustrated laboratory bench with cream paper", placeNeed: "reuse", continuity: "Return to the illustrated laboratory bench with cream paper." }),
      picture({ beatId: "b2", shotIds: ["s04"], person: chemist, personNeed: "create" }),
      picture({ beatId: "b3", shotIds: ["s05", "s06"], person: chemist, personNeed: "reuse", continuity: `Keep ${chemist}.` }),
    ]);
    const people = rows.filter((row) => row.kind === "person");
    expect(people.map((row) => [row.text, row.relation])).toEqual([
      [chemist, "established"],
      [researcher, "independent"],
      [chemist, "unresolved"],
    ]);
    expect(people[0]!.shotIds).toEqual(["s01", "s02", "s05", "s06"]);
    expect(people[2]!.shotIds).toEqual(["s04"]);
    expect(people[2]!.relationNote).toMatch(/same identity/);
    const places = rows.filter((row) => row.kind === "place");
    expect(places).toHaveLength(1);
    expect(places[0]!.shotIds).toEqual(["s01", "s02", "s03"]);
    expect(rows.filter((row) => row.kind === "object")).toHaveLength(1);
  });

  it("leaves an unequal continuity sentence unresolved and flags two identities", () => {
    const rows = requirementsFrom([
      picture({ person: chemist, personNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s02"], person: researcher, personNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s03"], person: "The same curly-haired chemist beside the researcher", personNeed: "adapt", continuity: "Match both researchers in the room." }),
      picture({ beatId: "b3", shotIds: ["s04", "s05"], person: `${chemist} and ${researcher}`, personNeed: "adapt", continuity: `${chemist} ${researcher}` }),
    ]);
    expect(rows[2]!.relation).toBe("unresolved");
    expect(rows[2]!.relationNote).toMatch(/does not name an earlier/);
    expect(rows[3]!.multiPerson).toBe(true);
    expect(feasibilityLimits({ multiPerson: true, lettering: false, unresolved: false, missingPerson: false, stale: false })[0]).toMatch(/keeps one person/);
  });

  it("asks for no cast when no picture names a person, and hides requirements when the handoff is stale", () => {
    const quiet = requirementsFrom([
      picture({ shotIds: ["s01", "s02"], object: "A plain glass jar", objectNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s03"], object: "A plain glass jar", objectNeed: "create" }),
    ]);
    expect(quiet.some((row) => row.kind === "person")).toBe(false);
    expect(quiet.filter((row) => row.kind === "object").map((row) => row.relation)).toEqual(["independent", "unresolved"]);
    expect(visibleRequirements(false, [picture({ person: chemist, personNeed: "create" })])).toEqual([]);
  });

  it("marks quoted lettering and refuses held, pending, and unselected approved matches", () => {
    const rows = requirementsFrom([picture({ object: "A card reading “Vitamin C?”", objectNeed: "create", shotIds: ["s17", "s18"] })]);
    expect(rows[0]!.lettering).toBe(true);
    const plain = requirementsFrom([picture({ object: "A plain glass jar on the bench", objectNeed: "create", shotIds: ["s17"] })]);
    const shots = [{ id: "s17", refs: { characterId: null, with: [] }, lock: { setId: null, wardrobe: null, props: [] } }];
    expect(generationBlock(plain, [{ kind: "prop", approved: [], awaiting: [], held: ["teal-board"], rejected: [], missing: false, note: "" }], shots, true)).toMatch(/held/);
    expect(generationBlock(plain, [{ kind: "prop", approved: [{ id: "jar", why: "match" }], awaiting: [], held: [], rejected: [], missing: false, note: "" }], shots, true)).toMatch(/Select it/);
    expect(generationBlock(plain, [{ kind: "prop", approved: [], awaiting: [{ id: "jar", why: "pending" }], held: [], rejected: [], missing: false, note: "" }], shots, true)).toMatch(/waiting for approval/);
  });

  it("groups resources without merging unresolved rows, and counts pictures from their stills", () => {
    const rows = requirementsFrom([
      picture({ person: chemist, personNeed: "create", object: "A card reading “Vitamin C?”", objectNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s02"], person: researcher, personNeed: "create" }),
    ]);
    const groups = groupRequirements(rows);
    expect(groups.map((group) => group.id)).toEqual(["cast", "graphics"]);
    expect(groups[0]!.rows).toHaveLength(2);
    const image = { note: "visual:rev-a", sha256: "abc" };
    expect(pictureStatus("rev-a", [{ startImage: null, imageApproval: pendingApproval() }])).toBe("not-generated");
    expect(pictureStatus("rev-a", [{ startImage: image, imageApproval: pendingApproval() }])).toBe("awaiting-review");
    expect(pictureStatus("rev-a", [{ startImage: image, imageApproval: decide({ decision: "approve", by: "Owner", pins: { "shot.image": "abc" }, at: "2026-12-18T00:00:00.000Z" }) }])).toBe("approved");
    expect(pictureStatus("rev-a", [
      { startImage: image, imageApproval: pendingApproval() },
      { startImage: null, imageApproval: pendingApproval() },
    ])).toBe("stale");
  });

  it("uses one picture action before offers are loaded and after a match is selected", () => {
    const row = { id: "object-1", text: "A plain glass jar", kind: "object" as const, relation: "independent", lettering: false, multiPerson: false, chosen: false };
    expect(pictureDecision("not-generated", [row], {}, []).action).toBe("none");
    expect(pictureDecision("not-generated", [row], {}, []).blocked).toMatch(/not reviewed/);
    expect(pictureDecision("not-generated", [{ ...row, chosen: true }], {}, []).action).toBe("generate");
    expect(pictureDecision("awaiting-review", [], {}, []).action).toBe("review");
    expect(pictureDecision("approved", [], {}, []).action).toBe("none");
    expect(pictureDecision("rejected", [], {}, []).action).toBe("regenerate");
    const missing = { kind: "prop", approved: [], awaiting: [], held: [], rejected: [], missing: true };
    expect(pictureDecision("not-generated", [row], { "object-1": missing }, []).action).toBe("create-reference");
  });

  it("keeps one note for a repeated jar requirement and a separate note for its lettering", () => {
    const jar = "A squat clear glass specimen jar with the lettering “Godnose?”";
    const objectRow = { id: "object-1", text: jar, kind: "object" as const, relation: "independent", lettering: true, multiPerson: false, chosen: false };
    const letteringRow = { ...objectRow, id: "lettering-1" };
    const decision = pictureDecision("not-generated", [objectRow, objectRow, letteringRow], {}, []);
    expect(decision.notes.map((note) => note.id)).toEqual(["object-1", "lettering-1"]);
    expect(decision.notes.map((note) => note.text)).toEqual([`${jar} is not reviewed.`, `${jar} is not reviewed.`]);
    const groups = groupRequirements([{
      id: "object-1",
      kind: "object" as const,
      text: jar,
      need: "create" as const,
      continuity: "",
      shotIds: ["s01", "s02"],
      motion: "still" as const,
      relation: "independent" as const,
      relationNote: "",
      lettering: true,
      multiPerson: false,
    }]);
    expect(groups.map((group) => group.id)).toEqual(["props", "graphics"]);
    expect(groups.every((group) => group.rows.length === 1 && group.rows[0]?.id === "object-1")).toBe(true);
  });
});
