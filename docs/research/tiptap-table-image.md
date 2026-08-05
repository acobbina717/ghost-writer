# Research: Tiptap Table and Image extensions

Resolves [#20](https://github.com/acobbina717/ghost-writer/issues/20) (map: [#16](https://github.com/acobbina717/ghost-writer/issues/16)).

Date: 2026-08-05. Tiptap version under test: **3.29.2** (the version `^3.14.0` resolves to today).

Every claim below is tagged **[V]** = verified by running it in this worktree, or **[D]** = cited from a
primary source (Tiptap docs, the packages' own published source/README/LICENCE, npm registry metadata).
The reproduction harness is in the appendix.

---

## Bottom line

**Which packages.** Two additions, both MIT, both first-party: `@tiptap/extension-table` (ships
`TableKit`, which bundles `Table`, `TableRow`, `TableCell`, `TableHeader`) and
`@tiptap/extension-image`. Tiptap peer-deps are **exact-pinned**, so both must be installed at the same
version as `@tiptap/core`/`@tiptap/pm` — adding them pins the whole Tiptap suite to one exact version.
No paid tier is involved. `@tiptap/pm` already contains `prosemirror-tables`, so `@tiptap/extension-table`
adds no new transitive dependency.

**What breaks.**

1. **Today, an imported table is not "silently deleted" — it is silently *flattened*.** The map says
   ProseMirror drops it. What actually happens is that the `<table>` wrapper vanishes and all the cell
   *text* is concatenated into a single paragraph: `<p>CreditorAccountAcme1234</p>`. That is worse than
   deletion, because it produces plausible-looking output that a reviewer may not notice. **[V]**
   Images, by contrast, really are deleted whole. **[V]**
2. **The round-trip is lossy even with the extensions installed.** `colspan`/`rowspan` survive exactly.
   Cell alignment survives (normalised from `style="text-align:…"` or the legacy `align` attribute into
   a Tiptap `align` attr). **Everything else on a cell is dropped**: `background-color`, `border`,
   `padding`, `font-size`, `class`, `width`. `<thead>` is rewritten to `<tbody>` (the `<th>` cells
   survive). `<table class border cellpadding>` are dropped. Tiptap *adds* a `style` on `<table>` and a
   synthetic `<colgroup>`. **[V]**
3. **On `<img>`, only `src`, `alt`, `title`, `width`, `height` survive.** `class`, `style`, `loading`,
   `srcset`, any `data-*` — dropped. **[V][D]**
4. **Data-URI images are dropped by default.** `allowBase64` defaults to `false`, and the parse rule is
   literally `img[src]:not([src^="data:"])`. If the DOCX importer emits base64 images (they normally do),
   they vanish unless `Image.configure({ allowBase64: true })`. **[V][D]**
5. **`convex/pdf.ts` deletes every image on the way to the PDF, and un-styles every table.** `img` is not
   in `ALLOWED_TAGS` and `stripIgnoreTag: true` removes it (void element ⇒ nothing left). `colgroup`/`col`
   are also not whitelisted, so all column widths are stripped. `table` has no entry in
   `ALLOWED_ATTR_MAP`, so its `style` goes too. And `LETTER_CSS` (`convex/constants.ts:169`) contains **no
   table rules at all** — no `border-collapse`, no borders. So a table that survives the editor renders in
   the PDF as an unstyled, borderless, auto-layout table. **[V]**
6. **The `DisputeItemsBlock` conflict is real but latent, and it is cheap to fix.** With default options
   nothing breaks: a table or an image nested inside a dispute block round-trips through
   `serializeDisputeBlocks`/`deserializeDisputeBlocks` intact, because Tiptap's table renders with **no
   wrapper `<div>`** by default. But `serializeDisputeBlocks`' regex is non-greedy to the *first*
   `</div>`, so **any** nested `<div>` inside a dispute block silently relocates the
   `<!--dispute_block_end-->` marker into the middle of the block and leaves an unbalanced `</div>` in
   stored HTML. `TableKit.configure({ table: { renderWrapper: true } })` produces exactly that.
   Demonstrated below. **[V]** The rule to write down: **never enable `renderWrapper`, and never add a
   `<div>`-rendering node to this schema, until `serializeDisputeBlocks` stops being a regex.**

**What it costs.** Two npm packages (~1.1MB unminified `dist`, mostly `prosemirror-tables` which is
already vendored inside `@tiptap/pm`). One CSS import (`prosemirror-tables/style/tables.css` or an
equivalent). **`@mantine/tiptap` ships zero table controls and zero image controls** — the toolbar has 30
built-in controls and not one of them is table- or image-related, so every control must be hand-built on
`RichTextEditor.Control`, the same way `FontFamilyControl` already is. A usable table UI is ~9 commands;
the toolbar already carries seven control groups at `TiptapEditor.tsx:211-250`, so this should be a
single dropdown/menu group, not nine buttons. Plus: sanitiser changes in `convex/pdf.ts`, table CSS in
`LETTER_CSS`, and a decision on image hosting (see the 500KB arithmetic below).

---

## 1. Packages, versions, licences

| Package | Version | Licence | Peer deps |
|---|---|---|---|
| `@tiptap/extension-table` | 3.29.2 | MIT | `@tiptap/core@3.29.2`, `@tiptap/pm@3.29.2` (exact) |
| `@tiptap/extension-image` | 3.29.2 | MIT | `@tiptap/core@3.29.2` (exact) |
| `@tiptap/extension-file-handler` (optional, for uploads) | 3.29.2 | MIT | `@tiptap/core`, `@tiptap/pm`, `@tiptap/extension-text-style` @3.29.2 (exact) |

Sources: npm registry metadata (`npm view @tiptap/extension-table version license peerDependencies`) **[V]**;
`node_modules/@tiptap/extension-table/LICENSE.md` — `MIT License / Copyright (c) 2025, Tiptap GmbH` **[D]**;
`https://github.com/ueberdosis/tiptap/blob/main/LICENSE.md` **[D]**.

Notes:

- **The peer ranges are exact, not caret.** `package.json` currently pins `^3.14.0` for every `@tiptap/*`
  entry, which all resolve to 3.29.2 today, so there is no conflict — but adding these extensions makes the
  exact-pinning bite: any future version skew between `@tiptap/core` and an extension is a peer-dep error,
  not a warning. **[V]**
- `@tiptap/extension-table` v3 exports a **`TableKit`** extension that registers `Table`, `TableCell`,
  `TableHeader`, `TableRow` in one line, with per-node `false` opt-outs
  (`node_modules/@tiptap/extension-table/src/kit/index.ts`). This is the intended entry point in v3; the
  separate `@tiptap/extension-table-row` / `-cell` / `-header` packages from v2 no longer exist. **[D]**
- `prosemirror-tables@^1.8.5` is already a dependency of `@tiptap/pm@3.29.2`
  (`node_modules/@tiptap/pm/package.json`), so `@tiptap/extension-table` pulls in no new transitive
  dependency — it just uses what's already there. **[V]**
- `@mantine/tiptap@^8.3.10` peer-depends only on `@tiptap/react` and `@tiptap/extension-link` at
  `>=3.3.0`, so it does not constrain this at all. **[V]**

---

## 2. Round-trip fidelity — measured

Method: `generateJSON(html, extensions)` then `generateHTML(json, extensions)` from `@tiptap/html@3.29.2`.
This is the *identical code path* to the real editor: `Editor.getHTML()` is literally
`getHTMLFromFragment(this.state.doc.content, this.schema)` (`@tiptap/core/src/Editor.ts:768-770`), and
`generateHTML` calls the same `getHTMLFromFragment` (`@tiptap/html/src/generateHTML.ts`). **[D]**
The extension list is a verbatim copy of `TiptapEditor.tsx:165-189` including `DisputeItemsBlock`.

Caveat: in Node, `@tiptap/html` resolves to its `dist/server` build, which uses **happy-dom** rather than
a real browser DOM. CSSOM normalisation of `style` strings (e.g. `min-width: 50px` gaining a trailing
semicolon, or shorthand `border-left` expanding into three longhands) may differ cosmetically from Chrome.
Structure and attributes are DOM-independent.

### 2a. Today (no Table/Image extension) — what actually happens

| In | Out |
|---|---|
| `<table><thead><tr><th>Creditor</th><th>Account</th></tr></thead><tbody><tr><td>Acme</td><td>1234</td></tr></tbody></table>` | `<p>CreditorAccountAcme1234</p>` |
| `<table>…colspan/rowspan…</table>` | `<p>Spans two colsSpans two rowsab</p>` |
| `<p>Before</p><img src="https://example.com/logo.png" …><p>After</p>` | `<p>Before</p><p>After</p>` |
| `<table><tbody><tr><td><img …></td><td>text</td></tr></tbody></table>` | `<p>text</p>` |

**[V]** — tables are *flattened into a paragraph*, not deleted. Images are deleted.

### 2b. With `TableKit` + `Image` — the actual diffs

**A. `<thead>` → `<tbody>`; `colspan`/`rowspan` made explicit; `<colgroup>` synthesised**

```
IN   <table><thead><tr><th>Creditor</th><th>Account</th></tr></thead><tbody><tr><td>Acme</td><td>1234</td></tr></tbody></table>

OUT  <table style="min-width: 50px;"><colgroup><col style="min-width: 25px;"><col style="min-width: 25px;"></colgroup><tbody><tr><th colspan="1" rowspan="1"><p>Creditor</p></th><th colspan="1" rowspan="1"><p>Account</p></th></tr><tr><td colspan="1" rowspan="1"><p>Acme</p></td><td colspan="1" rowspan="1"><p>1234</p></td></tr></tbody></table>
```

Diff: `<thead>` **lost** (the `<th>` cells survive inside `<tbody>`); every cell gains explicit
`colspan="1" rowspan="1"`; cell text is wrapped in `<p>` (cell `content` is `block+`,
`extension-table/src/cell/table-cell.ts`); a `<colgroup>` and a `style="min-width:…"` are **added** by
`Table.renderHTML` via `createColGroup` (`extension-table/src/table/table.ts`,
`table/utilities/createColGroup.ts`). **[V][D]**

**B. `colspan` / `rowspan` — exact round-trip**

```
IN   <table><tbody><tr><td colspan="2">Spans two cols</td><td rowspan="2">Spans two rows</td></tr><tr><td>a</td><td>b</td></tr></tbody></table>

OUT  <table style="min-width: 75px;"><colgroup><col style="min-width: 25px;"><col style="min-width: 25px;"><col style="min-width: 25px;"></colgroup><tbody><tr><td colspan="2" rowspan="1"><p>Spans two cols</p></td><td colspan="1" rowspan="2"><p>Spans two rows</p></td></tr><tr><td colspan="1" rowspan="1"><p>a</p></td><td colspan="1" rowspan="1"><p>b</p></td></tr></tbody></table>
```

`colspan="2"` and `rowspan="2"` preserved exactly. **[V]** They are declared attributes with
`default: 1` on both `TableCell` and `TableHeader`. **[D]**

**C. Cell-level styles — everything except alignment is dropped**

```
IN   <table class="grid" border="1" cellpadding="4" style="width:100%"><tbody><tr>
       <td style="background-color:#eee; text-align:center; border:1px solid #000; font-size:14pt; padding:8px" class="hdr" width="200">Styled</td>
       <td style="text-align:right">Right</td>
     </tr></tbody></table>

OUT  <table style="min-width: 50px;"><colgroup><col style="min-width: 25px;"><col style="min-width: 25px;"></colgroup><tbody><tr>
       <td colspan="1" rowspan="1" style="text-align: center;"><p>Styled</p></td>
       <td colspan="1" rowspan="1" style="text-align: right;"><p>Right</p></td>
     </tr></tbody></table>
```

**Lost:** `class="grid"`, `border="1"`, `cellpadding="4"`, `style="width:100%"` on the table;
`background-color`, `border`, `font-size`, `padding`, `class="hdr"`, `width="200"` on the cell.
**Kept:** `text-align`, and only because `TableCell` declares an `align` attribute whose `parseHTML`
reads `element.style.textAlign` and falls back to the legacy `align` attribute, then re-renders it as
`style: "text-align: …"` — and only for the three values `left | right | center`
(`extension-table/src/utils/parseAlign.ts`). `justify` would be dropped. **[V][D]**

Nothing else is preservable without writing custom attributes: the cell nodes declare exactly four
attributes — `colspan`, `rowspan`, `colwidth`, `align`. **[D]**

**D. Column widths — preserved, but only via `colwidth`**

```
IN   <table><colgroup><col width="150"><col width="300"></colgroup><tbody><tr><td>a</td><td>b</td></tr></tbody></table>

OUT  <table style="width: 450px;"><colgroup><col style="width: 150px;"><col style="width: 300px;"></colgroup><tbody><tr><td colspan="1" rowspan="1" colwidth="150"><p>a</p></td><td colspan="1" rowspan="1" colwidth="300"><p>b</p></td></tr></tbody></table>
```

`parseColwidth` reads a `colwidth` attribute, and if absent falls back to the matching
`<colgroup><col width>` (`extension-table/src/utils/parseColwidth.ts`). Widths are pixel integers only —
`width:100%` or `width:2in` from a DOCX conversion will **not** be read. **[V][D]**

**E. `<img>` — five attributes survive, nothing else**

```
IN   <p>Before</p><img src="https://example.com/logo.png" alt="Logo" title="A logo" width="120" height="60" class="brand" style="float:left; margin:4px" loading="lazy"><p>After</p>

OUT  <p>Before</p><img src="https://example.com/logo.png" alt="Logo" title="A logo" width="120" height="60"><p>After</p>
```

Lost: `class`, `style`, `loading`. The node declares exactly `src`, `alt`, `title`, `width`, `height`
(`extension-image/src/image.ts`). **[V][D]**

**F. Data-URI `<img>` — dropped unless `allowBase64: true`**

```
IN   <p>x</p><img src="data:image/png;base64,iVBORw0…" alt="dot">

OUT (default)                       <p>x</p>
OUT (allowBase64: true)             <p>x</p><img src="data:image/png;base64,iVBORw0…" alt="dot">
```

The parse rule is `this.options.allowBase64 ? 'img[src]' : 'img[src]:not([src^="data:"])'`
(`extension-image/src/image.ts`); `allowBase64` defaults to `false`. **[V][D]**
This is the single most likely cause of "my imported letter lost its logo".

**G. Images inside table cells** — work, because `Image` defaults to `group: 'block'` and cells are
`block+`. Note the cell then contains the bare `<img>` with no `<p>` wrapper. **[V]**

**H. Nested tables** — round-trip fine (a `<table>` is `group: 'block'`, cells are `block+`), though
`Table` is `isolating: true`. **[V]**

---

## 3. `DisputeItemsBlock` and `serializeDisputeBlocks`

The storage format (`convex/schema.ts:104`) is Tiptap HTML with
`<!--dispute_block_start-->…<!--dispute_block_end-->` markers. `TiptapEditor.tsx:191,194` converts on the
way in and out via two regexes in `src/components/TiptapEditor/extensions/DisputeItemsBlock.ts:91-107`:

```ts
/<div data-dispute-block="true"[^>]*>([\s\S]*?)<\/div>/g   // serialize
```

That is non-greedy to the **first** `</div>`. It assumes the dispute block never contains a nested `<div>`.

### With default configuration: no conflict

Verified round-trips (stored HTML → deserialise → `getHTML()` → serialise → stored HTML):

| Case | Markers intact | Stored HTML byte-identical |
|---|---|---|
| I. dispute block, plain paragraph (baseline) | yes | **yes** |
| J. dispute block containing a `<table>` | yes | no (table normalised, see §2b) |
| K. dispute block containing an `<img>` | yes | **yes** |
| L. `<table>` outside the block, block after it | yes | no (table normalised) |

**[V]** The "no" rows are the §2b normalisation only — markers and block boundaries are correct. Case J
output:

```
STORED OUT  <!--dispute_block_start--><table style="min-width: 50px;"><colgroup><col style="min-width: 25px;"><col style="min-width: 25px;"></colgroup><tbody><tr><td colspan="1" rowspan="1"><p>{{item_creditor_name}}</p></td><td colspan="1" rowspan="1"><p>{{item_balance}}</p></td></tr></tbody></table><!--dispute_block_end-->
```

This works only because `Table.renderHTML` returns a bare `<table>` — `renderWrapper` defaults to
`false`, and `getHTML()` uses `DOMSerializer.fromSchema` (the schema's `renderHTML`), **not** the
`TableView` NodeView, so the editor's on-screen `.tableWrapper` div never reaches stored HTML.
**[V][D]** (`Editor.getHTML` → `getHTMLFromFragment` → `DOMSerializer.fromSchema`,
`@tiptap/core/src/helpers/getHTMLFromFragment.ts`.)

Also confirmed: `{{item_*}}` smart tags inside table cells pass through the editor untouched, so
`hydrateTemplate`'s pass-1 substitution still works inside a table. **[V]**

### The latent conflict, demonstrated

Turn on `TableKit.configure({ table: { renderWrapper: true } })` and the same input corrupts:

```
STORED IN   <!--dispute_block_start--><table>…</table><p>after table, still in block</p><!--dispute_block_end--><p>outside</p>

getHTML()   <div data-dispute-block="true" style="…"><div class="tableWrapper"><table …>…</table></div><p>after table, still in block</p></div><p>outside</p>

STORED OUT  <!--dispute_block_start--><div class="tableWrapper"><table …>…</table><!--dispute_block_end--><p>after table, still in block</p></div><p>outside</p>
```

**[V]** The `<!--dispute_block_end-->` marker has migrated *inside* the block, `<p>after table, still in
block</p>` has fallen outside the repeating region, and stored HTML now contains an orphan `</div>` that
`hydrateTemplate` will emit verbatim into the PDF. Minimal proof of the mechanism:

```
IN   <div data-dispute-block="true" style="x"><div class="tableWrapper"><table></table></div><p>LOST</p></div><p>outside</p>
OUT  <!--dispute_block_start--><div class="tableWrapper"><table></table><!--dispute_block_end--><p>LOST</p></div><p>outside</p>
```

**Verdict: the conflict is real, but it is a property of `serializeDisputeBlocks`, not of the Table
extension.** Neither extension triggers it under default options. Mitigations, cheapest first:

1. Leave `renderWrapper: false` (the default) and write it down as a constraint. Zero cost.
2. Replace the regex with a DOM/depth-aware serialiser, or better: make `DisputeItemsBlock` render a
   non-`div` element (e.g. `<section data-dispute-block>`) so the regex can key on a tag no other node
   emits. Small cost, removes the class of bug.
3. Drop the comment-marker format and serialise the block as `<div data-dispute-block>` in storage too,
   letting `hydrateTemplate` parse HTML rather than string-scan. Larger change; out of scope here.

One unrelated observation while testing: `DisputeItemsBlock.renderHTML` emits
`border-left: 2px solid var(--mantine-color-action-6)`, and the CSSOM expands that into
`border-left-width/style/color: var(--mantine-color-action-6)` — i.e. the shorthand with a `var()` is
mis-expanded and the border is not rendered as written. Cosmetic, editor-only, but visible in the
`getHTML()` output above. **[V]**

---

## 4. Editing UI and toolbar cost

**`@mantine/tiptap@8.3.10` ships no table or image controls.** Its `RichTextEditor` compound component
exposes 30 controls — `Bold`, `Italic`, `Underline`, `Strikethrough`, `ClearFormatting`, `H1`–`H6`,
`Blockquote`, `BulletList`, `OrderedList`, `Link`, `Unlink`, `AlignLeft/Right/Center/Justify`,
`Subscript`, `Superscript`, `Code`, `CodeBlock`, `Highlight`, `Hr`, `UnsetColor`, `Undo`, `Redo`,
`TaskList`, `TaskListSink`, `TaskListLift`, `ColorPicker`, `Color`, `SourceCode` — and none is
table- or image-related. **[V]** (from `package/lib/RichTextEditorControl/controls.d.ts` and
`RichTextEditor.d.ts` of the published tarball.)

It *does* export the generic `RichTextEditor.Control` primitive, which is the escape hatch —
`TiptapEditor.tsx` already hand-builds `FontFamilyControl`/`FontSizeControl`/`LineHeightControl` on
`useRichTextEditorContext()`, so the pattern exists. **[V]**

Commands the Table extension provides (`extension-table/src/table/table.ts`) **[D]**:

`insertTable`, `addColumnBefore`, `addColumnAfter`, `deleteColumn`, `addRowBefore`, `addRowAfter`,
`deleteRow`, `deleteTable`, `mergeCells`, `splitCell`, `toggleHeaderColumn`, `toggleHeaderRow`,
`toggleHeaderCell`, `mergeOrSplit`, `setCellAttribute`, `goToNextCell`, `goToPreviousCell`, `fixTables`,
`setCellSelection`.

A minimum viable table UI is ~9 of these: insert table, add/delete row, add/delete column, merge/split
(`mergeOrSplit` collapses two into one), toggle header row, delete table. The toolbar at
`TiptapEditor.tsx:211-250` already has **seven** `ControlsGroup`s (font trio, marks×5, H1–H3, lists×2,
link×2, align×3, undo/redo) = 18 controls plus 3 selects. **Nine more buttons is not viable — this has to
be one `Menu`/`Popover` control** ("Table ▾") plus, ideally, a bubble menu that only appears when the
cursor is inside a table (`editor.isActive('table')`). Image needs exactly one more control (insert), so
the realistic toolbar delta is **+2 controls in 1 new group**, not +10.

Keyboard shortcuts come for free and cost no toolbar: `Tab`/`Shift-Tab` move between cells (and `Tab` in
the last cell adds a row), `Backspace`/`Delete` (and their `Mod-` variants) delete the table when all
cells are selected (`addKeyboardShortcuts` in `table.ts`). **[D]** Note `Tab` is currently free in this
editor; the table extension claims it whenever the cursor is inside a table.

**Required CSS.** `prosemirror-tables` ships `style/tables.css`, which sets
`.ProseMirror table { border-collapse: collapse; table-layout: fixed; width: 100%; }`,
`.ProseMirror .tableWrapper { overflow-x: auto }`, the `.column-resize-handle`, and the `.selectedCell`
overlay that makes multi-cell selection visible. **[D]** Without it, cell selection is invisible and
merge/split are unusable. Tiptap's table docs do not ship CSS themselves — the styling is the
integrator's job.

**Resizing.** `resizable` defaults to `false`. Turning it on registers the `columnResizing` plugin and its
own NodeView. It writes `colwidth` on cells, which does round-trip (§2b D) — but see §5, the PDF
sanitiser throws those widths away.

---

## 5. How `Image` expects `src`, and what that costs downstream

Tiptap is explicit: *"This extension is only responsible for displaying images. It doesn't upload images
to your server, for that you can integrate the FileHandler extension."* — tiptap.dev, Image extension
docs. **[D]**

So `src` is whatever string you put in it. The command signature is
`setImage({ src, alt?, title?, width?, height? })` (`extension-image/src/image.ts`). **[D]** Three
options:

1. **Remote URL** — `setImage({ src: 'https://…' })`. Cheap in payload, requires image hosting (Convex
   file storage would do) and requires Browserless to be able to fetch the URL at render time.
2. **Data URI** — requires `allowBase64: true`, otherwise silently dropped on parse **[V][D]**. Self-
   contained, no hosting, but see the arithmetic below.
3. **Upload handler** — `@tiptap/extension-file-handler` (MIT, 3.29.2) gives `onDrop`/`onPaste` hooks; you
   upload, then call `setImage` with the returned URL. It is glue, not storage. **[D]**

**The 500KB ceiling makes option 2 marginal.** `MAX_HTML_BYTES = 500_000` (`convex/pdf.ts:8`), measured
on the UTF-8 length of the whole HTML payload. Base64 inflates by 4/3: **[V]**

| Original image | Base64 bytes | % of the 500KB ceiling |
|---|---|---|
| 50 KB | ~68,000 | 13.7% |
| 100 KB | ~137,000 | 27.3% |
| 200 KB | ~273,000 | 54.6% |
| 400 KB | ~546,000 | **109.2% — hard fail** |

A single 400KB scan blows the ceiling on its own. Two 200KB logos leave nothing for the letter. Data URIs
are also stored in `letterVersions.draftContent`, so they inflate every version row.

**And today, the PDF path deletes images regardless of which option is chosen.** Running the actual
`convex/pdf.ts` filter over real Tiptap output: **[V]**

```
tiptap getHTML   <p>x</p><img src="https://example.com/logo.png" alt="Logo" width="120" height="60">
after sanitize   <p>x</p>

tiptap getHTML   <p>x</p><img src="data:image/png;base64,iVBORw0…" alt="dot">
after sanitize   <p>x</p>
```

`img` is absent from `ALLOWED_TAGS` (`convex/pdf.ts:10`) and `stripIgnoreTag: true` removes the tag; being
void, nothing remains.

**Tables also degrade through the sanitiser:** **[V]**

```
tiptap getHTML   <table style="width: 450px;"><colgroup><col style="width: 150px;"><col style="width: 300px;"></colgroup><tbody><tr><td colspan="1" rowspan="1" colwidth="150"><p>a</p></td>…
after sanitize   <table><tbody><tr><td colspan="1" rowspan="1"><p>a</p></td><td colspan="1" rowspan="1"><p>b</p></td></tr></tbody></table>
```

`colgroup`/`col` stripped, `table style` stripped, `colwidth` stripped (not in `td`'s allow-list). Cell
`text-align` **does** survive, because it is in `SAFE_CSS_PROPERTIES`. **[V]**
And `LETTER_CSS` (`convex/constants.ts:169-178`) declares only `body`, `p`, `h1,h2,h3` — **no table rules
whatsoever**, so Browserless renders the table with Chrome's UA defaults: separated borders, no visible
grid lines, `auto` layout. A "surviving" table will still look wrong in the PDF.

Concrete downstream change list, if tables and images ship:

- `convex/pdf.ts:10` — add `img`, `colgroup`, `col`, and probably `caption`.
- `convex/pdf.ts:12-24` — add `img: ['src','alt','title','width','height']`, `col: ['style','width']`,
  `table: ['style']`, and add `colwidth` to `td`/`th`.
- `convex/pdf.ts:26-31` — add `width`, `min-width` to `SAFE_CSS_PROPERTIES` if column widths should hold.
- `convex/pdf.ts` — decide whether `src` may be a `data:` URI (the `xss` library's default `safeAttrValue`
  does not block `data:` on `img`, but this should be an explicit allow, not an accident) and whether
  remote hosts are restricted.
- `convex/constants.ts:169` `LETTER_CSS` — add `table { border-collapse: collapse } td, th { border: 1px solid #000; padding: 4px }`
  or whatever the letter house style is.
- `convex/pdf.ts:8` `MAX_HTML_BYTES` — revisit if data URIs are allowed.

---

## Open questions / what this does not settle

- **Does the DOCX importer emit data URIs or separate image parts?** This determines whether
  `allowBase64: true` is mandatory or whether images can be uploaded to storage and referenced by URL.
  Unresolved here; feeds the image-storage grilling ticket.
- **Where do images live?** Convex file storage vs data URI vs an external CDN is a decision, not a
  finding. The 500KB arithmetic argues against data URIs but does not settle it — image downscaling on
  import could keep typical logos under 50KB.
- **Can Browserless fetch our image URLs?** If images live behind a Convex signed URL, the headless Chrome
  render must be able to resolve them at PDF time, and the URL must not expire between publish and render.
  Untested.
- **Real-world DOCX table fidelity.** All test inputs here are hand-written HTML. What a DOCX→HTML
  converter actually emits (merged cells with `gridSpan`, nested tables used for layout, `width` in
  points/twips/percent) is unmeasured, and §2b D shows only pixel widths are read. This should be
  re-measured against actual client letters before committing to "tables survive import".
- **Whether losing cell borders/shading is acceptable.** §2b C shows cell `background-color` and `border`
  are unrecoverable without custom Tiptap attributes. If real letters use shaded header rows, that is
  either custom-attribute work or a documented loss. Not decided.
- **`<thead>` loss.** Tiptap renders all rows into `<tbody>`. Whether that matters for the PDF (page-break
  header repetition via `thead { display: table-header-group }`) is unexamined — for multi-page tables it
  probably does.
- **Whether `resizable: true` is worth it** given the sanitiser currently discards `colwidth`.
- **The happy-dom caveat.** `style` attribute normalisation was measured under happy-dom, not Chrome.
  Structure and attribute preservation are DOM-independent and stand; exact `style` string formatting in
  the real editor may differ cosmetically.
- **Nothing here was installed into the repo.** `package.json` is deliberately unchanged — the
  experiment ran in a throwaway scratch project. Installing for real means adding
  `@tiptap/extension-table` and `@tiptap/extension-image` at the exact `@tiptap/core` version.

---

## Appendix: reproduction

Throwaway project, not committed:

```bash
mkdir tiptap-exp && cd tiptap-exp && npm init -y
npm install @tiptap/core@3.29.2 @tiptap/pm@3.29.2 @tiptap/html@3.29.2 \
            @tiptap/starter-kit@3.29.2 @tiptap/extension-table@3.29.2 \
            @tiptap/extension-image@3.29.2 @tiptap/extension-link@3.29.2 \
            @tiptap/extension-text-align@3.29.2 @tiptap/extension-text-style@3.29.2 \
            @tiptap/extension-font-family@3.29.2 happy-dom xss@^1.0.15
```

Harness shape (full scripts were `roundtrip.mjs` and `stage2.mjs`):

```js
import { generateHTML, generateJSON } from '@tiptap/html'
// CURRENT = verbatim copy of TiptapEditor.tsx:165-189 (StarterKit, Link, TextAlign,
//           TextStyle, FontFamily, FontSize, LineHeight, DisputeItemsBlock)
// WITH    = [...CURRENT, TableKit, Image]
const out = generateHTML(generateJSON(html, exts), exts)   // === editor.getHTML()

// dispute-block round trip:
const stored2 = serializeDisputeBlocks(
  generateHTML(generateJSON(deserializeDisputeBlocks(stored), exts), exts)
)

// sanitiser: FilterXSS constructed from the exact ALLOWED_TAGS / ALLOWED_ATTR_MAP /
// SAFE_CSS_PROPERTIES / onTagAttr of convex/pdf.ts:10-55, applied to `out`.
```

`DisputeItemsBlock`, `serializeDisputeBlocks` and `deserializeDisputeBlocks` were copied verbatim from
`src/components/TiptapEditor/extensions/DisputeItemsBlock.ts`; the sanitiser was copied verbatim from
`convex/pdf.ts`.

### Primary sources cited

- `https://tiptap.dev/docs/editor/extensions/nodes/table` — options, command list.
- `https://tiptap.dev/docs/editor/extensions/nodes/image` — options, `setImage`, the "doesn't upload
  images" statement.
- `https://github.com/ueberdosis/tiptap/blob/main/LICENSE.md` — MIT, Tiptap GmbH 2025.
- Published package sources (`node_modules/@tiptap/extension-table/src/**`,
  `@tiptap/extension-image/src/image.ts`, `@tiptap/core/src/Editor.ts`,
  `@tiptap/core/src/helpers/getHTMLFromFragment.ts`, `@tiptap/html/src/*`), which ship in the npm tarballs.
- `prosemirror-tables@1.8.5` `style/tables.css` (shipped in the tarball).
- npm registry metadata via `npm view`.
- `@mantine/tiptap@8.3.10` tarball type declarations.
- This repo: `src/components/TiptapEditor/TiptapEditor.tsx`,
  `src/components/TiptapEditor/extensions/DisputeItemsBlock.ts`, `src/lib/hydrateTemplate.ts`,
  `convex/pdf.ts`, `convex/constants.ts`, `convex/schema.ts`, `package.json`.
