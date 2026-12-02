/** Minimal RIFF/WAVE header reader (media processor). No decoding, no deps. */
export type WavInfo = {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  format: number;
  dataBytes: number;
  durationS: number;
};

export function readWavInfo(bytes: Buffer): WavInfo | null {
  if (bytes.length < 44) return null;
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") return null;
  let fmt: Omit<WavInfo, "dataBytes" | "durationS"> & { byteRate: number } | null = null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (id === "fmt " && size >= 16) {
      fmt = {
        format: bytes.readUInt16LE(offset + 8),
        channels: bytes.readUInt16LE(offset + 10),
        sampleRate: bytes.readUInt32LE(offset + 12),
        byteRate: bytes.readUInt32LE(offset + 16),
        bitsPerSample: bytes.readUInt16LE(offset + 22),
      };
    } else if (id === "data") {
      if (!fmt || fmt.byteRate <= 0) return null;
      const dataBytes = Math.min(size, bytes.length - offset - 8);
      const { byteRate, ...rest } = fmt;
      return { ...rest, dataBytes, durationS: dataBytes / byteRate };
    }
    offset += 8 + size + (size % 2);
  }
  return null;
}

/** PCM WAV duration from a standard header. Returns null if the file is not a readable WAV. */
export function wavDurationSeconds(bytes: Buffer): number | null {
  return readWavInfo(bytes)?.durationS ?? null;
}

/** Silent 16-bit mono PCM WAV (e.g. the audio track for image-to-video B-roll through the A2V graph). */
export function silentWav(durationS: number, sampleRate = 24_000): Buffer {
  const dataBytes = Math.round(durationS * sampleRate) * 2;
  const b = Buffer.alloc(44 + dataBytes);
  b.write("RIFF", 0, "ascii");
  b.writeUInt32LE(36 + dataBytes, 4);
  b.write("WAVEfmt ", 8, "ascii");
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sampleRate, 24);
  b.writeUInt32LE(sampleRate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36, "ascii");
  b.writeUInt32LE(dataBytes, 40);
  return b;
}
