import { describe, expect, it } from "vitest";
import { readWavInfo, wavDurationSeconds } from "./wav";

function pcmWav(sampleRate: number, channels: number, seconds: number, extraChunk = false): Buffer {
  const dataSize = Math.round(sampleRate * seconds) * channels * 2;
  const extra = extraChunk ? Buffer.concat([Buffer.from("LIST"), Buffer.from([4, 0, 0, 0]), Buffer.from("INFO")]) : Buffer.alloc(0);
  const head = Buffer.alloc(36);
  head.write("RIFF", 0);
  head.writeUInt32LE(28 + extra.length + 8 + dataSize, 4);
  head.write("WAVE", 8);
  head.write("fmt ", 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(sampleRate, 24);
  head.writeUInt32LE(sampleRate * channels * 2, 28);
  head.writeUInt16LE(channels * 2, 32);
  head.writeUInt16LE(16, 34);
  const dataHead = Buffer.alloc(8);
  dataHead.write("data", 0);
  dataHead.writeUInt32LE(dataSize, 4);
  return Buffer.concat([head, extra, dataHead, Buffer.alloc(dataSize)]);
}

describe("readWavInfo", () => {
  it("reads rate, channels and duration of a 24 kHz mono take", () => {
    const info = readWavInfo(pcmWav(24000, 1, 3.84))!;
    expect(info.sampleRate).toBe(24000);
    expect(info.channels).toBe(1);
    expect(info.durationS).toBeCloseTo(3.84, 6);
  });
  it("skips non-audio chunks before data", () => {
    expect(wavDurationSeconds(pcmWav(48000, 2, 1, true))).toBeCloseTo(1, 6);
  });
  it("returns null for non-WAV bytes", () => {
    expect(readWavInfo(Buffer.from("not a wav file at all, definitely not, nope....."))).toBeNull();
  });
});
