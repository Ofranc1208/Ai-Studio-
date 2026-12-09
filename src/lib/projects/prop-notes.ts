/** A purpose already written as a use. An appearance note stays an appearance note. */
export function purposeFromNote(note: string): string {
  const t = note.trim();
  if (!/^(for|used for|used to)\b/i.test(t)) return "";
  return t.slice(0, 200);
}
