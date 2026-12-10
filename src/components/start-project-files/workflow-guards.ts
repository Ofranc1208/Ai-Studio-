/**
 * Creative Studio workflow invalidation checks.
 * Purpose: decide whether a late confirmation may still touch session or project state.
 * Inputs: the generation id at send time and the current workflow snapshot.
 * Outputs: true only when nothing material changed and the request was not superseded.
 * Dependencies: none.
 * Side effects: none.
 * Consumers: start-project.tsx.
 * Must not: call fetch or read browser storage.
 * Tests: workflow-guards.test.ts.
 */

export type ConfirmSnapshot = {
  brand: string;
  source: string;
  pick: number;
  exploreGen: number;
};

/** True when this confirmation response may update project id, session, or errors. */
export function confirmStillValid(
  mine: number,
  sent: ConfirmSnapshot,
  currentConfirmGen: number,
  current: ConfirmSnapshot,
): boolean {
  return (
    mine === currentConfirmGen
    && sent.brand === current.brand
    && sent.source === current.source
    && sent.pick === current.pick
    && sent.exploreGen === current.exploreGen
  );
}

/** A new explore run supersedes any in-flight evaluation. */
export function evalResetOnExploreStart(): { evalBusy: false; evaluation: null; evalFor: null } {
  return { evalBusy: false, evaluation: null, evalFor: null };
}