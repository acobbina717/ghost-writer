# Letter template versioning

Letter templates are versioned: editing a template publishes a new immutable
version rather than mutating the existing content. A dispute round records
the exact `letterVersionId` it used.

This was chosen over keeping letters as mutable single rows because letter
performance (org-wide deletion rate) is a core product purpose. With mutable
letters, a template's deletion rate permanently blends the old and rewritten
content, so an admin can never tell whether a rewrite actually improved
results. Per-version tracking gives each rewrite a clean track record and
keeps previously generated PDFs reproducible — which matters for a
compliance-sensitive product. Admins already version letters manually today;
this formalizes existing behavior.

## Consequences

- A `letterVersions` table (or equivalent immutability rule) is required.
- The Tiptap editor's "Save" becomes "publish new version."
- Analytics and the generation-time letter picker show the current version's
  rate, with lifetime history available.
- Publishing a version requires a change note. Per-version rates tell a
  specialist *that* two versions differ in outcome, never *how* they differ.

## Amendment (2026-08-06) — immutability does not imply a blank editor

This ADR was originally read as also requiring that a new version's editor
start blank, with the admin copying what they wanted out of the diff view.
That rule is withdrawn. It was a drafting-experience rule fused onto the
immutability rationale, and the rationale does not carry it.

What the rationale actually defends is **not reverting** — never repointing a
dispute round's history at an earlier version, and never mutating a version
that a round already references. That stands unchanged and is non-negotiable.

Seeding a new draft from a published version threatens neither. The source
version stays published and frozen; the draft is not a version at all until it
is published; and the new version is a new row that earns its own rate from
zero. No track record is blended by seeding.

The blank-start rule also had a real cost, which is what forced the amendment:
most new versions are small deliberate changes against a predecessor, and
templates carry hand-placed structure — checkboxes, tables, and hand-mapped
smart tags — that a blank editor discards wholesale. Retyping a letter to
change a sentence is not a workflow anyone would use, so in practice the rule
pushed version authoring out of the app entirely.

## Amendment (2026-08-06) — immutability does not imply a new version number

A second rule was fused onto the same rationale: that any change to a used
version must become a *new version*. Immutability requires only that the old
content survive. It never required that the new content be presented as a new
version, and separating those two admits a third act.

**Revisions.** A small change to a used version publishes as v3.1 — a new
immutable row, leaving v3's content untouched, but replacing v3 in the
specialist picker and pooling into v3's success rate. Rounds referencing v3
still resolve to v3's exact content, so reproducibility and the ban on
reverting are untouched.

This is required *by* the rationale above, not merely tolerated by it. If every
typo fix on a used version minted a new version, per-version rates would
fragment into samples too small to compare — the same track-record dilution
this ADR exists to prevent, arriving from the other direction. Revisions bound
that fragmentation to changes the admin has deliberately declared to be
experiments.

A consequence worth stating plainly, because it sharpens the immutability rule:
**generated PDFs are not stored.** They are rendered on demand from the
version's content, so that content is the only record of what a client was
actually sent. Editing a used version in place would destroy evidence, not just
blend a statistic. There is no minor-edit exemption at any change size.

**Which act applies is the admin's declaration, not a computed property of the
diff.** Size of change does not carry intent — a one-word change published as a
new version to test it against its predecessor is exactly the experiment this
ADR's per-version tracking exists to measure. A change detector may question a
large change filed as a revision, since that silently pollutes a pooled rate;
it does not question the reverse, and never decides.
