type RoundItemStatus = "pending" | "deleted" | "updated" | "verified";

export interface RoundItemLike {
  status: RoundItemStatus;
}

export interface CarryoverRoundItemLike extends RoundItemLike {
  disputeItemId: string;
}

export interface RoundLike {
  letterVersionId?: string | null;
}

export function allItemsResolved(items: RoundItemLike[]): boolean {
  return items.length > 0 && items.every((item) => item.status !== "pending");
}

export function buildCarryoverItems<T extends CarryoverRoundItemLike>(roundItems: T[]): T[] {
  return roundItems.filter((item) => item.status === "verified");
}

export function getExcludedLetterVersionIds(rounds: RoundLike[]): string[] {
  return [...new Set(rounds.map((round) => round.letterVersionId).filter(Boolean) as string[])];
}
