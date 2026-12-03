import { KIND_LABEL, type Kind } from "./graph";
import { MEDIA_ROOTS, type LookupInput, type MediaRoot } from "./resolve";

const clean = (v: unknown, max = 400): string | undefined => (typeof v === "string" && v.length > 0 && v.length <= max ? v : undefined);

/** Lookup fields from a query string or JSON body. Paths are checked again (resolveUnder) where they are used. */
export function parseLookup(src: URLSearchParams | Record<string, unknown>): LookupInput {
  const get = (k: string) => (src instanceof URLSearchParams ? clean(src.get(k)) : clean(src[k]));
  const root = get("root");
  const kind = get("kind");
  return {
    kind: kind && kind in KIND_LABEL ? (kind as Kind) : undefined,
    label: get("label"),
    promptId: get("promptId") ?? null,
    root: root && (MEDIA_ROOTS as readonly string[]).includes(root) ? (root as MediaRoot) : undefined,
    rel: get("rel"),
    graphRel: get("graphRel"),
  };
}

/** The same lookup as a query string (for the links the panel builds). */
export function lookupQuery(l: LookupInput): string {
  const p = new URLSearchParams();
  if (l.kind) p.set("kind", l.kind);
  if (l.label) p.set("label", l.label);
  if (l.promptId) p.set("promptId", l.promptId);
  if (l.root) p.set("root", l.root);
  if (l.rel) p.set("rel", l.rel);
  if (l.graphRel) p.set("graphRel", l.graphRel);
  return p.toString();
}