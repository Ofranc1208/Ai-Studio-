import { afterEach, describe, expect, it } from "vitest";
import { claimGpu, gpuOwner, holdGpu, releaseGpu } from "./gpu-lock";

afterEach(() => {
  for (const owner of ["generate demo/s1", "generate demo/s2", "ugc clip-1", "ugc demo-s1-1", "storyboard demo", "angle actor/front", "portrait actor"]) releaseGpu(owner);
});

describe("one GPU lock for queues and single generations", () => {
  it("a second direct job is refused, and releasing after a failure lets the next job start", () => {
    const release = holdGpu("generate demo/s1");
    expect(gpuOwner()).toBe("generate demo/s1");
    expect(() => holdGpu("generate demo/s2")).toThrow(/GPU is busy \(generate demo\/s1\)/);
    expect(() => holdGpu("angle actor/front")).toThrow(/GPU is busy/);
    expect(() => holdGpu("portrait actor")).toThrow(/GPU is busy/);
    release();
    expect(gpuOwner()).toBeNull();
    const next = holdGpu("ugc clip-1");
    next();
    expect(gpuOwner()).toBeNull();
  });

  it("a shot inside a queue, and a talking clip inside that shot, do not take a second lock", () => {
    claimGpu("storyboard demo");
    const shot = holdGpu("generate demo/s1");
    expect(gpuOwner()).toBe("storyboard demo");
    const clip = holdGpu("ugc demo-s1-1");
    expect(gpuOwner()).toBe("storyboard demo");
    clip();
    shot();
    expect(gpuOwner()).toBe("storyboard demo");
    releaseGpu("storyboard demo");
    expect(gpuOwner()).toBeNull();
  });

  it("a direct talking clip holds the lock, and a keyframe cannot start until it is released", () => {
    const clip = holdGpu("ugc clip-1");
    expect(() => holdGpu("generate demo/s1")).toThrow(/GPU is busy \(ugc clip-1\)/);
    clip();
    expect(gpuOwner()).toBeNull();
  });
});
