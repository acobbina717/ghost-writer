# Research: DOCX → HTML for seeding the Tiptap editor

Resolves [#18](https://github.com/acobbina717/ghost-writer/issues/18). Supports map [#16](https://github.com/acobbina717/ghost-writer/issues/16).

Each claim below is tagged **[verified]** (I ran it against a purpose-built `.docx` on this
machine) or **[cited]** (taken from the library's own source, README, or the vendor's docs).
The experiment fixture is a hand-authored OOXML package exercising every feature the ticket
asks about — `w:gridSpan`, `w:vMerge`, `w:rFonts`/`w:sz`/`w:color`/`w:highlight`, `w:jc`,
`w:spacing`, `w:ind`, inline `w:drawing` images, VML text box, `w:ins`/`w:del`, comments,
header/footer parts, `w:br w:type="page"`, and a two-column `w:sectPr`.

---

## Bottom line

**Use `mammoth` (BSD-2-Clause), in a Convex `"use node"` action, with a custom style map and a
`transformDocument` hook.** Extract images via `convertImage` into Convex file storage and emit
`<img src="{storage url}">` — do **not** ship the default inline base64 data URIs.

What we can promise the admin, measured against what `TiptapEditor.tsx` can actually represent:

| Promise | Status |
| --- | --- |
| Headings, paragraphs, bullet/numbered lists (incl. nesting), links, line breaks, blockquote | **Kept** out of the box |
| Bold, italic, strikethrough | **Kept** out of the box |
| Underline | **Kept**, but only after adding `"u => u"` to the style map — mammoth drops it by default |
| Text alignment (left/center/right/justify) | **Kept**, but only via a `transformDocument` + style-map + class→inline-style pass we write ourselves |
| Font family and font size | **Kept**, same custom mechanism, at run (span) level |
| Tables incl. colspan/rowspan | **mammoth emits them correctly**, but the editor destroys them today — needs `@tiptap/extension-table` |
| Images | **mammoth emits them correctly**, but the editor deletes them today — needs `@tiptap/extension-image` **and** an `img` entry in the `convex/pdf.ts` whitelist |
| Line spacing | **Cannot be promised at paragraph level.** See "The line-height trap" — this is a real gap |
| Cell background/borders, cell vertical alignment, text colour, highlight, indentation, tab stops | **Lost.** Nothing in the editor can represent them |
| Headers/footers, page breaks, columns, tracked changes, comments | **Lost or degraded** by design. See "What is lost" |

The honest one-line contract for the UI: *"We import your text, structure, tables and images.
Page layout — headers, footers, columns, page breaks, spacing and colours — is not carried over.
Review before publishing."* That matches the "approximate — review before publishing" contract the
map already settled for PDF, and it should apply to DOCX too, just with a much higher hit rate.

---

## 1. Library options, licences, and where they can run

### mammoth — the recommendation

- **Licence: BSD-2-Clause**, © Michael Williamson. **[cited]**
  ([LICENSE](https://raw.githubusercontent.com/mwilliamson/mammoth.js/master/LICENSE); also
  `"license": "BSD-2-Clause"` in the published `package.json` **[verified]**, v1.12.0.)
- **Philosophy — and this is the crux of the whole ticket.** mammoth "aims to produce simple and
  clean HTML by using semantic information in the document, and ignoring other details," converting
  "any paragraph with the style `Heading 1` to `h1` elements". **[cited]**
  ([README](https://github.com/mwilliamson/mammoth.js#readme))
  It is a *semantic* converter, not a *visual* one. That is exactly the right shape for us, because
  Tiptap is a semantic document model too — but it means direct (non-style-based) formatting is
  discarded unless we go and get it. Section 4 shows how.
- **Where it runs:**
  - **Convex `"use node"` action — yes, and this is where it should go.** `convex/pdf.ts:1` already
    proves the pattern works in this repo.
  - **Node / Next.js route handler — yes.** `mammoth.convertToHtml({path})` or `{buffer}`. **[cited]** (README)
  - **Convex default (V8) runtime — no.** `lib/unzip.js` line 1 is an unconditional
    `var fs = require("fs")`, evaluated at module load. **[verified]** (read from the installed
    package). Convex's default runtime is not Node, so this import fails. There *is* a `browser`
    field remapping `./lib/unzip.js → ./browser/unzip.js` **[verified]**, so a V8-runtime build is
    conceivably possible, but it depends on how Convex's bundler resolves the `browser` field —
    untested, and unnecessary given `"use node"` already works here.
  - **Browser — yes.** A prebuilt `mammoth.browser.js` / `.min.js` ships in the package **[verified]**,
    taking `{arrayBuffer}`. **[cited]** (README)
- **Dependencies** are all pure JS — `jszip`, `@xmldom/xmldom`, `bluebird`, `underscore`,
  `base64-js`, `lop`, `xmlbuilder`, `argparse`, `path-is-absolute`. **[verified]** No native
  bindings, no headless binary. This matters: it is the only credible option that runs *inside*
  our existing serverless footprint.
- **Not currently in `package.json`.** **[verified]** — this is a new dependency.

### docx-preview (`docxjs`) — wrong tool, rejected

- **Licence: Apache-2.0**, v0.4.0. **[verified]** (`npm view docx-preview`)
- Higher visual fidelity — it does headers/footers, page breaks, and section columns, which mammoth
  drops. **[cited]** ([README](https://github.com/VolodymyrBaydalka/docxjs#readme))
- **But it is the wrong shape twice over.** It "render[s] into a DOM container" rather than
  returning an HTML string, and it is browser-only (it needs a `bodyContainer` element). **[cited]**
  It also achieves its fidelity by emitting generated CSS class names plus a stylesheet. **[cited]**
  Tiptap strips unknown classes: `<p class="text-center">centered</p>` round-trips to
  `<p>centered</p>`. **[verified]** So every bit of fidelity docx-preview buys is discarded at the
  editor boundary, and `convex/pdf.ts` has no `class` in its attribute whitelist either
  (`convex/pdf.ts:12-24`) **[verified]**. Its comments and tracked-changes support is
  self-described as "experimental". **[cited]**
- Verdict: excellent for a read-only preview pane, useless for seeding an editable template.

### docx4js — rejected

- **Licence: MIT**, v3.3.0, described as a "javascript docx parser". **[verified]** (`npm view`)
- It is a *parser/AST* library, not an HTML converter. Choosing it means writing our own
  OOXML→HTML renderer, i.e. reimplementing mammoth. No reason to.

### Headless converters (LibreOffice, Pandoc) — rejected

Both produce far more faithful HTML than mammoth, but both require running a binary. We have no
container to run it in: Convex actions are a managed runtime with 512 MiB RAM and no arbitrary
subprocesses **[cited]** ([Convex limits](https://docs.convex.dev/production/state/limits)), and
Next.js on a serverless host is the same story. Adopting either means adding a whole new piece of
infrastructure to solve a problem whose output Tiptap would mostly throw away anyway. Also note
Pandoc is GPL — relevant if it were ever bundled rather than shelled out to.

### Commercial SaaS (Aspose.Words Cloud, ConvertAPI, Cloudmersive) — rejected for now

Highest fidelity, per-conversion cost, and it means shipping customer credit-dispute documents to a
third party. Given the domain (client PII, SSN last-4 in `convex/schema.ts:35`), that is a
compliance conversation, not a technical one. Out of scope unless mammoth's hit rate proves
unacceptable.

---

## 2. Tables

**mammoth's table output is good — better than the map assumed. The editor is the problem.**

Fixture input: a 3-column table whose first row has a `w:gridSpan="2"` cell, and whose first column
is vertically merged across rows 2–3 via `w:vMerge`.

mammoth output **[verified]**:

```html
<table>
  <tr><td colspan="2"><p><strong>MERGED HEADER (colspan 2)</strong></p></td><td><p><strong>Amount</strong></p></td></tr>
  <tr><td rowspan="2"><p>VMERGE CELL (rowspan 2)</p></td><td><p>Right aligned cell</p></td><td><p>$100</p></td></tr>
  <tr><td><p>row3 b</p></td><td><p>$200</p></td></tr>
</table>
```

- **`colspan` — preserved.** `w:gridSpan` is read at `lib/docx/body-reader.js:497-498` and written as
  `attributes.colspan` at `lib/document-to-html.js:286`. **[verified]** (source read + output above)
- **`rowspan` — preserved.** `w:vMerge` is read at `body-reader.js:501-507`, the continuation cells
  are collapsed into the `restart` cell at `body-reader.js:543-569`, and emitted as
  `attributes.rowspan` at `document-to-html.js:289`. **[verified]** Note the third row correctly
  emits only two `<td>`s.
- **No `<thead>`/`<tbody>`, and no `<th>`.** Every cell is a `<td>`. **[verified]** A header row can
  be recovered by style map (`table[style-name='...']`) or by `w:tblHeader`, but out of the box the
  semantic header is lost. This matters because `convex/pdf.ts:10` whitelists `thead`/`tbody`/`th`
  **[verified]** — they simply won't ever appear.
- **Cell alignment — lost by default.** The fixture's `<w:jc w:val="right"/>` inside a cell produces
  a bare `<p>`. **[verified]** It *is* recoverable — see section 4, where the same
  `transformDocument` trick restores `<p style="text-align: right">` *inside* the `<td>`. **[verified]**
- **Cell vertical alignment (`w:vAlign`), shading (`w:shd`), and table borders — lost, permanently.**
  The README is explicit: "The formatting of the table itself, such as borders, is currently
  ignored". **[cited]** mammoth also emitted a warning for the referenced-but-undefined table style
  **[verified]**. Nothing in `TiptapEditor.tsx` could represent these anyway, and
  `convex/pdf.ts:26-31` only permits `text-align`, `font-family`, `font-size`, `line-height` in
  `style` **[verified]** — so background colour would be stripped at PDF time even if it survived.

### The blocker

`TiptapEditor.tsx:165-189` loads no Table extension. **[verified]** Feeding the table above through
the repo's exact extension list flattens it entirely:

```
IN : <table><tr><td colspan="2"><p>A</p></td><td><p>B</p></td></tr></table>
OUT: <p>A</p><p>B</p>
```
**[verified]** (`generateJSON` → `generateHTML` with the extension list copied verbatim from
`TiptapEditor.tsx`)

Note this refines the map's wording. The map says the table "would be silently deleted". More
precisely: **the grid is deleted, the cell text survives as a flat run of sibling paragraphs** —
which is arguably worse, because the admin sees plausible-looking content and no error.

**Required to honour the map's "tables must survive import" decision:** add
`@tiptap/extension-table` (Table, TableRow, TableHeader, TableCell) to `package.json` and to the
extension list. Not currently a dependency. **[verified]**

---

## 3. Images

**Default is inline base64 data URIs. We must not use the default.**

- **Default behaviour:** images are "converted to `<img>` elements with the source included inline
  in the `src` attribute", via `mammoth.images.dataUri`. **[cited]** (README) Confirmed
  **[verified]**:
  `<img alt="ALT TEXT: company logo" src="data:image/png;base64,iVBORw0KG..." />`
  Alt text is taken from `wp:docPr/@descr` (falling back to `@title`) — `body-reader.js:589`. **[verified]**
- **The escape hatch:** `mammoth.images.imgElement(fn)` where `fn` receives an image with
  `readAsBuffer()` / `readAsArrayBuffer()` / `readAsBase64String()`, `contentType`, and `altText`,
  and returns the attributes to put on the `<img>`. **[cited]** (README) Verified working — I
  intercepted both fixture images, got `{contentType: "image/png", bytes: 70}` and
  `{contentType: "image/png", bytes: 83}`, and emitted arbitrary `src` values instead. **[verified]**

### Why the default blows our ceilings

Base64 inflates by exactly 4/3, plus the 22-byte `data:image/png;base64,` prefix. Measured ratio
1.3333 on a 200 KB payload. **[verified]**

Three separate ceilings, and the *tightest one is not the one the ticket names*:

| Ceiling | Value | Source |
| --- | --- | --- |
| `MAX_HTML_BYTES` in `generatePdf` | 500,000 bytes | `convex/pdf.ts:8` **[verified]** |
| **Convex maximum document size** | **1 MiB** | [Convex limits](https://docs.convex.dev/production/state/limits) **[cited]** |
| Convex **Node action** argument size | **5 MiB** (vs 16 MiB for other functions) | same **[cited]** |

`letterVersions.content` and `letters.draftContent` are plain `v.string()` fields
(`convex/schema.ts:119`, `:104`) **[verified]** — the template HTML lives *inside a Convex
document*. So the real cap on an imported template is **1 MiB total**, and `MAX_HTML_BYTES` only
bites later, at PDF time.

With inline data URIs, 500,000 bytes of HTML permits roughly **373 KB of total image bytes**
(`(500000 − ~2000) / 1.3334`) **[verified, arithmetic]** — a single modest letterhead logo plus a
signature scan. One 400 KB scanned letterhead alone would break PDF generation and come close to
breaking storage. Data URIs are not viable.

**Therefore:** `convertImage` → `ctx.storage.store()` → `<img src="{ctx.storage.getUrl(id)}">`.
`ctx.storage.store()` takes a Blob and returns an `Id<"_storage">`. **[cited]**
([Convex file storage](https://docs.convex.dev/file-storage/store-files)) This answers the ticket's
question directly: **yes, we need file storage.**

The same argument applies to the *upload* leg — a `.docx` passed as an action argument is capped at
5 MiB **[cited]**, so the file should be uploaded to Convex storage first and the action handed a
`storageId`, not the bytes.

### The other two blockers

1. **`TiptapEditor.tsx` loads no Image extension** **[verified]**. Round-tripping
   `<p><img src="..." alt="logo" /></p>` through the repo's extension list yields `<p></p>` —
   **the image is destroyed with no trace at all**. **[verified]** This is strictly worse than the
   table case and worth calling out: the map notes the missing Image extension but the *silence* of
   the failure is the risk.
2. **`convex/pdf.ts:10` does not whitelist `img`** **[verified]**, and the filter is configured
   `stripIgnoreTag: true` (`convex/pdf.ts:49`) **[verified]**. `<img>` is a void element, so
   stripping the tag leaves nothing — the image vanishes from the PDF silently too. Adding `img`
   to `ALLOWED_TAGS` and `img: ['src', 'alt', 'width', 'height']` to `ALLOWED_ATTR_MAP` is required.
   Worth deciding deliberately whether `src` should be restricted to our own storage host.

---

## 4. Formatting — measured against what `TiptapEditor.tsx` exposes

The editor's controls are: font family, font size, line height, bold, italic, underline,
strikethrough, H1–H3, bullet/ordered list, link, align left/center/right
(`TiptapEditor.tsx:211-250`). **[verified]** Extensions loaded: `StarterKit` (heading levels
restricted to 1–3), `Link`, `TextAlign` (types `['heading','paragraph']`), `TextStyle`,
`FontFamily`, `FontSize`, `LineHeight` (`TiptapEditor.tsx:165-189`). **[verified]**
`@tiptap/starter-kit` v3 bundles Underline **[verified]** (read from the installed
`dist/index.cjs` — it imports `@tiptap/extension-underline`), so `<u>` is representable.

### Out of the box

| Word input | mammoth output | Survives Tiptap? |
| --- | --- | --- |
| `w:b` | `<strong>` | Yes **[verified]** |
| `w:i` | `<em>` | Yes **[verified]** |
| `w:strike` | `<s>` | Yes **[verified]** |
| `w:u` (any value) | *dropped* | n/a **[verified]** |
| `w:vertAlign` super/sub | `<sup>` / `<sub>` | **No** — stripped to bare text **[verified]** |
| `w:smallCaps`, `w:caps` | *dropped* | n/a **[verified]** |
| `w:rFonts` (font family) | *dropped* | n/a **[verified]** |
| `w:sz` (font size) | *dropped* | n/a **[verified]** |
| `w:color` | *dropped* | n/a — editor has no colour control **[verified]** |
| `w:highlight` | *dropped* by default (style-map matcher exists) | n/a — no editor control **[verified]** |
| `w:jc` (alignment) | *dropped* | n/a **[verified]** |
| `w:spacing` (line spacing) | *dropped* | n/a **[verified]** |
| `w:ind` (indent) | *dropped* | n/a — no editor control **[verified]** |
| Heading 1–3 | `<h1>`–`<h3>` | Yes **[verified]** |
| Heading 4–6 | `<h4>`–`<h6>` | **No** — flattened to `<p>` (levels capped at 1–3) **[verified]** |
| Bullet / numbered lists, nested | `<ul>/<ol>/<li>`, nested | Yes (Tiptap normalises `<li>text</li>` → `<li><p>text</p></li>`) **[verified]** |
| Hyperlink | `<a href>` | Yes (Tiptap adds `target`/`rel`) **[verified]** |
| `w:br` | `<br />` | Yes **[verified]** |
| `w:tab` | literal tab character | **No** — collapsed to a single space **[verified]** |
| Placeholder text (`{{client_name}}`, `[ACCOUNT_NUMBER]`, `<<DATE>>`, `${REF}`) | preserved verbatim, correctly entity-escaped | Yes **[verified]** |

That last row is quietly the most important one for map #16's auto-detection decision: placeholder
syntax passes through both mammoth and Tiptap completely intact, including angle-bracket forms.

### Recovering the formatting mammoth throws away

mammoth's *reader* captures more than its *writer* emits. `documents.Run` carries `font`,
`fontSize`, `highlight`; `documents.Paragraph` carries `alignment` and `indent`
(`lib/documents.js:35-68`, populated at `lib/docx/body-reader.js:65-100`). **[verified]** But
`lib/document-to-html.js` only ever consults `highlight` — a grep for `alignment`, `font`, or
`fontSize` in it returns nothing. **[verified]** They are read and then dropped on the floor.

The `transformDocument` option runs before HTML generation (`lib/index.js:44`) **[verified]**, and
`mammoth.transforms.paragraph` / `.run` map over elements of a type (`lib/transforms.js`)
**[verified]**. Style-map matchers are limited to `bold`, `italic`, `underline`, `strikethrough`,
`allCaps`, `smallCaps`, `highlight`, `commentReference`, break types, and `[style-name=...]`
(`lib/styles/document-matchers.js:4-16`) **[verified]** — there is deliberately no matcher for font
or alignment. **So the bridge is: use `transformDocument` to stamp a synthetic `styleName` carrying
the value, style-map that name onto a class, then rewrite class→inline style in a string pass.**

I built and ran this end to end. **[verified]**

```js
// transformDocument
mammoth.transforms.paragraph(p =>
  p.alignment && p.alignment !== "left" ? { ...p, styleName: "align-" + p.alignment } : p)
// styleMap
["u => u",
 "p[style-name='align-center'] => p.align-center",
 "p[style-name='align-right'] => p.align-right",
 "p[style-name='align-both'] => p.align-justify"]
// then: class="align-center" -> style="text-align: center"
```

Result through the repo's real extension list **[verified]**:

```html
<p style="text-align: center;">CENTERED PARAGRAPH</p>
<p style="text-align: right;">RIGHT PARAGRAPH</p>
<p style="text-align: justify;">JUSTIFIED PARAGRAPH</p>
<p><strong>bold </strong><em>italic </em><u>underline dotted-underline </u><s>strike </s>...
```

Alignment survives **inside table cells** too — the merged header kept
`<p style="text-align: center;">`. **[verified]** Note Word's `both` maps to CSS `justify`, and
`TextAlign` accepts it **[verified]** even though the toolbar only offers left/center/right.

The identical trick at run level recovers font family and size **[verified]**:

```
mammoth read: [{font: "Georgia", fontSize: 14}, {font: "Times New Roman", fontSize: 18}]
through Tiptap: <span style="font-family: Georgia; font-size: 14pt;">Georgia 14pt red highlighted</span>
                <span style="font-family: &quot;Times New Roman&quot;; font-size: 18pt;">…</span>
```

Two caveats on this. `w:sz` is in half-points and mammoth already halves it to points
(`body-reader.js:83-84`) **[verified]**, which lines up with the editor's `pt`-based `FONT_SIZES`
(`TiptapEditor.tsx:38-52`) **[verified]**. And Tiptap normalises multi-word families to
`&quot;Times New Roman&quot;`, which will **not** match any option in `FONT_FAMILIES`
(`TiptapEditor.tsx:17-25`, e.g. `'Times New Roman, serif'`) **[verified]** — so the toolbar's font
dropdown will render blank on imported text even though the formatting is correct. Cosmetic, but
it will get reported as a bug.

All of this passes `convex/pdf.ts`'s sanitiser: `SAFE_CSS_PROPERTIES` is exactly
`text-align`, `font-family`, `font-size`, `line-height` (`convex/pdf.ts:26-31`), and `span` and `p`
both allow `style` (`convex/pdf.ts:12-24`). **[verified]** `u` and `s` are whitelisted tags;
`sup` and `sub` are not. **[verified]**

### The line-height trap

This one contradicts a reasonable assumption and deserves its own heading.

The toolbar has a Line Height control and `LineHeight` is loaded. But `LineHeight` is exported from
`@tiptap/extension-text-style` **[verified]** — it is a **`textStyle` mark attribute**, i.e. it
lives on `<span>`, not on the block. Measured **[verified]**:

```
<p style="line-height: 2">x</p>                  ->  <p>x</p>          (DROPPED)
<h1 style="line-height: 2">x</h1>                ->  <h1>x</h1>        (DROPPED)
<p><span style="line-height: 2">x</span></p>     ->  <p><span style="line-height: 2;">x</span></p>  (kept)
```

Word's `w:spacing/@w:line` is a **paragraph** property. So there is no natural target for it: to
carry imported line spacing we would have to wrap every run of every paragraph in a span. That is
ugly, it fights `ClearFormatting`, and it makes the HTML notably larger. **Recommendation: do not
import line spacing.** Declare it lost, and let `LETTER_CSS` govern it at render time. Worth
flagging separately that the existing Line Height toolbar control has the same limitation for
hand-authored templates — that is a pre-existing bug, not something the importer introduces.

---

## 5. What is lost

Verified against the fixture, which deliberately contained each of these.

| Feature | Behaviour | Evidence |
| --- | --- | --- |
| **Headers / footers** | Silently absent. `"HEADER TEXT: Acme Credit Repair LLC"` and `"FOOTER TEXT: page 1 of 1"` appear nowhere in the output, nor in `extractRawText`. | **[verified]** |
| **Page breaks** | No marker by default. Recoverable: the `br[type='page']` matcher exists (`document-matchers.js:13`), and `"br[type='page'] => hr"` produced an `<hr>` that Tiptap keeps (StarterKit has HorizontalRule). | **[verified]** |
| **Columns** | `w:sectPr/w:cols num="2"` ignored entirely. mammoth has no section model. | **[verified]** |
| **Text boxes** | **Not lost** — contradicting the usual assumption. VML `w:txbxContent` was extracted: `<p>TEXTBOX CONTENT: call 555-1234</p>`. Listed as supported in the README. **[cited]** But it is *unpositioned* — it lands inline wherever it occurred in document order, which for a floating box is arbitrary. Treat as "content survives, placement does not". | **[verified]** + **[cited]** |
| **Tracked changes** | Changes are **accepted**: `w:ins` content is kept as plain text, `w:del` content is discarded. `"Tracked: INSERTED-TEXT end."` — `DELETED-TEXT` gone, no revision marks. Silent and lossy, but the sane default. | **[verified]** |
| **Comments** | Dropped by default. With `"comment-reference => "` omitted, mammoth appends a `<dl><dt>/<dd>` glossary plus `[R1]` anchors. Tiptap has no `<dl>` node, so it flattens to stray paragraphs — comment bodies leak into the letter body as visible text. **Map `comment-reference => ` (empty) to suppress them.** | **[verified]** |
| **Footnotes / endnotes** | Supported by mammoth **[cited]**; same `<dl>` treatment, same flattening risk. Not in the fixture. |
| **Empty paragraphs** | Dropped — `ignoreEmptyParagraphs` defaults on. **[cited]** (README) Confirmed: two consecutive empty `<w:p/>` produced nothing. Letter templates use blank lines for spacing, so consider `ignoreEmptyParagraphs: false`. | **[verified]** |
| **Unknown paragraph styles** | Not silent — mammoth emits a `warning` message per unrecognised style (`"Unrecognised paragraph style: 'Company Address'"`). The content still converts as `<p>`. **These warnings are the raw material for a "what we couldn't import" review panel.** | **[verified]** |
| **Tab stops** | Tab character emitted, then collapsed to a space by Tiptap. | **[verified]** |
| Text colour, highlight, cell shading, borders, indentation, small caps | Lost, and unrepresentable in the editor regardless. | **[verified]** |

---

## 6. Recommended shape

1. Client uploads `.docx` → Convex file storage → mutation records a `storageId`.
   (Not as an action argument: 5 MiB cap on Node actions. **[cited]**)
2. Convex `"use node"` action reads the file, runs mammoth with:
   - `styleMap`: `"u => u"`, the synthetic `align-*` and `fmt-*` mappings,
     `"br[type='page'] => hr"`, `"comment-reference => "`.
   - `transformDocument`: stamp `styleName` from `paragraph.alignment` and `run.font`/`run.fontSize`.
   - `convertImage`: `imgElement` → `ctx.storage.store()` → `<img src="{getUrl}">`.
   - `ignoreEmptyParagraphs: false` (decide against real letters).
3. String post-pass: `class="align-*"` / `class="fmt-*"` → inline `style`.
4. Return `{ html, warnings }`. Surface `result.messages` in the review UI.
5. Seed the editor. Round-trip through `getHTML()` immediately and store *that*, so what is saved is
   what the editor can actually hold — no silent divergence between what the admin was shown and
   what got persisted.

**Prerequisites this research surfaces, none of which exist yet** **[verified]**:
`@tiptap/extension-table` + `@tiptap/extension-image` in `package.json` and in
`TiptapEditor.tsx`'s extension list; `img` in `ALLOWED_TAGS`/`ALLOWED_ATTR_MAP` in `convex/pdf.ts`;
and a decision on whether `MAX_HTML_BYTES` (500 KB) still makes sense once `<img src>` points at
storage URLs rather than carrying bytes — with external URLs the ceiling is far less likely to bind.

---

## Open questions / what this does not settle

- **Real-world hit rate is not measured.** The fixture is hand-built OOXML that I wrote to exercise
  specific features. It is *not* a real Word file. Word emits far messier markup — `w:pStyle` chains
  with inheritance, `mc:AlternateContent` wrappers around DrawingML, list definitions with
  `w:numStyleLink`, `altChunk`, SmartArt, `w:fldSimple` fields. **The single highest-value next step
  is running this pipeline over the admin's actual letter templates and counting.** Map #16 already
  flags this as unresolved; nothing here resolves it.
- **Style-name-driven mapping is document-specific.** mammoth's semantic approach means a template
  whose headings are hand-bolded `Normal` paragraphs rather than `Heading 1` produces no `<h1>` at
  all. Whether the admin's templates use real Word styles is unknown and decisive.
- **Whether alignment/font recovery is worth the complexity.** The `transformDocument` bridge works,
  but it is a genuinely non-obvious mechanism that a future maintainer will not guess. An
  alternative is to import structure only and let the admin restyle. Not settled — it is a product
  call about how much post-import fixing is acceptable.
- **Image storage lifecycle.** Untouched here: are imported images shared across letter versions or
  copied per version? What happens on version delete? Does Browserless fetch our storage URLs
  successfully (auth, expiry, network egress from the rendering host)? The last one is a live
  risk — if `ctx.storage.getUrl()` returns a signed or expiring URL, PDFs generated later will show
  broken images.
- **Whether `MAX_HTML_BYTES` should change**, and whether Convex's 1 MiB document limit needs an
  explicit guard on the store path. Today there is no size validation on
  `letterVersions.content` — only on the PDF action. **[verified]**
- **`ignoreEmptyParagraphs`** — the right value depends on whether real templates use blank
  paragraphs for vertical rhythm. Untested against real files.
- **The Line Height control's existing paragraph-level bug** is out of this ticket's scope but
  should be filed separately.
- **Convex V8 runtime viability** for mammoth (via the `browser` field) is untested. Irrelevant
  unless we later want to avoid `"use node"` cold starts.
- **PDF import** is explicitly not covered here. Ticket #18 is DOCX only; the map's "best-effort"
  PDF path needs its own investigation.

---

## Reproducing

The experiments were run in a scratch directory, not committed. To reproduce: build a `.docx`
(any Word file with a merged-cell table, an image, and direct formatting), then

```js
const mammoth = require("mammoth");
await mammoth.convertToHtml({ path: "sample.docx" });
```

and round-trip the result with `@tiptap/html/server`'s `generateJSON`/`generateHTML` using the
extension list copied verbatim from `src/components/TiptapEditor/TiptapEditor.tsx:165-189`.
Versions used: `mammoth@1.12.0`, `@tiptap/*@3.29.2`, Node v24.3.0.
