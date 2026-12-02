export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.STUDIO_HISTORY_PRESERVE === "false") return;
  const { startHistoryPreserver } = await import("@/lib/history/preserve");
  startHistoryPreserver(15_000);
}
