import type { Doc } from "../_generated/dataModel";

type Status = Doc<"disputeRoundItems">["status"];

export interface SuccessRateInput {
  status: Status;
}

export interface SuccessRateStats {
  deleted: number;
  updated: number;
  verified: number;
  pending: number;
  resolved: number;
  successes: number;
  total: number;
  rate: number | null;
}

/**
 * Computes item-level letter success rate.
 *
 * Formula: (deleted + updated) / (deleted + updated + verified).
 * Pending items are excluded from the denominator because they have no outcome.
 * No items, all-pending items, and any zero non-pending denominator return null
 * so callers can label the result as "No data yet" instead of showing 0%.
 */
export function computeSuccessRate(items: SuccessRateInput[]): SuccessRateStats {
  let deleted = 0;
  let updated = 0;
  let verified = 0;
  let pending = 0;

  for (const item of items) {
    if (item.status === "deleted") deleted++;
    if (item.status === "updated") updated++;
    if (item.status === "verified") verified++;
    if (item.status === "pending") pending++;
  }

  const successes = deleted + updated;
  const resolved = successes + verified;

  return {
    deleted,
    updated,
    verified,
    pending,
    resolved,
    successes,
    total: items.length,
    rate: resolved > 0 ? Math.round((successes / resolved) * 100) : null,
  };
}
