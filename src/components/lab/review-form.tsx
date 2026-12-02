import { AUTOMATED_CHECKS, QUALITY_CHECK_IDS, type Quality } from "@/lib/quality/schema";
import { ReviewPanel } from "@/components/review/review-panel";

/** Clip review: the shared ReviewPanel wired to the clip endpoints. */
export function LabReviewForm({ id, checks, production, experimental = false }: { id: string; checks: Quality["checks"]; production: Quality["production"]; experimental?: boolean }) {
  return (
    <ReviewPanel
      endpoint={`/api/ugc/${id}/review`}
      ownerChecks={QUALITY_CHECK_IDS.filter((c) => !AUTOMATED_CHECKS.includes(c))}
      measuredChecks={AUTOMATED_CHECKS}
      current={checks}
      notes={production.notes}
      experimental={experimental}
      promoteEndpoint={`/api/ugc/${id}/promote`}
      extra={[{ label: "Re-run technical validation", endpoint: `/api/ugc/${id}/validate` }]}
    />
  );
}
