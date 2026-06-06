/**
 * Convex Type Definitions
 *
 * Base document types are derived from the Convex-generated data model.
 * Extended types (with computed fields) are defined here.
 */

import type { Doc, Id } from "../../convex/_generated/dataModel";

// Re-export generated document types
export type ConvexUser = Doc<"users">;
export type ConvexClient = Doc<"clients">;
export type ConvexDisputeItem = Doc<"disputeItems">;
export type ConvexDisputeRound = Doc<"disputeRounds">;
export type ConvexDisputeRoundItem = Doc<"disputeRoundItems">;
export type ConvexLetter = Doc<"letters">;
export interface LetterWithContent extends ConvexLetter {
  content: string;
  latestVersionId: Id<"letterVersions"> | null;
  latestPublishedContent?: string;
  latestVersionNumber?: number | null;
}

export interface PublishedLetterVersionOption {
  _id: Id<"letters">;
  letterVersionId: Id<"letterVersions">;
  title: string;
  versionNumber: number;
  content: string;
  disputeTypes: string[];
  applicableCRAs: string[];
  maxDisputeItems?: number;
  publishedAt?: number;
  successRate: number | null;
  resolvedItemCount: number;
  totalItemCount: number;
}

// Re-export Id type for convenience
export type { Id };

// Derived union types from schema
export type UserRole = ConvexUser["role"];
export type DisputeStatus = ConvexDisputeRoundItem["status"];

export interface DisputeItemWithRoundState extends ConvexDisputeItem {
  currentRound: number;
  status: DisputeStatus;
  roundItemId?: Id<"disputeRoundItems">;
}

export interface DisputeRoundItemWithDispute extends ConvexDisputeRoundItem {
  disputeItem: ConvexDisputeItem;
}

export interface DisputeRoundWithItems extends ConvexDisputeRound {
  items: DisputeRoundItemWithDispute[];
  statusCounts: Record<DisputeStatus, number>;
  hasVerifiedItems: boolean;
  carryoverDisputeItemIds: Id<"disputeItems">[];
  pendingCount: number;
  isClosed: boolean;
}

// Alert level for client PII purge warnings
export type AlertLevel = "none" | "warning" | "danger";

// Client with computed dispute counts (returned by getClientsWithDisputes)
export interface ClientWithDisputes extends ConvexClient {
  daysActive: number;
  totalDisputes: number;
  pendingDisputes: number;
  alertLevel: AlertLevel;
  lastDisputeUpdatedAt: number | null;
  hasActionableRound: boolean;
  oldestOpenRoundStartedAt: number | null;
}

// Per-CRA success rate breakdown
export interface CraSuccessStats {
  deleted?: number;
  updated?: number;
  successes?: number;
  removed?: number;
  resolved: number;
  rate: number | null;
}

// Letter analytics (returned by getLetterAnalytics)
export interface LetterAnalytics {
  id: Id<"letters">;
  title: string;
  totalDownloads: number;
  uniqueUsers: number;
  successRate: number | null;
  perCraStats: Record<string, CraSuccessStats>;
  lastUsed: number | null;
}

// Stats types (returned by query handlers)
export interface ClientStats {
  totalClients: number;
  pendingItems: number;
  approachingPurge: number;
  portfolioSuccessRate: number | null;
}

export interface LetterStats {
  totalLetters: number;
  totalDownloadsThisMonth: number;
  avgSuccessRate: number | null;
}
