# Colour survives import, is editable after it, and is guarded at publish

## Status

accepted

## Context

The admin reported that uploaded documents carry colour and that colour must
reach the specialist's downloaded letter — and, in the same breath, *"maybe we
need a new PDF pipeline."* #41 settled both halves.

Today no colour reaches the PDF at all, and it dies in two places: the
sanitiser's `SAFE_CSS_PROPERTIES` allows only `text-align`, `font-family`,
`font-size` and `line-height` (`convex/pdf.ts:26-31`); and `TextStyle` is
registered in the editor (`TiptapEditor.tsx:170`) without `Color` or
`BackgroundColor`, so ProseMirror drops imported colour at parse time, *before*
the sanitiser is reached. Widening the allowlist alone changes nothing.

`LETTER_CSS` (`convex/constants.ts:169`) declares no colour vocabulary either,
but that is **not** a third failure site — an absent declaration destroys
nothing. It is a constraint on the fix rather than a cause of the bug; see
Consequences.

The corpus was measured for colour rather than assumed about. Four of five
letters carry it; `c00000` marks statute citations and demand headers, greys
de-emphasise subtitles and footers, and 01's title bar and 03's table header are
both light text on a dark fill. **Colour is legal emphasis, not branding.**
There is **zero `w:highlight`** anywhere, and every coloured block is also bold,
so colour is redundantly encoded throughout.

## Decision

### Preserved, not degraded

The bar is near-identical import. An amber tier that dropped fills — and their
paired foreground, so text landed legibly black-on-white — was rejected by the
admin as too costly.

Cell shading rides work this map already committed to: #26 settled that tables
must survive import and #20 picked `@tiptap/extension-table`. Genuinely new is a
paragraph-node background attribute, which is small and is **safe against the
`serializeDisputeBlocks` landmine**, because it is an attribute on the existing
`<p>` rather than a `<div>`-rendering node.

### `color` and `background-color` are indivisible — at the allowlist, not per declaration

Allowing one while deferring the other **silently destroys content**: 03's table
header is `#ffffff` on a `000000` fill and 01's title block is white on
`1a1a1a`. Drop the fill, keep the foreground, and the result is white text on
white paper — no error, valid PDF, complete text layer, invisible content. The
admin ruled directly: **no hidden text, ever.**

The invariant is that the two properties are never *allowlisted* separately. It
is **not** a per-declaration rule: `color` alone on an element is legitimate and
common — letter 04 carries 16 `c00000` runs on plain white with no fill
anywhere. A per-element reading would strip all 16.

### Editable after import, not preserve-only

ADR-0004's survival-not-authoring model for page furniture does **not** transfer
to the body. That argument rested on furniture never being composed in-app;
letter bodies are. #23 established that most new versions are tweaks against a
predecessor, so an admin adding a statutory demand in v4 must be able to mark it
the way the surrounding runs are marked — and re-uploading a `.docx` to get
there destroys hand-placed checkboxes and hand-mapped smart tags.

`Color` and `BackgroundColor` already ship in the installed
`@tiptap/extension-text-style@3.20.4`, so this is zero new dependency. Both must
be **registered** in `TiptapEditor.tsx`, and the toolbar control is hand-built —
`@mantine/tiptap` ships no colour control, as with the table controls in #20.

### One contract on both import paths, and no grading by delivery channel

Colour is recoverable from PDF on **every export route that carries colour**,
measured against all 11 corpus files: exact hex on the Word and iOS routes, ±1
per channel on macOS print. The Google Docs export recovered nothing, which is
the correct result rather than a failure — that DOCX declares no colour at all
— so that route is **untested** for colour fidelity, not confirmed at exact
hex. It never touches `getStructTree()` — it rides the
operator list, which behaves identically on tagged and untagged files, which is
why untagged print-to-PDF recovers colour as well as Word Save As does. So
colour carries the same promise on both paths, inside #30's single three-verdict
contract. For the macOS-print route the correct word is *indistinguishable*, not
*identical*.

**Delivery is the specialist's per-dispute choice** — mail, fax or online
submission — so the channel is unknowable at import *and* at publish. One
rendered PDF serves all three, and colour therefore cannot be graded by channel:
degrading fills to protect the fax case would degrade the online case, where
colour is free and lossless.

Two channel-shaped features surfaced alongside this ruling. Neither is colour,
and both were spun out with a disposition:

- **A recommended delivery channel set by the admin at publish** — admin-authored
  and unbuilt; nothing named `channel`, `deliver` or `submitted` exists in
  `schema.ts`. **Ruled in scope for this map**, as its own ticket.
- **The delivery channel recorded when marking dispute results** — a specialist
  surface, not authoring, and `disputeRoundItems.status`
  (`convex/schema.ts:92`) carries no channel dimension. **Ruled out of scope.**

### Fill-to-element correlation, and the three rules it imposes

#50 ran the experiment this ADR originally deferred, over all 11 corpus PDFs.
Correlation **works**: 26 of 26 block fills attached to text, with **zero
unattached and zero false attachments**, reproduced identically on a second
run. The size filter this ADR predicted would be needed is confirmed
sufficient — `w > 40 && h > 6`, dropping `ffffff`, takes letter 01's 102 filled
paths down to 12, and every survivor is a real block fill. Recovered colours
were reconciled against `word/document.xml`'s own `w:shd`/`w:color` counts, so
the result is validated against the source rather than merely self-consistent.

Three findings bind the implementation:

- **The unit is a block-level *region* — paragraph *or table cell*.** Letter
  02's two largest captures are single-cell tables used as shaded callout
  boxes: 2,497 characters captured against 2,534 declared in the DOCX, 98.5%
  agreement. Treating the paragraph as the unit misreads these as over-capture.
- **Adjacent same-colour rects must be merged, because the export route decides
  decomposition.** Print-to-PDF emits one rect per shaded region; Word Save As
  emits one rect per *line*. Letter 01's `fbe9e9` callout — one paragraph, 595
  characters — arrives as **1 rect** via print and **6** via Word Save As.
  Taking each rect as a block would render six shaded blocks where the author
  wrote one.
- **Word Save As double-draws shaded table cells, so dedup is required.**
  `230x22` and `219x11` cover the same 19-character run; `223x22` and `212x11`
  the same 30-character run. Dedup is safe — the overlapping pair always agrees
  on colour.

One implementation note, because #50 lost an iteration to it and flagged it for
exactly this reader: in pdf.js, `restore` reverts the **fill colour** as well as
the CTM. Push and pop `{ctm, fill}` together. Tracking the CTM alone yields
colours that appear to contradict the measurement above.

### A deterministic contrast check at publish

Indivisibility protects import. It does nothing about authoring, which the
editability ruling opens up. The realistic failure is not typing white on
purpose; it is white text on a dark fill, then the fill being deleted later or
dropped by a revision.

- **Where:** `publishLetterDraft` (`convex/letters.ts:808`), beside the existing
  empty-draft throw — the one chokepoint crossed by every path: typed, imported,
  seeded from a previous version (#23), or revised (#34).
- **What:** foreground against the **effective background** — nearest ancestor
  carrying a `background-color`, falling back to the page white in
  `LETTER_CSS`. Never against white unconditionally.
- **Threshold: 3:1**, and the choice is not delicate. Measured across the
  corpus, every real pairing lands at 4.48:1 or above, and the only value below
  it is 01's `d8d8d8` *checked against the wrong background* — 1.43:1 against
  page white, 12.21:1 against the `1a1a1a` bar it actually sits on. The corpus
  contains nothing between 1.43 and 4.48.
- **Hard error**, not #27's soft acknowledgement. #27 rejected a hard publish
  block because a *fidelity* detector is heuristic and a bug in it strands the
  admin. A contrast ratio is arithmetic over two known hex values and cannot be
  wrong about a colour it was handed.
- **Body only, never furniture.** ADR-0004 made furniture survival-only, so the
  admin's sole edits are *Clear* and *Replace with plain text*. If an imported
  header tripped the guard, the only route to publishing would be destroying the
  header — #27's stranding concern, real rather than hypothetical. 02's footer
  grey at 4.48:1 is the closest real colour to the threshold, and it is
  furniture.
- **Runs on post-sanitiser output**, not the raw draft. See below.
- The ratio arithmetic comes from a package. The effective-background walk and
  the threshold are ours, because they are policy.

### Sanitiser: two profiles, one function, values validated

`sanitizeHtml` has exactly one caller — `convex/pdf.ts:85`, inside
`generatePdf` — so sanitising is an **egress gate at render time, not a storage
boundary**; `letterVersions.content` is stored raw.

```ts
type SanitizerProfile = {
  tags: string[];
  attrs: Record<string, string[]>;   // tag -> allowed attributes
  css: Set<string>;                  // allowed CSS property names
};
```

Two module-scope `FilterXSS` instances, one per profile — `xss` bakes the
whitelist into the instance, so `sanitizeHtml(html, profile)` dispatches to an
instance rather than threading config through a shared one.

- **Body** gains `color` and `background-color`, taking it from four properties
  to six, plus #31's allowlisted `class` on `span` for the CSS-drawn checkbox.
- **Furniture** takes the same six **plus `padding`**, over a narrower tag set:
  no headings, lists, `a`, `hr`, `blockquote` or `div`.

**Values are validated, not just property names.** Today `sanitizeStyle`
(`convex/pdf.ts:33-41`) splits on `;`, checks the property name, and passes the
value through untouched — reconstructing the attribute in `onTagAttr` in a way
that bypasses `xss`'s own CSS filtering. Colour values must match `#rgb`,
`#rrggbb`, `rgb()`, `rgba()` or a named colour; anything else is dropped.
Validators live outside the profiles in one shared map keyed by property, since
a property means the same thing in both contexts.

The threat model is thin on hostile input — this content is authored by
authenticated admins. **The validator's real job is malformed input**, from
`mammoth` and pdf.js, which are about to start writing colour values into this
pipeline automatically.

`w:highlight` maps to `background-color` over Word's 15 fixed highlight names.
There are zero instances in the corpus, so this is insurance rather than a
feature — but the alternative is silently dropping a highlight, the failure
class rejected at #18, #20, #26 and #27.

### Order at publish: sanitise, then check

If the value validator drops a malformed `background-color`, white text on that
fill becomes white-on-white in the rendered PDF — the indivisibility failure,
re-entering through the back door, and a contrast check over the raw draft would
have passed the document. Both steps now happen at publish, so the ordering
costs nothing.

## Considered Options

- **An amber degrade-to-legible tier** that dropped fills and their paired
  foreground. Rejected by the admin on cost; the bar is near-identical import.
- **A second fidelity contract for PDF-sourced colour.** Rejected on measured
  evidence — colour recovers on every export route, so there is nothing to split
  the contract over. This also reverses a recommendation made and withdrawn
  within #41, that block fills were a hard limit for PDF import.
- **Toolbar-time prevention** — greying the offending swatch in the colour
  picker. Better feedback, at the moment of the mistake, and preventive rather
  than reportive. Deferred, not rejected: the dominant failure is not choosing a
  bad colour but *removing a fill that made a good colour good*, so it would
  also have to guard every background removal, paste and revision seed —
  rebuilding the document-wide sweep anyway. It is a nicety on top of publish
  validation, never a replacement.
- **Name-only CSS filtering**, as today. Rejected: see above.
- **Replacing the PDF pipeline**, as the original report suggested. Rejected on
  measured evidence: `convex/pdf.ts:120` already sends `printBackground: true`,
  so the body renderer prints fills today, and #45's raster already showed
  header templates printing backgrounds. The one real limit on that component is
  that it loads no webfonts, which is a font question, not a colour one.

## Consequences

- **ADR-0004's rationale for two CSS allowlists is largely erased.** It argued
  the split on *"furniture needs `background-color` and `padding`; the letter
  body has no business carrying them."* The body now carries `background-color`
  regardless, so the CSS delta between the profiles is `padding` alone. The
  split survives on **tags** and on the `span` class allowlist. ADR-0004's
  Sanitising section is amended accordingly.
- **Registering `Color`/`BackgroundColor` is not optional.** Without it,
  widening the sanitiser has no observable effect, because ProseMirror discards
  the colour before the sanitiser ever runs.
- **The version diff inherits another blind spot.** #34 already found
  `buildWordDiff` blind to formatting because both operands pass through
  `stripHtml`; a colour change is invisible to it for the same reason.
- **`LETTER_CSS` must not override imported colour**, and it currently declares
  none — the gap #26 and #30 found for table borders, in the same file.
- **All of this is inert until an importer exists.** There is no `mammoth`, no
  zip library, no `pdfjs-dist` and no upload UI in `package.json`. A sequencing
  note, not a limitation of the design.

## Unverified

- **The false-attachment case most likely to break fill correlation is
  unmeasured.** #50's 0% false-attachment rate is measured over a corpus that
  contains **no two vertically adjacent differently-shaded blocks** — precisely
  the case most likely to mis-assign. Recorded identically in ADR-0004's
  Unverified section, because it bounds the furniture ruling and this one alike.
- **The 3:1 threshold is calibrated against a five-letter corpus** in which every
  letter is an unfilled template. A sixth letter could land in the empty band.
