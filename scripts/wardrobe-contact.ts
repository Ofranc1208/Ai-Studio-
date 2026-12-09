/**
 * One contact sheet of the current wardrobe boards, for review.
 * It is not a production reference and it is not approved.
 */
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { BOARD_ORDER } from "../src/lib/wardrobe/collection";
import { listOutfits, outfitFile } from "../src/lib/wardrobe/store";
import { managedLibraryRoot } from "../src/lib/storage/roots";

const FFMPEG = "C:\\Users\\oscar\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin\\ffmpeg.exe";

async function main() {
  const outfits = new Map((await listOutfits()).map((outfit) => [outfit.id, outfit]));
  const dir = path.join(os.tmpdir(), "wardrobe-contact");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  let n = 0;
  for (const id of BOARD_ORDER) {
    const file = outfitFile(outfits.get(id)!);
    if (!file) continue;
    await copyFile(file, path.join(dir, `${String(n).padStart(2, "0")}.png`));
    n += 1;
  }
  const out = path.join(managedLibraryRoot(), "wardrobe", "contact-sheet.png");
  execFileSync(FFMPEG, ["-hide_banner", "-y", "-framerate", "1", "-i", path.join(dir, "%02d.png"), "-frames:v", "1", "-vf", "scale=240:240:force_original_aspect_ratio=increase,crop=240:240,tile=6x5:padding=8:color=white", out], { stdio: "inherit" });
  console.log(`contact ${n} ${out}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
