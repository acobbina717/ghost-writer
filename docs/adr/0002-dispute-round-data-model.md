# Dispute round data model

Disputes are modeled as three tables instead of one: `disputeItems` (the
persistent tradeline — creditor/account, CRA target, dispute type),
`disputeRounds` (one row per client+CRA+schemaGroup+round — holds `letterVersionId`,
`roundNumber`, `startedAt`, `closedAt`, `generatedByUserId`, `downloadedAt`),
and `disputeRoundItems` (one row per item-in-a-round — holds the per-round
`status`). Rounds are scoped per `(client, CRA, schema_group)`, so a client
can be on Round 2 for Experian inquiries and Round 1 for Experian collections
simultaneously — these are fully independent tracks.

This was chosen over keeping a single mutable `disputeItems` row with a
`currentRound` counter, because the round — not the item — is the unit the
domain logic pivots on: a new round is gated until every item in the current
round leaves `pending`, recording CRA responses closes a round as a batch,
and carry-over copies only `verified` items into the next round. The round
needs a first-class identity to anchor those operations and to attribute
letter-performance analytics to the exact letter version used. The status set
was also reworked to `pending | deleted | updated | verified` — `no_change`
dropped (folded into `verified`), `removed` renamed `deleted`, and `updated`
added for disputes the CRA corrects rather than removes (typical for late
payments and personal information). `deleted` and `updated` are both
successes; `verified` is the only failure. Status is not constrained by
dispute type — the specialist picks the actual outcome when recording.

## Consequences

- Queries join three tables; this is accepted for correctness and analytics.
- `generationLogs` is removed — `disputeRounds` is now the canonical record
  of a letter being generated. The `auditLogs` table still records the
  `letter_generated` event for the audit trail.
- Letter-performance success rate `(deleted + updated) / (deleted + updated +
  verified)` is computed org-wide by joining `disputeRoundItems.status` to
  `disputeRounds.letterVersionId`.
