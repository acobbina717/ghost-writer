# Optional regions are conditional content, not rendered checkboxes

## Status

accepted

## Context

Dispute letters contain checkboxes. Most are always checked and carry no logic —
those are treated as plain `☒` text, not a feature. A few are left for the
specialist to decide based on their client's scenario. The original framing was
"a checkbox the specialist marks with an X."

## Decision

We model the specialist-controlled case as an **optional region**: a block of
letter content that is included or omitted entirely. The "checkbox" is only a
UX metaphor — nothing dynamic is rendered. An included region is ordinary prose
(typically prefixed with a static `☒`); an omitted region is simply absent.

- Regions are block-level wrappers (`content: 'block+'`), authored in the Tiptap
  editor, serialized to key-only HTML comment markers
  (`<!--optional_start:KEY-->…<!--optional_end-->`) — the same pattern as the
  dispute block. The template HTML is the single source of truth; no DB field.
- Regions are **opt-in only** — always off until the specialist toggles them on.
  There is no admin-set default.
- The region's own text content is its specialist-facing label; there is no
  separate label field.
- Regions are flat — never nested in each other or the dispute block.

## Considered Options

- **Box-only inline node** — renders just `☒`/`☐`, sentence is separate prose.
  Rejected: unchecking would orphan the prose; the requirement is to omit the
  whole statement.
- **Box + text node** — node owns the mark and the sentence. Rejected: subsumed
  by the conditional-region model, which omits the entire block cleanly.

## Consequences

- The `pdf.ts` sanitizer needs no changes — by hydration time all markers are
  resolved and it only sees ordinary HTML.
- A future reader will find "optional checkbox" code with no checkbox ever
  rendered and opt-in-only behavior. That is deliberate: a default-on optional
  region is indistinguishable from static content, so opt-in is the only
  coherent default.
