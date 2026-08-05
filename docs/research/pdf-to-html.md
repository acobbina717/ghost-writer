# Research: PDF → HTML extraction, and what it can honestly promise

Resolves [#19](https://github.com/acobbina717/ghost-writer/issues/19). Charted under the map [#16](https://github.com/acobbina717/ghost-writer/issues/16).

Method: every claim below is labelled **[experiment]** (I generated the PDF and ran the library, output quoted verbatim) or **[docs]** (read from the library's own source, README, or the PDF specification). Nothing here comes from a blog post. The test corpus was authored in Word format and exported to PDF **by real Microsoft Word for Mac (16.x) via AppleScript `save as … file format format PDF`**, which is exactly the admin's workflow.

---

## Bottom line

The map's premise — "PDF is a layout format, only glyphs at coordinates" — is **true of PDFs in general and false of the PDFs this admin actually produces.**

Word-exported PDFs are **tagged PDFs**. They carry a logical structure tree (`/Document`, `/P`, `/H1`, `/Table`, `/THead`, `/TR`, `/TH`, `/TD`, `/L`, `/LI`, `/Figure`) alongside the glyphs, and `pdf.js` exposes that tree through `page.getStructTree()`. For a Word-exported letter, converting the structure tree to HTML is close to a direct mapping — I got correct paragraphs, a correct `<table>` with `<thead>`/`<tbody>`/`<tr>`/`<th>`/`<td>`, correct `<ul>`/`<li>`, and correct `<strong>`/`<em>` from a ~100-line converter, with **zero geometric heuristics**. That is a far better position than the map assumed.

Three hard limits survive that good news, all verified:

1. **Borderless tables are lost — completely and silently.** Word does not emit a `/Table` tag for a table with no visible borders. It emits a flat run of `/P`. The cells arrive as separate paragraphs in reading order. This is the single biggest fidelity gap, and it is a Word behaviour, not a library limitation.
2. **Headers and footers are dropped.** Word marks them as artifacts (ISO 32000-1 §14.8.2.2), which puts them outside the structure tree. Letterhead vanishes from a structure-tree import even though the text is visibly on the page.
3. **Untagged and scanned PDFs collapse to the general case** — line fragments and scrambled tables — and those are the only cases where the fidelity is genuinely bad.

And the highest-value finding: **yes, there is a detectable "this extracted badly" signal, and it is cheap.** Three checks — no text layer, no structure tree, and *"ruled table drawn on the page but no `/Table` element covering it"* — plus two softer ones (dictionary hit-rate, column-aligned text runs) separated my good corpus from my bad corpus with a wide margin and no false positives. A warning can be fired automatically. It does not have to be a disclaimer the admin ignores.

---

## Proposed fidelity contract — the literal words to show the admin

Two surfaces. The first is shown **before** upload (or beside the file picker); the second is generated **per file, after parsing**, and is the one that carries the automatic warning.

### A. Standing text, next to the PDF upload control

> **PDF import is approximate. Review the result before you publish.**
>
> Word documents (`.docx`) import accurately. PDFs do not carry the same information, so we reconstruct the letter as best we can.
>
> **Usually survives:** paragraphs, headings, bold, italic, bullet and numbered lists, and tables that have visible borders.
>
> **Usually does not survive:** tables with no visible borders (each cell becomes its own paragraph), letterhead in page headers and footers, page numbers, columns, text boxes, and exact spacing. Images are imported separately, not inline.
>
> **If you have the original Word file, upload that instead.** It is the supported path and it does not need this review.

### B. Per-file result banner, chosen by the automatic check

Exactly one of these fires after parsing.

> **Green — "Imported cleanly."**
> This PDF carried its own document structure, so headings, tables and lists came across directly. Still worth a read-through, but we did not have to guess.

> **Amber — "Imported, but check the tables."**
> We found a table drawn on page {n} that this PDF does not describe as a table. We have laid the text out in reading order, but the rows and columns are almost certainly wrong. Rebuild that table in the editor, or upload the Word original.

> **Amber — "Imported, but the layout was guessed."**
> This PDF has no document structure inside it, so we reconstructed paragraphs from where the text sits on the page. Expect broken paragraph breaks, and check any table or list carefully.

> **Red — "We could not read this PDF."**
> This file contains {no text at all / unreadable text} — it looks like a scan or a photo of a document. There is nothing for us to import. Please upload the Word original, or the PDF the Word file was exported to.

Deliberately absent: any promise about spacing, fonts, margins, page breaks, or "it will look the same". Those are things we cannot deliver and should not imply.

---

## Detailed findings

### Test corpus

All files are Word-authored, then handled as described. Built by scripts kept out of the repo (they are reproducible from this document).

| File | How it was made | Role |
|---|---|---|
| `letter_word.pdf` | Word → Save as PDF. Dispute letter: address block, mixed bold/italic prose, a **ruled** 4×4 table, a **borderless** 2×4 table, a bullet list, an embedded signature image, `{{placeholder}}` tokens. 2 pages. | The realistic case |
| `letter_word2.pdf` | Word → Save as PDF. Two **borderless** 3×3 tables (one with `Table Grid` style and borders explicitly removed, one with no style), Heading 1/Heading 2, and a page header + footer. | Isolates the borderless question |
| `letter_chrome.pdf` | Headless Chrome 150 `--print-to-pdf` over HTML equivalent to what our Browserless renderer emits | The round-trip case: a letter we generated, re-uploaded |
| `letter_untagged.pdf` | `letter_word.pdf` with `/StructTreeRoot` and `/MarkInfo` deleted via pikepdf | Controlled "non-Word producer" |
| `letter_scanned.pdf` | `letter_word.pdf` rasterised at 150 dpi and rewrapped as an image-only PDF | Scan / photo case |
| `ctrl_good.pdf` / `ctrl_gibberish.pdf` | ReportLab, identical layout, second one Caesar-shifted by one letter | Controls for calibrating the gibberish detector |

---

### 1. Library options, licences, and where they can run

**[docs — read from each package's own `package.json` and README in `node_modules`]**

| Library | Version tested | Licence | Runtime | Notes |
|---|---|---|---|---|
| `pdfjs-dist` | 6.2.108 | Apache-2.0 | Node, browser, edge | **Zero runtime dependencies.** The only library tested that exposes `getStructTree()`. Needs `GlobalWorkerOptions.workerSrc` pointed at the bundled `pdf.worker.mjs`; leaving it unset threw `The API version "6.2.108" does not match the Worker version "6.1.200"` in my run — worth knowing before it bites in CI. |
| `unpdf` | 1.8.0 | MIT | Node, Deno, Bun, browser, Cloudflare Workers | Zero runtime dependencies. Ships a **serverless build of pdf.js** with a `Promise.withResolvers` polyfill — its README states it is "optimized for edge environments" and is "a modern, actively maintained alternative" to `pdf-parse`. Convenience API (`extractText`, `extractImages`, `extractLinks`); no struct-tree API of its own, but `getDocumentProxy()` hands you the raw pdf.js `PDFDocumentProxy`, so `getStructTree()` is reachable through it. |
| `pdf-parse` | 2.4.5 | Apache-2.0 | Node (and claims browser) | Depends on `pdfjs-dist@5.4.296` **and `@napi-rs/canvas@0.1.80`** — a native binary. That is a real deployment risk in Convex's bundled Node runtime and buys us nothing, since canvas is only needed for rasterising. Advertises table extraction; see §2 for what that actually did. |
| `pdf2json` | 4.0.3 | Apache-2.0 | Node | Zero runtime dependencies. Gives per-run `x`, `y` and a `TS` array whose 3rd and 4th elements are **bold and italic flags** — the only library that hands you those directly. No struct-tree access. |

There is **no JS equivalent of `pdfplumber`.** I used Python `pdfplumber` 0.11.10 in this research purely as a reference implementation of "best-in-class geometric extraction", to establish an upper bound for what the geometric approach can do. It is not a candidate for the product.

**Where it runs, for us.** All extraction must happen in a Convex `"use node"` action (like `convex/pdf.ts`). Relevant Convex limits **[docs — docs.convex.dev/production/state/limits]**: Node action execution 10 min, 512 MiB RAM, **arguments to a Node action capped at 5 MiB**, return values 16 MiB, and a **32 MiB deployment code size limit**. The 5 MiB argument cap means the uploaded PDF must go through Convex file storage and be fetched by storage ID inside the action, not passed as an argument. The 32 MiB code cap makes `pdfjs-dist`'s bundle size worth measuring before committing; `unpdf`'s single-file serverless build is the safer shape.

**Recommendation:** `unpdf` for the runtime story, reaching through to pdf.js's `getStructTree()`. `pdf-parse` is out (native dependency, and its headline feature did not work). `pdf2json` is only interesting if we abandon the struct-tree route.

---

### 2. Tables: ruled vs borderless

#### 2a. The general (untagged / geometric) case — what everyone means by "PDF tables are hard"

**[experiment]** `pdfplumber.extract_text()` on page 1 of `letter_word.pdf`. The ruled 4-column table came out as:

```
Creditor Account Number Reported Status Reason for
Dispute
Capital One Bank 5178XXXXXXXX4412 Charge-off Not my account;
never opened
Midland Funding MF-9920-3311 Collection Balance is incorrect
LLC and unverified
Ally Financial ALY0098721 120 days late Paid on time; see
enclosed receipts
```

Note the third row: `Midland Funding` and `LLC` are the same cell, split across two output lines with unrelated cells wedged between them. `unpdf`'s `extractText` produced the same shape. **This is the failure mode: not garbage, but plausible-looking scrambled prose.** An admin skimming it can very easily miss that "Midland Funding MF-9920-3311 Collection Balance is incorrect" is three different cells glued together.

**[experiment]** Turning on `pdfplumber`'s borderless (`text`) table strategy over the whole page is worse. It finds a "table" in ordinary prose and shreds it mid-word:

```
["{{client_city}}, {{client_", "state}} {{client_zip}}", "", "", ""]
["RE: Formal Dispute", "of Inaccurate Informati", "on — SSN {{client_ss", "n_last4}}", ""]
["I am writing to dispute", "the following information", "in my file. The items I", "dispute a", "re"]
```

This is the honest answer to "can we detect borderless tables geometrically" in its naive form: the heuristic that finds them also finds tables that aren't there, and it destroys the paragraphs it walks over. It cannot be run blind across a page.

**[experiment]** `pdfplumber`'s **ruled** (`lines`) strategy, by contrast, is essentially perfect on the ruled table, returning all 16 cells correctly with wrapped cell text rejoined. Worth noting for anyone reading the PDF internals: **Word draws table borders as thin filled rectangles, not stroked lines** — page 1 has `lines: 0, rects: 69`. `pdf2json` reported `HLines 0, VLines 0, Fills 20` for the same page, i.e. **`pdf2json`'s line-based table hints are blind to Word tables entirely.**

**[experiment]** `pdf-parse@2.4.5`'s advertised `getTable()` returned **zero tables** on `letter_word.pdf`, which contains an unambiguous ruled table:

```json
{ "pages": [ { "num": 1, "tables": [] }, { "num": 2, "tables": [] } ], "mergedTables": [], "total": 2 }
```

#### 2b. The tagged case — and this is the case we are actually in

**[experiment]** Raw object inspection of `letter_word.pdf` with pikepdf:

```
Has StructTreeRoot: True
MarkInfo: { "/Marked": True }
Tag counts: {'/Document': 1, '/P': 50, '/Table': 1, '/THead': 1, '/TR': 4, '/TH': 7,
             '/TBody': 1, '/TD': 9, '/L': 1, '/LI': 3, '/Lbl': 3, '/LBody': 3, '/Figure': 1}
```

`pdf.js` surfaces this via `page.getStructTree()` **[docs — `PDFPageProxy.getStructTree()` in `pdfjs-dist/legacy/build/pdf.mjs`]**, and `pdfDocument.getMarkInfo()` tells you up front whether the file is tagged: *"a promise that is resolved with a `MarkInfo` object that contains the MarkInfo flags for the PDF document, or `null` when no MarkInfo values are present"* **[docs — pdf.js `src/display/api.js` JSDoc]**. Marked-content IDs are joined back to glyphs with `getTextContent({ includeMarkedContent: true })`, whose type doc reads *"TextMarkedContent items are included when includeMarkedContent is true"* **[docs — `pdfjs-dist/types/src/display/api.d.ts:294`]**.

**[experiment]** I wrote a ~100-line struct-tree → HTML converter (`pdfjs-dist` only, no geometry at all) and ran it over `letter_word.pdf`. Verbatim excerpt:

```html
<p>I am writing to dispute the following information in my file. The items I dispute are
<strong>inaccurate</strong> and <em>unverifiable</em>, and I am requesting that they be
<em><strong>deleted immediately</strong></em> under Section 611(a) of the Fair Credit Reporting Act.
This paragraph deliberately runs long so that it wraps across several lines in the exported PDF, …</p>
<table>
  <thead><tr><th><p><strong>Creditor</strong></p></th> … </tr></thead>
  <tbody>
    <tr><th><p>Midland Funding LLC</p></th>
        <td><p>MF-9920-3311</p></td>
        <td><p>Collection</p></td>
        <td><p>Balance is incorrect and unverified</p></td></tr>
  </tbody>
</table>
<ul><li>•<span>Send all correspondence by mail.</span></li> … </ul>
<p>Sincerely,</p>
<img alt="">
<p>{{client_name}}</p>
```

Compare `Midland Funding LLC` / `Balance is incorrect and unverified` here against the scrambled geometric output above. The line-wrapping inside cells, which destroys the geometric extraction, is simply not a problem: the structure tree tells you which glyphs belong to which cell, so the wrap is rejoined for free. Paragraph structure is likewise not reconstructed — it is *read*.

(Two cosmetic artefacts visible above and trivially fixable: the `/Lbl` bullet character is duplicated into the `<li>`, and Word splits a `<strong>` run at the em-dash so you get `<strong>A</strong> <strong>—</strong> <strong>B</strong>` instead of one run. Adjacent-run merging fixes both.)

**[experiment] Borderless is the hard boundary.** `letter_word2.pdf` contains two borderless 3×3 tables — one with `Table Grid` style and all borders explicitly set to `none`, one with no table style at all. Word's tag output for the whole file:

```
Tag counts: {'/Document': 1, '/H1': 1, '/P': 21, '/H2': 2}
```

**No `/Table`, no `/TR`, no `/TD` anywhere.** The converter's output for that region:

```html
<h2><strong>Borderless table (Table Grid style, borders explicitly removed)</strong></h2>
<p>Field</p>
<p>Value</p>
<p>Notes</p>
<p>Account</p>
<p>5178XXXXXXXX4412</p>
<p>Charge-off reported</p>
<p>Status</p>
<p>Disputed</p>
<p>Awaiting response</p>
```

Same result on page 2 of `letter_word.pdf` for the borderless enclosure block. Both borderless variants behaved identically, so this is not an artefact of how the test file was built: **Word ties the `/Table` tag to visible borders.** Note the failure here is *not* scrambled — it is nine tidy, correct, individually-readable paragraphs. That is more dangerous than garbage, because nothing about it looks wrong.

Ironically, plain-text extraction reads *better* than the ruled table did, because borderless cells don't wrap:

```
Full legal name {{client_name}}
Date of birth {{client_dob}}
Enclosed Copy of driver's licence, utility bill
```

**[experiment] The round-trip case is fine.** Headless Chrome tags its output too: `letter_chrome.pdf` yields `{"P":6,"NonStruct":26,"Strong":3,"Em":2,"Table":1,"TR":3,"TH":4,"TD":8,"L":1,"LI":2,"Lbl":2}`. A letter we generated through Browserless and the admin re-uploads as a PDF will import with its table intact. (`NonStruct` needs transparent-passthrough handling in the converter.)

---

### 3. Images

**[experiment]** Extractable, and positioned — but from two different places.

- **Pixels:** `unpdf`'s `extractImages(pdf, page)` returned the signature as `300x90, channels 3, bytes 81000, key img_p1_1` — i.e. **raw RGB pixel data, not an encoded PNG/JPEG, and with no page coordinates.** Re-encoding is on us.
- **Position, geometric:** `pdfplumber` gives the placed rectangle directly: `{'x0': 90.0, 'x1': 219.5, 'top': 363.33, 'bottom': 402.18, 'width': 129.5, 'height': 38.85, 'srcsize': (300, 90), 'colorspace': DeviceRGB}`. The same is reachable in pdf.js from the `paintImageXObject` operator and the preceding `transform`.
- **Position, semantic:** better still, the structure tree places it in document order — `<Figure>` sat exactly between "Sincerely," and the final `{{client_name}}` paragraph, which is where a signature belongs. So for tagged PDFs, image position relative to text is recoverable *as document order*, which is what an HTML editor actually needs.

**But images cannot land in the letter as things stand.** `convex/pdf.ts:10` whitelists no `img` tag, and the sanitiser is constructed with `stripIgnoreTag: true`, so an `<img>` is removed on the way to Browserless. `TiptapEditor.tsx` (extension list, lines ~165–189) loads no Image extension, so ProseMirror drops the node on the first `getHTML()` round-trip anyway. And inlining as a data URI runs into `MAX_HTML_BYTES` (`convex/pdf.ts:8`, 500,000 bytes): base64 inflates by ~4/3, so a 200 KB scanned signature is ~267 KB of the 500 KB budget in a single tag. **[arithmetic, not measured]** Images therefore need Convex file storage plus a hosted URL, an `img` whitelist entry with an `src` allowlist, and a Tiptap Image extension — three changes, none of them in this ticket.

---

### 4. Formatting: bold, italic, and paragraph structure

**Bold/italic is recoverable — via font names, and reliably so for Word.**

**[experiment]** Word emits a separate subset font per style, and the names are unambiguous:

```
BCDEEE+ArialMT              798 chars
BCDFEE+Arial-BoldMT         179 chars   "RE: Formal Dispute of Inaccurate Information…"
BCDHEE+Arial-ItalicMT        12 chars   "unverifiable"
BCDIEE+Arial-BoldItalicMT    19 chars   "deleted immediately"
```

**[experiment] Important gotcha:** `pdf.js`'s `getTextContent()` does **not** give you those names. It returns opaque handles (`g_d0_f1`…`g_d0_f5`) and a `styles` map in which every one of those five fonts reports `fontFamily: "sans-serif"` — no weight, no slant. The real name is only reachable via `page.commonObjs.get(item.fontName).name`, **and only after `page.getOperatorList()` has been awaited** to populate `commonObjs`. That call is not optional and is easy to miss. Even then, `commonObjs` gives `{name, loadedName, fallbackName, vertical}` — there is **no** `bold`/`italic` boolean, so it stays a name regex (`/bold|black|heavy|semibold/i`, `/italic|oblique/i`). Chrome's output uses the same convention (`BAAAAA+Arial-BoldMT`, `CAAAAA+Arial-ItalicMT`).

**[experiment]** `pdf2json` hands the flags over directly in `TS = [fontFaceId, fontSize, bold, italic]`, which is a genuinely nicer API for this one job:

```json
[{"TS":[0,15,1,0],"T":"inaccurate"}]          // bold
[{"TS":[0,14,0,1],"T":"unverifiable"}]        // italic
[{"TS":[0,15,1,1],"T":"deleted immediately"}] // both
```

**Paragraph structure: recoverable from the structure tree, guessed otherwise.**

**[experiment]** `pdf.js` `getTextContent()` gives one item per *drawn run* with a `hasEOL` flag on line ends, so a wrapped paragraph arrives as four separate items:

```
x=90.0 y=336.9 eol=true  "under Section 611(a) of the Fair Credit Reporting Act. This paragraph deliberately runs"
x=90.0 y=322.4 eol=true  "long so that it wraps across several lines in the exported PDF, which is exactly the"
x=90.0 y=307.9 eol=true  "condition under which naive text extraction produces line fragments rather than"
x=90.0 y=293.1 eol=false "paragraphs."
```

Nothing in that stream distinguishes "next line of the same paragraph" from "next paragraph". Note also that **empty paragraphs are dropped by every text extractor tested** — the letter's blank spacer lines appear in neither `pdfplumber`'s nor `unpdf`'s output — so blank-line-as-paragraph-break heuristics do not work either. Reconstruction from geometry means guessing from line-gap deltas and indentation.

With the structure tree you skip all of it: the four fragments above sit under one `/P`, and Word's Heading 1 / Heading 2 come through as `/H1` and `/H2` (`letter_word2.pdf`), which maps straight onto Tiptap's `heading` levels 1–3.

**[experiment] Headers and footers are silently dropped by the structure-tree route.** `letter_word2.pdf` has a page header and footer; both appear in plain-text extraction —

```
GHOST WRITER LETTERHEAD — 123 Main St, Atlanta GA
Dispute Summary
…
Confidential — page footer text
```

— but neither appears in the tag tree, because Word marks them as artifacts rather than real content (ISO 32000-1 §14.8.2.2, *Real Content and Artifacts*). For letterhead this is arguably the right outcome, but it is a difference the admin will notice, and the contract wording above names it.

---

### 5. The detectable "this extracted badly" signal

Yes. Five signals, all computable inside the same parse pass with `pdfjs-dist` alone. Measured across the corpus:

| File | tagged | chars/page | dict hit rate | rule-grid pages | verdict |
|---|---|---|---|---|---|
| `letter_word.pdf` | ✅ (`Table`, `L`, `Figure`) | 720 | 79% of 153 | 1/2 (`/Table` present → OK) | **green** |
| `letter_word2.pdf` | ✅ (`H1`,`H2`,`P` only) | 500 | 79% of 57 | 0/1 | green + borderless suspicion (§5.5) |
| `letter_chrome.pdf` | ✅ (`Table`,`Strong`,`Em`) | 634 | 84% of 63 | 1/1 (`/Table` present → OK) | **green** |
| `letter_untagged.pdf` | ❌ | 720 | 79% | 1/2, **no `/Table`** | **amber — table at risk** |
| `ctrl_good.pdf` | ❌ | 1683 | 85% of 212 | 0/1 | amber — layout guessed |
| `ctrl_gibberish.pdf` | ❌ | 1683 | **0%** of 212 | 0/1 | **red — unreadable** |
| `letter_scanned.pdf` | ❌ | **0** | n/a | 0/2 | **red — no text layer** |

**5.1 No text layer → red.** `chars/page < 100`. The scanned file scored 0 against 500–1683 for every real file. Zero ambiguity, zero cost. **[experiment]**

**5.2 Gibberish → red.** Fraction of ≥3-letter pure-alphabetic tokens present in a lexicon (I used `/usr/share/dict/words`). **Good text: 79–85%. Character-scrambled text: 0%.** A threshold of 60% has a ~19-point margin on the low side and is nowhere near the scrambled case. Note that 79% rather than ~95% on real letters is proper nouns, placeholders and account numbers dragging it down; the tokeniser already excludes anything containing a digit or brace. **[experiment]** This is the catch-all for broken `ToUnicode` CMaps, symbolic subset fonts, and bad OCR.
> Caveat, stated because it is a negative result: I *tried* to manufacture the broken-`ToUnicode` case by deleting every `/ToUnicode` CMap from `letter_word.pdf` with pikepdf, and **extraction was completely unaffected** — pdf.js fell back to the TrueType font's own `cmap`. So the gibberish detector is calibrated against a synthetic Caesar-shift control, not against a real producer bug. The threshold's *discriminating power* is measured; its *real-world hit rate* is not.

**5.3 Untagged → amber.** `getMarkInfo()?.Marked !== true` or an empty struct tree. Fires on exactly the files with no structure. **[experiment]**

**5.4 THE ONE WORTH BUILDING: ruled table drawn, but not described.** Detects the specific case where we know a table is present *and* we know we are going to mangle it — the "scrambled paragraphs" failure of §2a. Computed from `pdf.js` operators only:

> Collect every `OPS.constructPath` whose bounding box is a thin bar (`width > 8pt && height ≤ 3pt` → horizontal rule; `height > 8pt && width ≤ 3pt` → vertical rule). A page has a **rule grid** if it carries ≥3 distinct horizontal rule y-positions and ≥2 distinct vertical rule x-positions. Fire the warning when a page has a rule grid **and** the document's structure tree contains no `/Table` element.

Measured:

```
letter_word.pdf   : thin segments=40 (h=20 v=20) -> pages with a rule grid: 1/2
letter_untagged.pdf: thin segments=40 (h=20 v=20) -> pages with a rule grid: 1/2
letter_word2.pdf  : thin segments=0  (h=0  v=0)  -> pages with a rule grid: 0/1
letter_chrome.pdf : thin segments=31 (h=16 v=15) -> pages with a rule grid: 1/1
ctrl_good.pdf     : thin segments=0  (h=0  v=0)  -> pages with a rule grid: 0/1
```

It fires on exactly the pages that have a ruled table and nowhere else — zero false positives on prose, and the ≥3-horizontal/≥2-vertical requirement rules out a lone letterhead divider rule. Combined with the `/Table` check, it goes green on `letter_word.pdf` and `letter_chrome.pdf` (drawn *and* described) and amber on `letter_untagged.pdf` (drawn, not described). **[experiment]**

**5.5 Softer: borderless-table suspicion.** For the case where nothing is drawn and nothing is tagged. Group text items into lines by y; flag a line if it has an item starting >40pt right of the page's left margin; find the longest run of consecutive flagged lines that share a second-column x-position (±3pt). Three or more such lines ⇒ suspect a borderless table.

```
letter_word2.pdf p1: run = 3 lines, shared column x = 3   <== SUSPECTED
      xs=[90,234,378] "Field Value Notes"
      xs=[90,234,378] "Account 5178XXXXXXXX4412 Charge-off reported"
      xs=[90,234,378] "Status Disputed Awaiting response"
letter_word.pdf p2:  run = 4 lines, shared column x = 4   <== SUSPECTED
      xs=[90,306] "Full legal name {{client_name}}"
      xs=[90,306] "Date of birth {{client_dob}}"
      xs=[90,306] "Enclosed Copy of driver's licence, utility bill"
      xs=[90,306] "Preferred response Written, by mail only"
ctrl_good.pdf p1:    run = 0 lines, shared column x = 0
```

It found both borderless tables and did not fire on the prose-only control. **[experiment]** Crucially — and this is why it is listed as "softer" — it is a *detector*, not a *reconstructor*: unlike `pdfplumber`'s text strategy (§2a), it never touches the text, so a false positive costs a needless warning rather than a shredded paragraph. I would ship it as an information message ("page 2 may contain a table without borders — check it"), not as an automatic table rebuild.

**Composite rule.** `red` if 5.1 or 5.2; `amber` if 5.4; else `amber` if 5.3; else `green`, optionally annotated by 5.5.

---

### 6. What this means for the repo as it stands

- **`convex/pdf.ts:10`** already whitelists `table/thead/tbody/tr/th/td`, which is exactly the tag set the struct-tree converter emits. No sanitiser change needed for tables. `img` is absent and `stripIgnoreTag: true` removes it silently — images need a whitelist entry *and* an `src` allowlist before they can survive.
- **`convex/pdf.ts:8`, `MAX_HTML_BYTES = 500_000`** is comfortable for text. My two-page letter's extracted HTML is a few KB. It is only a problem for inlined base64 images (§3).
- **`TiptapEditor.tsx` (extension list ~165–189)** loads `StarterKit`, `Link`, `TextAlign`, `TextStyle`, `FontFamily`, `FontSize`, `LineHeight`, `Placeholder`, `DisputeItemsBlock`. `StarterKit` covers `<p>`, `<h1>`–`<h3>` (configured `levels: [1,2,3]`), `<ul>`/`<ol>`/`<li>`, `<strong>`, `<em>`, `<blockquote>`, `<hr>`. It does **not** include Table or Image. So of everything the extraction can recover, **`<table>` and `<img>` are precisely the two things the editor will silently delete on the first `getHTML()`** — confirming the map's note. `@tiptap/extension-table` and `@tiptap/extension-image` are the fix; both are official.
- **`/H4`–`/H6`** from a Word document would exceed the configured heading levels and degrade to paragraphs. Minor, but worth deciding rather than discovering.

---

## Open questions / what this does not settle

1. **Does Word for Windows tag identically?** Everything here was produced by Word for Mac. Word for Windows has a "Best for electronic distribution and accessibility" vs "Best for printing" toggle in Save-as-PDF, and *print-optimised output is believed to be untagged*. If the admin uses that setting, every green case in this document turns amber. **This is the single most important thing to verify next, and it is a two-minute test on the admin's own machine.** Not verified here.
2. **Are the admin's real letters tagged?** My corpus is synthetic-but-real-Word. It is not the admin's letters. The whole green path rests on `MarkInfo.Marked === true`, so run the §5 diagnostic over a handful of genuine files before designing the UI around it.
3. **Do the admin's real letters use borderless tables?** The severity of the one unfixable gap depends entirely on this. Cheap to answer from the same sample.
4. **Other producers.** Untested: Google Docs export, macOS Quartz "Print → Save as PDF" (which I believe strips tags — untested), Adobe Acrobat, LibreOffice, and PDFs the CRAs send back.
5. **Text boxes, floating shapes, multi-column sections, and merged/nested table cells.** All untested. Merged cells (`/TD` with `ColSpan`/`RowSpan` attributes) are in the tag model but my converter ignores the attributes; whether Word emits them correctly is unverified.
6. **The gibberish detector's real-world hit rate** (see the caveat in §5.2) and the choice of shippable lexicon — `/usr/share/dict/words` is not a deployable dependency.
7. **Bundle size in Convex.** `pdfjs-dist` vs `unpdf` against the 32 MiB code limit — not measured.
8. **Placeholder detection hit rate**, which map item "Not yet specified" flags. My `{{token}}` placeholders came through extraction perfectly intact in every non-scanned case, which is encouraging but says nothing about the admin's real placeholder conventions.
9. **OCR is not evaluated at all.** For the red "scanned" case the proposal is to refuse, not to OCR. If refusing turns out to be unacceptable, that is a separate ticket with a separate cost.

---

## Sources

**Primary, read directly:**
- `pdfjs-dist@6.2.108` — `legacy/build/pdf.mjs` (`getStructTree`, `getTextContent`, `commonObjs`, `OPS`), `types/src/display/api.d.ts` (`TextContent`, `TextItem`, `includeMarkedContent`).
- mozilla/pdf.js `src/display/api.js` — `getMarkInfo()` JSDoc.
- `unpdf@1.8.0` README and `package.json` (MIT, zero dependencies, serverless pdf.js build, Cloudflare Workers support).
- `pdf-parse@2.4.5` README and `package.json` (`@napi-rs/canvas` native dependency; `getTable()` API).
- `pdf2json@4.0.3` output schema (`Texts[].R[].TS`, `HLines`, `VLines`, `Fills`).
- `pdfplumber@0.11.10` (Python) — reference geometric extractor.
- Convex documentation — [production limits](https://docs.convex.dev/production/state/limits).
- Repo: `convex/pdf.ts`, `src/components/TiptapEditor/TiptapEditor.tsx`.

**Specification:**
- ISO 32000-1:2008, clause 14.7 *Logical Structure*, 14.8 *Tagged PDF*; §14.8.2.2 *Real Content and Artifacts*; Table 337 (`TR`/`TH`/`TD`).
- PDF Association, [*Deriving HTML from PDF — a usage specification for tagged ISO 32000-2 files*](https://pdfa.org/wp-content/uploads/2019/06/Deriving_HTML_from_PDF.pdf) — the published tag → HTML element mapping, worth following rather than inventing.
- PDF Association, [*Tagged PDF Best Practice Guide: Syntax*](https://pdfa.org/wp-content/uploads/2019/06/TaggedPDFBestPracticeGuideSyntax.pdf).
