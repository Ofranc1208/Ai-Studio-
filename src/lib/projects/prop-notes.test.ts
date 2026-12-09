import { describe, expect, it } from "vitest";
import { purposeFromNote } from "./prop-notes";

describe("prop purpose", () => {
  it("copies a use and leaves an appearance note alone", () => {
    expect(purposeFromNote("used to show the product in the hand")).toBe("used to show the product in the hand");
    expect(purposeFromNote("small white plastic supplement bottle with a white screw cap")).toBe("");
  });
});