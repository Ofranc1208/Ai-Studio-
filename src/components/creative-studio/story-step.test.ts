import { describe, expect, it } from "vitest";
import { storyStep, storyStepHint, storyStepLabel } from "./story-step";

describe("story next step", () => {
  it("asks to select while a title is only on screen", () => {
    const step = storyStep({ titlesReady: true, pick: null, confirmed: false });
    expect(step).toBe("select");
    expect(storyStepLabel(step, "01")).toBe("Select title 01");
    expect(storyStepHint(step)).toMatch(/Viewing a title does not select it/);
    expect(storyStepHint(step)).toMatch(/Confirm story and title/);
  });

  it("asks to confirm after a title is selected and before it is saved", () => {
    const step = storyStep({ titlesReady: true, pick: 0, confirmed: false });
    expect(step).toBe("confirm");
    expect(storyStepLabel(step, "01")).toBe("Confirm story and title");
    expect(storyStepHint(step)).toMatch(/Continue opens the Master Brief after that save/);
  });

  it("leaves Continue in place only after confirmation", () => {
    const step = storyStep({ titlesReady: true, pick: 0, confirmed: true });
    expect(step).toBe("continue");
    expect(storyStepLabel(step, "01")).toBeNull();
    expect(storyStepHint(step)).toBeUndefined();
  });

  it("does not offer Select or Confirm before three titles exist", () => {
    const step = storyStep({ titlesReady: false, pick: null, confirmed: false });
    expect(step).toBe("need-titles");
    expect(storyStepLabel(step, "01")).toBeNull();
    expect(storyStepHint(step)).toBeUndefined();
  });

  it("does not treat a confirmed story as still waiting on a click", () => {
    expect(storyStep({ titlesReady: false, pick: null, confirmed: true })).toBe("continue");
  });
});
