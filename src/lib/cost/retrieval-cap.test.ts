import { describe, expect, it } from "vitest";
import { capProviderText, RETRIEVAL_CHAR_CAP } from "./retrieval-cap";

describe("retrieval cap", () => {
  it("marks a document that is longer than the allowance and leaves a shorter one whole", () => {
    expect(capProviderText("short page")).toBe("short page");
    const long = "a".repeat(RETRIEVAL_CHAR_CAP + 25);
    const capped = capProviderText(long);
    expect(capped.startsWith("a".repeat(RETRIEVAL_CHAR_CAP))).toBe(true);
    expect(capped).toContain(`RETRIEVAL CAP ${RETRIEVAL_CHAR_CAP} of ${long.length} characters`);
  });
});
