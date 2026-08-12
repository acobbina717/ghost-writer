# Running headers and footers are page furniture, stored beside the letter body

## Status

accepted

## Context

Three of five corpus letters carry running header/footer text, and every footer
in the corpus carries a `PAGE \* MERGEFORMAT` field. #27 ruled that this content
must survive import and run on every page of the PDF the specialist downloads.
Folding it into the body was rejected there: it keeps the text but drops the two
properties that make it a header — that it repeats per page, and that it counts
pages.

Each letter ships three header and three footer parts (first-page / even /
default) whose extracted text is identical, and every letter has exactly one
`sectPr`. So there is one header and one footer per letter: no per-page
variation, no section model to build.

Chromium renders Puppeteer header/footer templates in a **separate browsing
context** that does not inherit the page `<style>`. #45 measured the behaviour of
that context on `HeadlessChrome/151.0.0.0` and established that page counters and
printed backgrounds both work there.

## Decision

### Storage — dedicated optional fields, not markers in `content`

- `letterVersions.headerContent` / `.footerContent`
- `letters.draftHeaderContent` / `.draftFooterContent`

all `v.optional(v.string())`. An absent field means no furniture, which covers
the two corpus letters that have none without a sentinel value.

This departs from the marker pattern ADR-0001 established for optional regions
and the dispute block. The reason is that furniture is not a region of the page:
Browserless takes header and footer as separate top-level request fields. Storing
them inside `content` would mean parsing one string into three at generation time
purely to undo the storage decision — and that parse would have to run before
sanitising, since the pieces need different sanitiser rules. Markers inside
`content` are also reachable by the body's editing surface, so ordinary body
editing can delete a marker and silently stop the header rendering.

Immutability is unaffected: the new fields freeze at publish exactly as `content`
does, so the #31/#34 constraint — a revision must never mutate the row an
existing round's `letterVersionId` points at — holds unchanged.

### Editing — survival, not authoring

Furniture only has to survive import. It is never composed in the app.

Imported HTML is stored verbatim and displayed in `LetterForm.tsx` as a
**read-only preview** with "Clear" and "Replace with plain text" escape hatches.
There is no rich editor and no textarea holding the live value.

A textarea was rejected precisely *because* the requirement is survival: it would
flatten imported HTML to plain text, destroying an in-header table on the first
save. Editing is not a supported operation on furniture; clearing it and
retyping it plainly is.

### Fidelity contract — graded, per ADR/#30's green-amber-red scheme

- **Text: green.** `word/header1.xml` and `word/footer1.xml` are ordinary
  OOXML in a zip we already open, and `PAGE` maps exactly onto
  `<span class="pageNumber">` / `<span class="totalPages">`.
- **Formatting: amber.** The template context ignores the page `<style>` and
  defaults to roughly 10px, so all styling must be inlined by us and will not
  match Word exactly.
- **In-header table: amber, with the limitation named.** Borderless under the
  current whitelist — the same limitation body tables already carry.

Green is withheld from formatting deliberately: the failure mode here is silent
(see Consequences), and green is not allowed to hedge.

### Sanitising — two allowlists, not one wider one

A dedicated furniture sanitiser, separate from the body's `sanitizeHtml`, with
its own tag and CSS allowlists. The parts the system synthesises — layout
wrapper, page counters, `print-color-adjust` — are composed outside the
sanitiser and never treated as input.

A single shared allowlist was rejected because it can only ever be the union of
both contexts' needs. Furniture needs `background-color` and `padding` to render
as a bar; the letter body has no business carrying them, and `background-color`
in the body is the classic vector for hiding text.

`color` is **not** decided here. It is the one property both contexts want, and
it belongs to #41.

**Amended by ADR-0005 (#41).** The two preceding paragraphs no longer describe
the system. #41 ruled that `color` and `background-color` are indivisible — one
cannot be allowed without silently rendering white-on-white text invisible — so
the **body carries `background-color` too**, and both profiles gain `color`.

The split survives, but not on the grounds stated above:

- **On CSS the delta is now `padding`, and nothing else.** The union argument
  has almost entirely collapsed.
- **On tags it holds firmly** — furniture has no business accepting headings,
  lists, `a`, `hr`, `blockquote` or `div` — and it holds on the `span` class
  allowlist that #31's CSS-drawn checkbox introduces.

Two mechanics also settled there: the profiles are objects dispatching to one of
two module-scope `FilterXSS` instances rather than two copied functions, and
**CSS values are validated, not just property names**. See ADR-0005.

### Page margin — single-sourced and computed, baseline 2in

`LETTER_CSS` sets `body { padding: 1in }` while the Browserless call sets a 1in
margin, an effective 2in inset nobody had ruled on. Body padding goes to 0 and
the margin moves entirely into the Browserless call, where it becomes a function
of whether furniture is present rather than a constant.

The baseline is **2in**, which preserves current output exactly — no reflow, and
no change to page counts, which now matter because the page count is printed on
the page.

Note that the accidental double margin was, until now, the thing preventing the
overprint failure below. Consolidating naively to 1in would have removed that
clearance.

### PDF import — graded on artifact-tagged vs not

**Amended by #50 (2026-08-11): the axis is not "tagged vs untagged".** #50 ran
the experiment this section was waiting on and found that a PDF can be *richly*
tagged and still carry no artifacts at all, so grading on tagging alone would
call a file recoverable when it is not. The grading below is per export route,
measured across all 11 corpus PDFs.

- **Word "Save As" → PDF: recoverable — now confirmed by experiment, not
  inferred.** Word marks page furniture as `/Artifact` (ISO 32000-1 §14.8.2.2),
  and #50 extracted it: pdf.js exposes artifact marked-content via
  `getTextContent({ includeMarkedContent: true })`, and the extracted text
  matches the DOCX furniture parts — **100%** against `header1/2/3.xml` +
  `footer1/2/3.xml` on all 6 pages of letter 04, **92%** against
  `footer1/2/3.xml` on all 5 pages of letter 01, the gap being the `PAGE \*
  MERGEFORMAT` field result rather than a mismatch. They are dropped by the
  struct-tree walk *by design*, not absent from the file.
- **Google Docs export: tagged, but NOT recoverable.** It emits a rich tag set
  (`H1`, `H2`, `H3`, `P`, `LI`, `LBody`, `Span`) and **zero** `/Artifact`.
  Google does not mark furniture as an artifact. This is the case that breaks
  the old grading.
- **iOS export: not recoverable.** `P`×179 and zero `/Artifact` — consistent
  with #17's finding that this route emits no table structure either.
- **Untagged (Quartz print-to-PDF): red.** `/StructTreeRoot`, `/MarkInfo
  /Marked` and `/Artifact` are all 0 — #50 confirms pdf.js reports *no marked
  content whatsoever* on this route. Furniture is not specially limited here;
  the file carries no structure at all. Note it is still *geometrically*
  detectable — letter 02's running header renders as an identical `612x61`
  filled bar carrying the same 138 characters at the same y on all 5 pages —
  but the file does not label it as furniture.

This folds into #19's ruling that PDF import fidelity is a property of which
export menu the admin clicks, not of our code — and sharpens #27's "tagged ≠
safe" onto a second axis: **tagged ≠ artifact-tagged.**

## Considered Options

- **Comment markers inside `content`**, as ADR-0001 uses for optional regions.
  Rejected: see Storage above.
- **A Tiptap instance per region.** Rejected: `LetterForm.tsx` is already 742
  lines with seven regions, and 8–21 words of never-authored content does not
  justify a second editing surface — especially while #28 is unsettled.
- **One wider `SAFE_CSS_PROPERTIES`.** Rejected: over-permissions the body.
- **Blanket "unrecoverable" for PDF-sourced furniture.** Rejected on measured
  evidence: the artifacts are present and labelled in tagged PDFs.

## Consequences

- **The overprint hazard needs an explicit regression check.** If rendered
  furniture is taller than the reserved margin, it silently overprints body
  text. #45 measured this: HTTP 200, valid PDF, complete text layer, body text
  under the bar. It must be asserted **from a raster**, never from extracted
  text or a status code.
- **The version diff must be taught about the new fields.** It currently
  compares a single content blob; with three content fields, header and footer
  changes would vanish from the diff silently.
- **#19's approved contract wording must be amended.** "Usually does not
  survive: … letterhead in page headers and footers, page numbers" is wrong
  under the PDF import ruling above.
- **#45's note that the sanitiser scope "may be narrower than it looks" is
  overturned.** It assumed the system synthesises furniture rather than lifting
  author markup. Under the survival ruling, author markup is lifted and must be
  sanitised.
- **An admin fixing a typo in a header must clear and retype it as plain text**,
  losing a table if it had one. Accepted as the cost of a survival-only model.
- **Furniture is import-only, and no importer exists yet** — there is no DOCX or
  zip library and no upload UI in the codebase. These fields stay empty until
  import lands. This is a sequencing note, not a limitation of the design.

## Unverified

- ~~**The `/Artifact` recovery path has not been run.**~~ **Run and confirmed by
  #50 (2026-08-11)** — pdf.js does expose artifact marked-content, artifact text
  was extracted and matched against the DOCX furniture parts, and the grading
  above is now measured rather than inferred. **One residual, and it is not a
  gap in the corpus but in the tool: `/Subtype` (`/Pagination`) and `/Attached`
  cannot be observed through pdf.js at all.** It discards the artifact property
  dict at the worker boundary, keeping only the tag name and MCID
  (`pdf.worker.mjs:41486`), so no corpus and no pdf.js version can answer those
  two questions — they need a raw PDF object reader. Nothing in this ADR depends
  on them. Artifacts carry no MCID (0 of 25 and 0 of 24 runs measured), as ISO
  32000-1 implies for content outside the structure tree.
- **The false-attachment case that would most likely break block-fill recovery
  is unmeasured**: the corpus contains no two differently-shaded blocks that are
  vertically adjacent. #50 measured a 0% false-attachment rate on 26 block fills,
  but nothing in the corpus exercises that case.
- **All rendering findings are specific to `HeadlessChrome/151.0.0.0`.** A
  Browserless upgrade invalidates them.
