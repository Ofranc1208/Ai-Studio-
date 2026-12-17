/** Spoken duration from a word count. Shared by the story view and the visual outline. */
export function spokenSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (!words) return 0;
  return Math.max(0.5, Math.round((words / 2.5) * 100) / 100);
}
