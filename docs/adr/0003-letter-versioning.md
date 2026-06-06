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
