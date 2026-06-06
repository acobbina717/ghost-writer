import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // ============================================================================
  // USERS TABLE
  // ============================================================================
  users: defineTable({
    clerkId: v.string(),
    username: v.string(),
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("team"), v.literal("pending")),
    socialPlatform: v.string(), // 'telegram' | 'discord' | 'instagram'
    socialHandle: v.string(),
    createdAt: v.number(), // Unix timestamp
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_email", ["email"])
    .index("by_username", ["username"])
    .index("by_role", ["role"]),

  // ============================================================================
  // CLIENTS TABLE
  // ============================================================================
  clients: defineTable({
    firstName: v.string(),
    lastName: v.string(),
    email: v.string(),
    phone: v.string(),
    address1: v.string(),
    address2: v.optional(v.string()),
    city: v.string(),
    state: v.string(), // 2-letter state code
    zipCode: v.string(), // 5-digit ZIP
    last4SSN: v.string(), // Stored as "1234", displayed as "XXX-XX-1234"
    dateOfBirth: v.optional(v.string()), // Stored as "MM/DD/YYYY"
    userId: v.id("users"),
    createdAt: v.number(), // Unix timestamp
  }).index("by_user", ["userId"]),

  // ============================================================================
  // DISPUTE ITEMS TABLE
  // ============================================================================
  disputeItems: defineTable({
    clientId: v.id("clients"),
    disputeType: v.string(), // e.g., "Medical", "Collection", "Late Payment"
    craTarget: v.string(), // 'experian' | 'equifax' | 'transunion'
    createdAt: v.number(),
    updatedAt: v.number(),
    // Common to all schema groups
    creditorName: v.optional(v.string()),
    // Inquiry fields
    inquiryDate: v.optional(v.string()),
    // Account-Based fields
    accountNumber: v.optional(v.string()),
    dateOpened: v.optional(v.string()),
    balance: v.optional(v.string()),
    // Late Payment fields
    monthsLate: v.optional(v.string()), // "30" | "60" | "90" | "120"
    monthLate: v.optional(v.string()),  // "03/2022"
  })
    .index("by_client", ["clientId"])
    .index("by_client_cra", ["clientId", "craTarget"])
    .index("by_client_type", ["clientId", "disputeType"]),

  // ============================================================================
  // DISPUTE ROUNDS TABLE
  // ============================================================================
  disputeRounds: defineTable({
    clientId: v.id("clients"),
    craTarget: v.string(),
    schemaGroup: v.string(),
    roundNumber: v.number(),
    letterVersionId: v.id("letterVersions"),
    startedAt: v.number(),
    closedAt: v.optional(v.number()),
    generatedByUserId: v.id("users"),
    downloadedAt: v.optional(v.number()),
  })
    .index("by_client", ["clientId"])
    .index("by_client_track", ["clientId", "craTarget", "schemaGroup"])
    .index("by_letter_version", ["letterVersionId"])
    .index("by_generated_by", ["generatedByUserId"])
    .index("by_started_at", ["startedAt"]),

  // ============================================================================
  // DISPUTE ROUND ITEMS TABLE
  // ============================================================================
  disputeRoundItems: defineTable({
    disputeRoundId: v.id("disputeRounds"),
    disputeItemId: v.id("disputeItems"),
    status: v.union(v.literal("pending"), v.literal("deleted"), v.literal("updated"), v.literal("verified")),
  })
    .index("by_round", ["disputeRoundId"])
    .index("by_dispute_item", ["disputeItemId"])
    .index("by_status", ["status"])
    .index("by_round_status", ["disputeRoundId", "status"]),

  // ============================================================================
  // LETTERS TABLE
  // ============================================================================
  letters: defineTable({
    title: v.string(),
    draftContent: v.optional(v.string()), // HTML with optional <!--dispute_block_start/end--> markers
    disputeTypes: v.array(v.string()), // Must all belong to the same schema group
    applicableCRAs: v.array(v.string()), // ['experian', 'equifax', 'transunion']
    maxDisputeItems: v.optional(v.number()), // Max items per CRA per letter
    archivedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_archived_at", ["archivedAt"]),

  // ============================================================================
  // LETTER VERSIONS TABLE
  // ============================================================================
  letterVersions: defineTable({
    letterId: v.id("letters"),
    versionNumber: v.number(),
    content: v.string(),
    status: v.union(v.literal("draft"), v.literal("published")),
    publishedAt: v.optional(v.number()),
    publishedByUserId: v.optional(v.id("users")),
  })
    .index("by_letter", ["letterId"])
    .index("by_letter_version", ["letterId", "versionNumber"])
    .index("by_status", ["status"])
    .index("by_letter_status", ["letterId", "status"])
    .index("by_published_by", ["publishedByUserId"]),

  // ============================================================================
  // AUDIT LOGS TABLE
  // ============================================================================
  // Retained for 1-2 years even after client PII is purged
  auditLogs: defineTable({
    action: v.string(), // 'client_created', 'client_purged', 'letter_generated', etc.
    userId: v.optional(v.id("users")), // Optional because user may be deleted
    userEmail: v.optional(v.string()), // Denormalized for when user is deleted
    entityType: v.string(), // 'client', 'dispute_item', 'letter', 'user'
    entityId: v.optional(v.string()), // String because it could reference any table
    metadata: v.optional(v.record(v.string(), v.union(v.string(), v.number(), v.boolean()))),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_created_at", ["createdAt"])
    .index("by_entity", ["entityType", "entityId"]),
});
