# Ghost-Writer — Domain Context

Internal credit dispute letter generation platform. Admins author letter
templates; specialists generate per-client letters from them. A core purpose
is **analytics**: tracking which letter templates produce the best deletion
rates so specialists use the strongest letters and admins know which
templates to improve.

## Glossary

### Letter template
HTML authored by an admin in the Tiptap editor, stored in Convex. Contains
smart tags (`{{...}}`) that are hydrated with client/dispute data at
generation time. A template is the stable identity; its editable content
lives in versions.

**A template's identity is the job it does, not its prose.** A ground-up
rewrite of the body is still the same template, published as its next version —
that is how the admin measures whether the rewrite improved results. Two
letters doing the same job are never separate templates.

### Letter version
An immutable snapshot of a letter template's content. Editing a template
publishes a new version; prior versions are frozen, never destroyed. A
dispute round points at the exact version used, so performance is tracked
per version and a rewrite earns a clean track record. Admins already do this
versioning manually today — the system formalizes it.

**Version states:** two states only —
- **Draft** — stored as `draftContent` on the `letters` table. Only visible to
  admins. Not a version until published. Prevents specialists from seeing
  half-finished rewrites.
- **Published** — an immutable `letterVersions` row available in the specialist
  picker. Multiple published versions of the same letter can coexist — admins
  may publish v2 for testing while v1 remains available. There is no "active"
  designation; specialists see all published versions with per-version
  performance rates and choose freely.

### Change note
A short note the admin writes when publishing a version, saying what changed
and why. Required at publish — it is the only thing a specialist has, besides
the version's rate, to judge one version of a letter against another. A
letter's first version has nothing to compare against and needs none.

**Required for revisions too, with no exemption for small changes.** A new
version announces itself by appearing in the picker as a new row; a revision
replaces its predecessor's row silently. The change note is the only record
that a revision happened at all.

**The four acts.** "Edit" names exactly one of them; the others have their own
words and never borrow it.
- **Edit** — change the unpublished draft. Always free, unlimited, creates no
  record.
- **Unpublish + edit** — pull a published version back to draft and change it,
  keeping its number. Permitted **only** while no dispute round has referenced
  it. An unused version has no historical record worth preserving, so fixing it
  in place is cheaper than minting a revision for a letter nobody received.
- **Revise** — publish a small change to a used version as v3.1. See *Revision*.
- **New version** — publish as v4, earning its own track record from zero.

### Revision
A published change too small to be a new version. Revising v3 freezes v3's
content untouched and writes a new immutable row numbered **v3.1**, which
**replaces** v3 in the specialist picker and **folds into v3's success-rate
pool**. Rounds that referenced v3 still resolve to v3's exact content, so the
historical record is intact — a revision simply does not *present* as a new
version. This is what stops typo fixes and formatting tweaks fragmenting
per-version rates into samples too small to compare.

**A used version is never edited in place, at any change size.** Generated PDFs
are not stored anywhere; they are rendered on demand from the version's content.
That content is therefore the only record of what a client was actually sent,
and overwriting it destroys that evidence.

**The admin declares whether a change is a revision or a new version**, before
editing. Size of change does not decide it and cannot: a one-word change
published as a new version to earn its own rate against its predecessor is a
deliberate experiment. A change detector may **question** a large change filed
as a revision — that one silently pollutes the pooled rate — but never questions
a small change filed as a new version, and the admin always overrules.

**Archiving:** admins can archive an entire letter (soft delete). Archiving
sets `letters.archivedAt` — the letter and all its versions are immediately
removed from the specialist picker but remain in the database as read-only
history. Open dispute rounds referencing any version of that letter are
unaffected. The UI uses "Archive" not "Delete" to reflect that data is
retained.

**Version storage model:**
- `letters` table holds template identity (title, dispute types, applicable
  CRAs, `draftContent`). Does not store `content` directly.
- `letterVersions` table holds immutable snapshots: `letterId`, `versionNumber`,
  `content`, `publishedAt`, `publishedByUserId`, `status` (`draft` | `published`),
  and `revisionOf` — set on a revision to the version it revises, which is what
  pools their rates and collapses them to one row in the picker.
- `disputeRounds.letterVersionId` points to the exact version used — never
  changes after the fact.

**Version comparison:** admins can compare versions to see what changed, and
can compare a draft in progress against a published version. What is being
compared is the *letter*, not only its prose — formatting, table structure and
smart tag placement are part of what changed. Comparison is an admin tool;
specialists judge a version by its change note and its rate, not by a diff.

**Seeding:** a new version's draft may be seeded from any published version of
the same letter, or started blank — the admin chooses each time. Seeding copies
content into the draft only: the source version stays published and frozen, and
the new version is a new row earning its own track record from zero.

**Seeding is not reverting.** It does not blend performance track records —
that rationale defends *not reverting*, which remains unsupported: a version
referenced by a dispute round is part of the historical record and history is
never repointed at an earlier version.

### Specialist
A `team`-role user (credit repair specialist) who generates letters for their
clients. Specialists never edit the letter body — they fill structured fields
and watch a read-only preview.

### Admin
An `admin`-role user who authors letter templates.

### Dispute item
A single tradeline (creditor/account, or inquiry, or late payment) being
disputed for one client against one CRA. The item holds the tradeline data
(creditor name, account number, type, CRA target) and exists once — it is
*not* re-created per round. A dispute item is born when the specialist
generates the Round 1 letter; it is never entered separately from generation.
_Avoid_: dispute, tradeline (as the stored entity)

### Dispute round
One pass of disputing a set of items of the same schema group against a single
CRA. Rounds are scoped per `(client, CRA, schema_group)`: a client can be on
Round 2 for Experian inquiries and Round 1 for Experian collections
simultaneously — these are fully independent tracks. Each (dispute item, round)
pair is its own tracked record holding the round's status, letter, and dates.
A new round for a given `(client, CRA, schema_group)` track cannot start until
every item in that track's current round has left `pending`. Individual items
within an open round can be updated to their terminal status independently —
the round stays open until all items are resolved.

### Dispute status
A dispute item's outcome *within a round*. Four values:
- **pending** — letter sent, awaiting CRA response
- **deleted** — CRA removed the item (a win; finished, never re-disputed)
- **updated** — CRA corrected the item rather than removing it (a win;
  typical for late payments and personal information). Terminal, not
  re-disputed
- **verified** — CRA kept the item unchanged on the report (the failure
  outcome; covers both "verified accurate" and "ignored")

`deleted` and `updated` are both successes; `verified` is the only failure.
Status is not constrained by dispute type — the specialist picks the actual
outcome at recording time. Status is `pending` at round start and a terminal
value at round end.
_Avoid_: removed (use `deleted`), no_change (folded into `verified`)

### Round lifecycle
1. Specialist manually updates each item's status as CRA responses arrive.
2. The round auto-closes once every item has left `pending`.
3. A "Start Next Round" button appears. If any items are still `pending` the
   button is disabled with a tooltip: "(n) accounts still pending."
4. Clicking the button carries only `verified` items into a new round (status
   reset to `pending`). `deleted` and `updated` items are finished and never
   re-disputed.
5. There is no limit on the number of rounds per `(client, CRA, schema_group)` track.

### Round 2+ generation
- Carried-over `verified` items are pre-filled — the specialist does not
  re-select them.
- All letter templates used in any prior round for that `(client, CRA,
  schema_group)` track are excluded from the picker by default. The specialist
  can reveal them via a "Show previously used letters" toggle — needed for the
  edge case where a CRA reclassifies a dispute and forces resubmission of the
  same letter.
- Otherwise the generation flow mirrors Round 1.

### Carry-over
When a round closes, only `verified` items roll into the next round (as new
round records, status `pending`). `deleted` and `updated` items are finished.

### Furnisher
The creditor / data furnisher that reported the tradeline. The same letter
template can perform differently by furnisher, so letter performance is
segmentable by furnisher (`disputeItems.creditorName`).

### Letter performance
A letter template's effectiveness, measured as item-level success rate:
`(deleted + updated) / (deleted + updated + verified)` across all rounds that
used it. Partial wins count — the metric is per item, not per round. The rate
is **org-wide** — pooled across every specialist's records, never siloed
per-specialist — so it reflects the letter's true strength on the largest
possible sample.

**Specialist view:** a single success-rate number shown per letter inside the
generation picker. Enough to choose the strongest letter without leaving the
flow.

**Admin view:** full analytics dashboard per template — success rate over time
(per version, so rewrites earn a clean track record), broken down by CRA, with
head-to-head template comparison. Drives decisions to rewrite, retire, or
consolidate templates. Each template is presented as a stat card with a
progress ring visualizing the success rate.

### Completed client
A client whose dispute rounds are all resolved (no open rounds, no pending
items). Completed clients are retained indefinitely — not purged. The business
intent is to use completed client data as a CRM asset: specialists can revisit
and upsell completed clients on additional services. The `PURGE_ENABLED` flag in `src/lib/constants.ts` is `false` and the purge
feature is under consideration for removal. For now, "CRM" means data is
retained and available to look up — no active outreach features inside the app.

### Specialist dashboard
The specialist's primary view — an attention queue, not a neutral list. Clients
are surfaced by urgency:
- **Highest priority:** clients with a closed round and verified items waiting
  — "Start Next Round" is available and action is needed.
- **Open rounds:** shown with a time-elapsed column (time since round started)
  so specialists can gauge when a CRA response is overdue and follow up.

### Admin dashboard
The admin's primary view is a letter management hub — not an org overview.
Admins care about letter creation and performance. The dashboard surfaces all
templates with their performance stat cards (progress ring + success rate) and
provides quick access to create or edit templates.

### Client detail page
The specialist's primary workspace for a single client. The most important
content is active dispute rounds, grouped by CRA and then by schema group —
so specialists can see at a glance where each `(CRA, schema_group)` track
stands: current round number, item count by status, and elapsed time.

### Static checkbox
A checkbox in a letter that is always in the same state (almost always
checked). Carries no logic. Modeled as a plain Unicode character (`☒` / `☐`)
typed directly into the template — NOT a system feature.

### Optional region (a.k.a. "optional checkbox")
A block of letter content that is included or omitted entirely, decided by the
specialist at generation time based on their client's scenario. "Checkbox" is
the UX metaphor only — there is no dynamic box rendered; an included region is
just normal prose (typically prefixed with a static `☒`), an omitted region is
absent. The admin wraps content in the editor. A region is always off (omitted) until
the specialist explicitly toggles it on — there is no admin-set default;
opt-in is the whole point of "optional." Each region has an auto-generated
key; its specialist-facing "label" is its own text content, not a separate
field. A letter may contain many optional regions, each toggled
independently. Regions are flat — never nested in each other or the dispute
block. Planned feature.
