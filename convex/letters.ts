import { v } from "convex/values";
import { MutationCtx, QueryCtx, mutation, query } from "./_generated/server";
import { requireAuth, createAuditLog } from "./lib/auth";
import { DISPUTE_TYPES, VALID_CRA_TARGETS, areTypesCompatible, getSchemaGroupForType } from "./constants";
import { Doc, Id } from "./_generated/dataModel";
import { computeSuccessRate } from "./lib/successRate";

async function getLatestPublishedVersion(ctx: QueryCtx | MutationCtx, letterId: Id<"letters">) {
  const versions = await ctx.db
    .query("letterVersions")
    .withIndex("by_letter_status", (q) => q.eq("letterId", letterId).eq("status", "published"))
    .collect();

  return versions.sort((a, b) => b.versionNumber - a.versionNumber)[0] ?? null;
}

async function getLetterWithContent(ctx: QueryCtx | MutationCtx, letter: Doc<"letters">) {
  const version = await getLatestPublishedVersion(ctx, letter._id);
  return {
    ...letter,
    content: letter.draftContent ?? "",
    latestVersionId: version?._id ?? null,
    latestPublishedContent: version?.content ?? "",
    latestVersionNumber: version?.versionNumber ?? null,
  };
}

async function getVersionUsageCount(ctx: QueryCtx | MutationCtx, letterVersionId: Id<"letterVersions">) {
  const rounds = await ctx.db
    .query("disputeRounds")
    .withIndex("by_letter_version", (q) => q.eq("letterVersionId", letterVersionId))
    .collect();
  return rounds.length;
}

async function getRoundItemsForLetter(ctx: QueryCtx | MutationCtx, letterId: Id<"letters">) {
  const versions = await ctx.db
    .query("letterVersions")
    .withIndex("by_letter", (q) => q.eq("letterId", letterId))
    .collect();

  const roundItems: Array<Doc<"disputeRoundItems"> & { round: Doc<"disputeRounds"> }> = [];
  for (const version of versions) {
    const rounds = await ctx.db
      .query("disputeRounds")
      .withIndex("by_letter_version", (q) => q.eq("letterVersionId", version._id))
      .collect();

    for (const round of rounds) {
      const items = await ctx.db
        .query("disputeRoundItems")
        .withIndex("by_round", (q) => q.eq("disputeRoundId", round._id))
        .collect();
      for (const item of items) {
        roundItems.push({ ...item, round });
      }
    }
  }

  return roundItems;
}

async function getRoundItemsForVersion(ctx: QueryCtx | MutationCtx, letterVersionId: Id<"letterVersions">) {
  const rounds = await ctx.db
    .query("disputeRounds")
    .withIndex("by_letter_version", (q) => q.eq("letterVersionId", letterVersionId))
    .collect();

  const roundItems: Array<Doc<"disputeRoundItems"> & { round: Doc<"disputeRounds"> }> = [];
  for (const round of rounds) {
    const items = await ctx.db
      .query("disputeRoundItems")
      .withIndex("by_round", (q) => q.eq("disputeRoundId", round._id))
      .collect();
    for (const item of items) {
      roundItems.push({ ...item, round });
    }
  }

  return roundItems;
}

async function getRoundItemsForVersionWithDisputes(ctx: QueryCtx | MutationCtx, letterVersionId: Id<"letterVersions">) {
  const roundItems = await getRoundItemsForVersion(ctx, letterVersionId);
  const enriched = [];

  for (const item of roundItems) {
    const disputeItem = await ctx.db.get(item.disputeItemId);
    if (!disputeItem) continue;
    enriched.push({ ...item, disputeItem });
  }

  return enriched;
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get all letters
 */
export const getLetters = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "team");

    const allLetters = await ctx.db
      .query("letters")
      .order("desc")
      .collect();

    const visibleLetters = [];
    for (const letter of allLetters) {
      if (letter.archivedAt) continue;
      const version = await getLatestPublishedVersion(ctx, letter._id);
      if (!version) continue;
      visibleLetters.push({
        ...letter,
        content: version.content,
        latestVersionId: version._id,
        latestVersionNumber: version.versionNumber,
      });
    }

    return visibleLetters;
  },
});

/**
 * Get all letter templates for admin management, including archived rows.
 */
export const getAdminLetters = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "admin");

    const allLetters = await ctx.db
      .query("letters")
      .order("desc")
      .collect();

    return await Promise.all(
      allLetters.map((letter) => getLetterWithContent(ctx, letter))
    );
  },
});

/**
 * Get a single letter by ID
 */
export const getLetter = query({
  args: { id: v.id("letters") },
  handler: async (ctx, args) => {
    await requireAuth(ctx, "admin");

    const letter = await ctx.db.get(args.id);
    if (!letter) throw new Error("Letter not found");

    return await getLetterWithContent(ctx, letter);
  },
});

/**
 * Specialist-facing picker options. Returns published immutable version rows
 * only; drafts and archived templates are intentionally excluded.
 */
export const getPublishedLetterVersions = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "team");

    const versions = await ctx.db
      .query("letterVersions")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .collect();

    const options = [];
    for (const version of versions) {
      const letter = await ctx.db.get(version.letterId);
      if (!letter || letter.archivedAt) continue;
      const stats = computeSuccessRate(await getRoundItemsForVersion(ctx, version._id));
      options.push({
        _id: letter._id,
        letterVersionId: version._id,
        title: letter.title,
        versionNumber: version.versionNumber,
        content: version.content,
        disputeTypes: letter.disputeTypes,
        applicableCRAs: letter.applicableCRAs,
        maxDisputeItems: letter.maxDisputeItems,
        publishedAt: version.publishedAt,
        successRate: stats.rate,
        resolvedItemCount: stats.resolved,
        totalItemCount: stats.total,
      });
    }

    return options.sort((a, b) => a.title.localeCompare(b.title) || a.versionNumber - b.versionNumber);
  },
});

export const getLetterVersions = query({
  args: { letterId: v.id("letters") },
  handler: async (ctx, args) => {
    await requireAuth(ctx, "admin");

    const versions = await ctx.db
      .query("letterVersions")
      .withIndex("by_letter", (q) => q.eq("letterId", args.letterId))
      .collect();

    const enriched = await Promise.all(
      versions.map(async (version) => ({
        ...version,
        usageCount: await getVersionUsageCount(ctx, version._id),
      })),
    );

    return enriched.sort((a, b) => a.versionNumber - b.versionNumber);
  },
});

/**
 * Get per-template success rate and usage count (team-accessible).
 * Lighter than getLetterAnalytics — returns only what the template
 * selection cards need to display intelligence data.
 *
 * TODO(perf): N+1+M query pattern across versions, rounds, and round items.
 * Acceptable at < 50 letters and < 1000 logs. Consider pre-aggregated stats table
 * if template count or log volume grows significantly.
 */
export const getTemplateStats = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "team");

    const allLetters = await ctx.db.query("letters").collect();

    const stats: Record<string, { successRate: number | null; usageCount: number }> = {};

    for (const letter of allLetters) {
      const roundItems = await getRoundItemsForLetter(ctx, letter._id);
      const successStats = computeSuccessRate(roundItems);
      const usageCount = new Set(roundItems.map((item) => item.disputeRoundId)).size;

      stats[letter._id] = {
        successRate: successStats.rate,
        usageCount,
      };
    }

    return stats;
  },
});

/**
 * Get letter analytics with usage statistics (admin only)
 */
export const getLetterAnalytics = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "admin");

    const allLetters = await ctx.db.query("letters").collect();

    const analytics = await Promise.all(
      allLetters.map(async (letter) => {
        const roundItems = await getRoundItemsForLetter(ctx, letter._id);
        const roundsById = new Map(roundItems.map((item) => [item.round._id, item.round]));
        const rounds = [...roundsById.values()];
        const uniqueUserIds = new Set(rounds.map((round) => round.generatedByUserId));
        const successStats = computeSuccessRate(roundItems);
        const perCraItems: Record<string, typeof roundItems> = {};

        for (const item of roundItems) {
          const cra = item.round.craTarget;
          if (!perCraItems[cra]) perCraItems[cra] = [];
          perCraItems[cra].push(item);
        }

        const perCraStats = Object.fromEntries(
          Object.entries(perCraItems).map(([cra, items]) => {
            const stats = computeSuccessRate(items);
            return [cra, {
              deleted: stats.deleted,
              updated: stats.updated,
              verified: stats.verified,
              resolved: stats.resolved,
              successes: stats.successes,
              rate: stats.rate,
            }];
          }),
        );

        const lastUsed = rounds.length > 0
          ? Math.max(...rounds.map((round) => round.startedAt))
          : null;

        return {
          id: letter._id,
          title: letter.title,
          totalDownloads: rounds.length,
          uniqueUsers: uniqueUserIds.size,
          successRate: successStats.rate,
          perCraStats,
          lastUsed,
        };
      })
    );

    return analytics;
  },
});

/**
 * Get summary stats for admin dashboard
 */
export const getLetterStats = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "admin");

    const allLetters = await ctx.db.query("letters").collect();
    const totalLetters = allLetters.length;

    // Get downloads this month using the by_started_at index
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    const startOfMonthTimestamp = startOfMonth.getTime();

    const monthlyRounds = await ctx.db
      .query("disputeRounds")
      .withIndex("by_started_at", (q) => q.gte("startedAt", startOfMonthTimestamp))
      .collect();
    const totalDownloadsThisMonth = monthlyRounds.length;

    // Calculate average success rate per letter using indexed queries
    let totalSuccess = 0;
    let lettersWithRate = 0;

    for (const letter of allLetters) {
      const roundItems = await getRoundItemsForLetter(ctx, letter._id);
      const successStats = computeSuccessRate(roundItems);
      if (successStats.rate !== null) {
        totalSuccess += successStats.rate;
        lettersWithRate++;
      }
    }

    const avgSuccessRate = lettersWithRate > 0
      ? Math.round(totalSuccess / lettersWithRate)
      : null;

    return {
      totalLetters,
      totalDownloadsThisMonth,
      avgSuccessRate,
    };
  },
});

export const getAdminLetterStatCards = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "admin");

    const letters = await ctx.db.query("letters").order("desc").collect();
    const cards = [];

    for (const letter of letters) {
      if (letter.archivedAt) continue;

      const versions = await ctx.db
        .query("letterVersions")
        .withIndex("by_letter_status", (q) => q.eq("letterId", letter._id).eq("status", "published"))
        .collect();
      const roundItems = await getRoundItemsForLetter(ctx, letter._id);
      const stats = computeSuccessRate(roundItems);

      cards.push({
        id: letter._id,
        title: letter.title,
        versionCount: versions.length,
        successRate: stats.rate,
        resolvedItemCount: stats.resolved,
        totalItemCount: stats.total,
        updatedAt: letter.updatedAt,
      });
    }

    return cards.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const getPublishedLetterComparisonOptions = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "admin");

    const versions = await ctx.db
      .query("letterVersions")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .collect();
    const options = [];

    for (const version of versions) {
      const letter = await ctx.db.get(version.letterId);
      if (!letter || letter.archivedAt) continue;
      const stats = computeSuccessRate(await getRoundItemsForVersion(ctx, version._id));
      options.push({
        letterId: letter._id,
        letterVersionId: version._id,
        title: letter.title,
        versionNumber: version.versionNumber,
        label: `${letter.title} v${version.versionNumber}`,
        successRate: stats.rate,
        resolvedItemCount: stats.resolved,
        totalItemCount: stats.total,
      });
    }

    return options.sort((a, b) => a.title.localeCompare(b.title) || a.versionNumber - b.versionNumber);
  },
});

export const getLetterAnalyticsDetail = query({
  args: { letterId: v.id("letters") },
  handler: async (ctx, args) => {
    await requireAuth(ctx, "admin");

    const letter = await ctx.db.get(args.letterId);
    if (!letter || letter.archivedAt) {
      throw new Error("Letter not found");
    }

    const versions = await ctx.db
      .query("letterVersions")
      .withIndex("by_letter", (q) => q.eq("letterId", args.letterId))
      .collect();
    const publishedVersions = versions
      .filter((version) => version.status === "published")
      .sort((a, b) => a.versionNumber - b.versionNumber);

    const versionAnalytics = [];
    const allVersionRoundItems = [];
    for (const version of publishedVersions) {
      const roundItems = await getRoundItemsForVersionWithDisputes(ctx, version._id);
      allVersionRoundItems.push(...roundItems);
      const roundsById = new Map(roundItems.map((item) => [item.round._id, item.round]));
      const stats = computeSuccessRate(roundItems);

      const craItems: Record<string, typeof roundItems> = {};
      const monthItems: Record<string, typeof roundItems> = {};

      for (const item of roundItems) {
        const cra = item.round.craTarget;
        if (!craItems[cra]) craItems[cra] = [];
        craItems[cra].push(item);

        const month = new Date(item.round.startedAt).toISOString().slice(0, 7);
        if (!monthItems[month]) monthItems[month] = [];
        monthItems[month].push(item);
      }

      versionAnalytics.push({
        letterVersionId: version._id,
        versionNumber: version.versionNumber,
        publishedAt: version.publishedAt,
        roundCount: roundsById.size,
        totalItemCount: stats.total,
        resolvedItemCount: stats.resolved,
        successRate: stats.rate,
        statusCounts: {
          deleted: stats.deleted,
          updated: stats.updated,
          verified: stats.verified,
          pending: stats.pending,
        },
        overTime: Object.entries(monthItems)
          .map(([month, items]) => {
            const monthStats = computeSuccessRate(items);
            return {
              month,
              successRate: monthStats.rate,
              resolvedItemCount: monthStats.resolved,
              totalItemCount: monthStats.total,
            };
          })
          .sort((a, b) => a.month.localeCompare(b.month)),
        craBreakdown: Object.entries(craItems)
          .map(([cra, items]) => {
            const craStats = computeSuccessRate(items);
            return {
              cra,
              successRate: craStats.rate,
              resolvedItemCount: craStats.resolved,
              totalItemCount: craStats.total,
              deleted: craStats.deleted,
              updated: craStats.updated,
              verified: craStats.verified,
              pending: craStats.pending,
            };
          })
          .sort((a, b) => a.cra.localeCompare(b.cra)),
      });
    }

    const overallStats = computeSuccessRate(allVersionRoundItems);

    return {
      letter: {
        id: letter._id,
        title: letter.title,
        disputeTypes: letter.disputeTypes,
        applicableCRAs: letter.applicableCRAs,
      },
      overall: {
        successRate: overallStats.rate,
        resolvedItemCount: overallStats.resolved,
        totalItemCount: overallStats.total,
      },
      versions: versionAnalytics,
    };
  },
});

/**
 * Get dispute type performance — removal rates grouped by dispute type (admin only).
 *
 * TODO(perf): Collects ALL dispute items. Acceptable at < 10k items.
 * Consider adding a by_disputeType index or pre-aggregated stats if volume grows.
 */
export const getDisputeTypePerformance = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "admin");

    const byType: Record<string, { total: number; removed: number; resolved: number }> = {};
    const allRoundItems = await ctx.db.query("disputeRoundItems").collect();

    for (const roundItem of allRoundItems) {
      const dispute = await ctx.db.get(roundItem.disputeItemId);
      if (!dispute) continue;
      if (!byType[dispute.disputeType]) {
        byType[dispute.disputeType] = { total: 0, removed: 0, resolved: 0 };
      }
      byType[dispute.disputeType].total++;
      if (roundItem.status !== "pending") {
        byType[dispute.disputeType].resolved++;
        if (roundItem.status === "deleted" || roundItem.status === "updated") {
          byType[dispute.disputeType].removed++;
        }
      }
    }

    return Object.entries(byType)
      .map(([type, stats]) => ({
        disputeType: type,
        total: stats.total,
        removed: stats.removed,
        resolved: stats.resolved,
        rate: stats.resolved > 0
          ? Math.round((stats.removed / stats.resolved) * 100)
          : null,
      }))
      .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
  },
});

/**
 * Get round-level success correlation — removal rates by round number (admin only).
 *
 * TODO(perf): Collects ALL dispute items. Same scaling note as getDisputeTypePerformance.
 */
export const getRoundPerformance = query({
  handler: async (ctx) => {
    await requireAuth(ctx, "admin");

    const byRound: Record<number, { total: number; removed: number; resolved: number }> = {};
    const allRoundItems = await ctx.db.query("disputeRoundItems").collect();

    for (const roundItem of allRoundItems) {
      const disputeRound = await ctx.db.get(roundItem.disputeRoundId);
      if (!disputeRound) continue;
      const round = disputeRound.roundNumber;
      if (!byRound[round]) {
        byRound[round] = { total: 0, removed: 0, resolved: 0 };
      }
      byRound[round].total++;
      if (roundItem.status !== "pending") {
        byRound[round].resolved++;
        if (roundItem.status === "deleted" || roundItem.status === "updated") {
          byRound[round].removed++;
        }
      }
    }

    return Object.entries(byRound)
      .map(([round, stats]) => ({
        round: Number(round),
        total: stats.total,
        removed: stats.removed,
        resolved: stats.resolved,
        rate: stats.resolved > 0
          ? Math.round((stats.removed / stats.resolved) * 100)
          : null,
      }))
      .sort((a, b) => a.round - b.round);
  },
});

/**
 * Get team velocity — letters generated per agent per day (admin only).
 *
 * Returns daily breakdowns and per-user totals for charting.
 * Uses the by_started_at index on disputeRounds for efficient date-range filtering.
 */
export const getTeamVelocity = query({
  args: {
    days: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAuth(ctx, "admin");

    const days = args.days ?? 30;
    const now = Date.now();
    const cutoff = now - days * 24 * 60 * 60 * 1000;

    // Fetch generated rounds within the time window using the by_started_at index
    const rounds = await ctx.db
      .query("disputeRounds")
      .withIndex("by_started_at", (q) => q.gte("startedAt", cutoff))
      .collect();

    // Collect unique user IDs and batch-fetch user records
    const uniqueUserIds = [...new Set(rounds.map((round) => round.generatedByUserId))];
    const users = await Promise.all(
      uniqueUserIds.map((id) => ctx.db.get(id))
    );
    const userMap = new Map(
      users
        .filter(Boolean)
        .map((u) => [u!._id, u!.username])
    );

    // Group by userId + calendar day (YYYY-MM-DD)
    const dailyMap = new Map<string, { userId: string; username: string; count: number }>();
    const totalsMap = new Map<string, { userId: string; username: string; totalGenerated: number }>();

    for (const round of rounds) {
      const date = new Date(round.startedAt).toISOString().slice(0, 10);
      const userId = round.generatedByUserId as string;
      const username = userMap.get(round.generatedByUserId) ?? "Unknown";

      // Daily aggregation
      const dailyKey = `${userId}|${date}`;
      const existing = dailyMap.get(dailyKey);
      if (existing) {
        existing.count++;
      } else {
        dailyMap.set(dailyKey, { userId, username, count: 1 });
      }

      // Totals aggregation
      const total = totalsMap.get(userId);
      if (total) {
        total.totalGenerated++;
      } else {
        totalsMap.set(userId, { userId, username, totalGenerated: 1 });
      }
    }

    // Build daily array sorted by date ascending, then by username
    const daily = [...dailyMap.entries()]
      .map(([key, val]) => ({
        date: key.split("|")[1],
        ...val,
      }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.username.localeCompare(b.username));

    // Build totals array sorted by totalGenerated descending
    const totals = [...totalsMap.values()]
      .sort((a, b) => b.totalGenerated - a.totalGenerated);

    return { daily, totals };
  },
});

// =============================================================================
// MUTATIONS
// =============================================================================

/**
 * Create a new letter template (admin only)
 */
export const createLetter = mutation({
  args: {
    title: v.string(),
    content: v.string(),
    disputeTypes: v.array(v.string()),
    applicableCRAs: v.array(v.string()),
    maxDisputeItems: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const currentUser = await requireAuth(ctx, "admin");

    if (args.disputeTypes.length === 0) {
      throw new Error("At least one dispute type is required");
    }
    for (const dt of args.disputeTypes) {
      if (!(DISPUTE_TYPES as readonly string[]).includes(dt)) {
        throw new Error(`Invalid dispute type: ${dt}`);
      }
    }
    if (!areTypesCompatible(args.disputeTypes)) {
      throw new Error("All dispute types must belong to the same schema group");
    }
    for (const cra of args.applicableCRAs) {
      if (!(VALID_CRA_TARGETS as readonly string[]).includes(cra)) {
        throw new Error(`Invalid CRA target: ${cra}`);
      }
    }
    if (args.maxDisputeItems !== undefined && args.maxDisputeItems < 1) {
      throw new Error("maxDisputeItems must be at least 1");
    }

    const now = Date.now();
    const letterId = await ctx.db.insert("letters", {
      title: args.title,
      draftContent: args.content,
      disputeTypes: args.disputeTypes,
      applicableCRAs: args.applicableCRAs,
      maxDisputeItems: args.maxDisputeItems,
      createdAt: now,
      updatedAt: now,
    });

    await createAuditLog(ctx, {
      action: "letter_created",
      user: currentUser,
      entityType: "letter",
      entityId: letterId,
      metadata: {
        title: args.title,
        applicableCRAs: args.applicableCRAs.join(", "),
      },
    });

    return await ctx.db.get(letterId);
  },
});

/**
 * Update an existing letter template (admin only)
 */
export const updateLetter = mutation({
  args: {
    id: v.id("letters"),
    title: v.string(),
    content: v.string(),
    disputeTypes: v.array(v.string()),
    applicableCRAs: v.array(v.string()),
    maxDisputeItems: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const currentUser = await requireAuth(ctx, "admin");

    if (args.disputeTypes.length === 0) {
      throw new Error("At least one dispute type is required");
    }
    for (const dt of args.disputeTypes) {
      if (!(DISPUTE_TYPES as readonly string[]).includes(dt)) {
        throw new Error(`Invalid dispute type: ${dt}`);
      }
    }
    if (!areTypesCompatible(args.disputeTypes)) {
      throw new Error("All dispute types must belong to the same schema group");
    }
    for (const cra of args.applicableCRAs) {
      if (!(VALID_CRA_TARGETS as readonly string[]).includes(cra)) {
        throw new Error(`Invalid CRA target: ${cra}`);
      }
    }
    if (args.maxDisputeItems !== undefined && args.maxDisputeItems < 1) {
      throw new Error("maxDisputeItems must be at least 1");
    }

    const { id, content, ...updates } = args;

    const existingLetter = await ctx.db.get(id);
    if (!existingLetter) throw new Error("Letter not found");

    const now = Date.now();
    await ctx.db.patch(id, {
      ...updates,
      draftContent: content,
      updatedAt: now,
    });

    await createAuditLog(ctx, {
      action: "letter_updated",
      user: currentUser,
      entityType: "letter",
      entityId: id,
      metadata: {
        title: args.title,
        previousTitle: existingLetter.title,
      },
    });

    return await ctx.db.get(id);
  },
});

export const publishLetterDraft = mutation({
  args: { id: v.id("letters") },
  handler: async (ctx, args) => {
    const currentUser = await requireAuth(ctx, "admin");
    const letter = await ctx.db.get(args.id);
    if (!letter) throw new Error("Letter not found");

    const content = letter.draftContent?.trim();
    if (!content || content === "<p></p>") {
      throw new Error("Save draft content before publishing");
    }

    const versions = await ctx.db
      .query("letterVersions")
      .withIndex("by_letter", (q) => q.eq("letterId", args.id))
      .collect();
    const nextVersionNumber =
      versions.length > 0 ? Math.max(...versions.map((version) => version.versionNumber)) + 1 : 1;
    const now = Date.now();
    const versionId = await ctx.db.insert("letterVersions", {
      letterId: args.id,
      versionNumber: nextVersionNumber,
      content: letter.draftContent ?? "",
      status: "published",
      publishedAt: now,
      publishedByUserId: currentUser._id,
    });

    await ctx.db.patch(args.id, {
      draftContent: undefined,
      updatedAt: now,
    });

    await createAuditLog(ctx, {
      action: "letter_updated",
      user: currentUser,
      entityType: "letterVersion",
      entityId: versionId,
      metadata: {
        letterId: args.id,
        title: letter.title,
        versionNumber: nextVersionNumber,
      },
    });

    return await ctx.db.get(versionId);
  },
});

export const unpublishLetterVersion = mutation({
  args: { versionId: v.id("letterVersions") },
  handler: async (ctx, args) => {
    const currentUser = await requireAuth(ctx, "admin");
    const version = await ctx.db.get(args.versionId);
    if (!version) throw new Error("Letter version not found");
    if (version.status !== "published") return version;

    const usageCount = await getVersionUsageCount(ctx, args.versionId);
    if (usageCount > 0) {
      throw new Error(`This version has been used in ${usageCount} rounds and cannot be edited. Create a new version instead.`);
    }

    await ctx.db.patch(args.versionId, {
      status: "draft",
      publishedAt: undefined,
      publishedByUserId: undefined,
    });
    await ctx.db.patch(version.letterId, {
      draftContent: version.content,
      updatedAt: Date.now(),
    });

    await createAuditLog(ctx, {
      action: "letter_updated",
      user: currentUser,
      entityType: "letterVersion",
      entityId: args.versionId,
      metadata: {
        letterId: version.letterId,
        versionNumber: version.versionNumber,
      },
    });

    return await ctx.db.get(args.versionId);
  },
});

/**
 * Delete a letter template (admin only)
 */
export const deleteLetter = mutation({
  args: { id: v.id("letters") },
  handler: async (ctx, args) => {
    const currentUser = await requireAuth(ctx, "admin");

    const letterToDelete = await ctx.db.get(args.id);
    if (!letterToDelete) throw new Error("Letter not found");

    await createAuditLog(ctx, {
      action: "letter_deleted",
      user: currentUser,
      entityType: "letter",
      entityId: args.id,
      metadata: {
        title: letterToDelete.title,
        applicableCRAs: letterToDelete.applicableCRAs.join(", "),
      },
    });

    await ctx.db.patch(args.id, {
      archivedAt: Date.now(),
      updatedAt: Date.now(),
    });

    return { success: true };
  },
});

// =============================================================================
// GENERATION LOG MUTATIONS
// =============================================================================

/**
 * Log a letter generation. Creates without downloadedAt (draft).
 * Call markGenerationDownloaded after the PDF is actually downloaded.
 */
export const logGeneration = mutation({
  args: {
    clientId: v.id("clients"),
    letterId: v.id("letters"),
    letterVersionId: v.optional(v.id("letterVersions")),
    disputeItemIds: v.array(v.id("disputeItems")),
  },
  handler: async (ctx, args) => {
    const currentUser = await requireAuth(ctx, "team");

    const letter = await ctx.db.get(args.letterId);
    if (!letter || letter.archivedAt) {
      throw new Error("Letter is not available");
    }

    const letterVersion = args.letterVersionId
      ? await ctx.db.get(args.letterVersionId)
      : await getLatestPublishedVersion(ctx, args.letterId);
    if (!letterVersion) {
      throw new Error("Letter has no published version");
    }
    if (letterVersion.letterId !== args.letterId || letterVersion.status !== "published") {
      throw new Error("Letter version is not available");
    }

    const disputeItems = await Promise.all(
      args.disputeItemIds.map((id) => ctx.db.get(id))
    );
    const validDisputeItems = disputeItems.filter((item): item is Doc<"disputeItems"> => item !== null);
    if (validDisputeItems.length === 0) {
      throw new Error("At least one dispute item is required");
    }

    const craTarget = validDisputeItems[0].craTarget;
    const schema = getSchemaGroupForType(validDisputeItems[0].disputeType);
    const schemaGroup = schema?.group ?? validDisputeItems[0].disputeType;
    if (validDisputeItems.some((item) => item.clientId !== args.clientId)) {
      throw new Error("All dispute items must belong to the selected client");
    }
    if (validDisputeItems.some((item) => item.craTarget !== craTarget)) {
      throw new Error("All dispute items in a round must target the same CRA");
    }
    if (validDisputeItems.some((item) => (getSchemaGroupForType(item.disputeType)?.group ?? item.disputeType) !== schemaGroup)) {
      throw new Error("All dispute items in a round must share the same schema group");
    }

    const existingRounds = await ctx.db
      .query("disputeRounds")
      .withIndex("by_client_track", (q) =>
        q.eq("clientId", args.clientId).eq("craTarget", craTarget).eq("schemaGroup", schemaGroup)
      )
      .collect();
    const latestRound = existingRounds
      .sort((a, b) => b.roundNumber - a.roundNumber || b.startedAt - a.startedAt)[0];
    if (latestRound && !latestRound.closedAt) {
      throw new Error("Resolve the current round before generating the next round for this track");
    }
    const roundNumber =
      existingRounds.length > 0 ? Math.max(...existingRounds.map((round) => round.roundNumber)) + 1 : 1;
    const now = Date.now();

    const roundId = await ctx.db.insert("disputeRounds", {
      clientId: args.clientId,
      craTarget,
      schemaGroup,
      roundNumber,
      letterVersionId: letterVersion._id,
      startedAt: now,
      generatedByUserId: currentUser._id,
    });

    for (const disputeItem of validDisputeItems) {
      await ctx.db.insert("disputeRoundItems", {
        disputeRoundId: roundId,
        disputeItemId: disputeItem._id,
        status: "pending",
      });
    }

    await createAuditLog(ctx, {
      action: "letter_generated",
      user: currentUser,
      entityType: "disputeRound",
      entityId: roundId,
      metadata: {
        clientId: args.clientId,
        letterId: args.letterId,
        letterVersionId: letterVersion._id,
        disputeItemCount: args.disputeItemIds.length,
        roundNumber,
      },
    });

    return await ctx.db.get(roundId);
  },
});

/**
 * Mark a generation log as downloaded after successful PDF download.
 * Idempotent — only stamps downloadedAt if not already set.
 */
export const markGenerationDownloaded = mutation({
  args: { logId: v.id("disputeRounds") },
  handler: async (ctx, args) => {
    await requireAuth(ctx, "team");
    const round = await ctx.db.get(args.logId);
    if (!round) throw new Error("Dispute round not found");
    if (round.downloadedAt) return round; // Already stamped — idempotent
    await ctx.db.patch(args.logId, { downloadedAt: Date.now() });
    return await ctx.db.get(args.logId);
  },
});

/**
 * Get draft generations (downloadedAt is undefined) for the current user's clients.
 * Returns client IDs that have undownloaded generation logs.
 */
export const getDraftClientIds = query({
  handler: async (ctx) => {
    const currentUser = await requireAuth(ctx, "team");

    let rounds;
    if (currentUser.role === "admin") {
      rounds = await ctx.db.query("disputeRounds").collect();
    } else {
      rounds = await ctx.db
        .query("disputeRounds")
        .withIndex("by_generated_by", (q) => q.eq("generatedByUserId", currentUser._id))
        .collect();
    }

    const draftClientIds = new Set<string>();
    for (const round of rounds) {
      if (!round.downloadedAt) {
        draftClientIds.add(round.clientId);
      }
    }

    return [...draftClientIds];
  },
});
