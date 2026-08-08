# Does Browserless actually support Puppeteer header/footer templates?

Research for [#43](https://github.com/acobbina717/ghost-writer/issues/43), spun out of
[#42](https://github.com/acobbina717/ghost-writer/issues/42).

Date of research: 2026-08-07.

## How to read this document

Every claim is tagged:

- **VERIFIED** — read directly out of a primary source (Chromium source, Browserless source,
  Puppeteer source/docs, CDP protocol definition) or observed directly from a live HTTP probe.
  The source is cited inline.
- **INFERRED** — follows from a primary source by a short, stated chain of reasoning, but is not
  itself written down anywhere. Treat as a strong prior, not a fact.
- **UNKNOWN** — could not be settled from primary sources. Each one names the concrete experiment
  that would settle it.
- **THIRD-PARTY** — supported only by a blog post, StackOverflow answer or GitHub issue thread.
  Not promoted to fact, even where it is widely repeated.

### Standing caveat on Chromium version

All Chromium claims below were read from `lkgr` (last known good revision) of `chromium/src` as of
the research date. **The Browserless fleet runs some pinned, older Chromium.** Several behaviours
in this area have demonstrably changed across Chromium versions (see Q6). Where the exact version
matters, that is called out. Nothing here should be treated as verified *for the fleet we call*
until the smoke test in "Experiments that would settle the rest" has been run.

## Sources used

Primary:

- Browserless server source, `browserless/browserless` on GitHub:
  - `src/shared/pdf.http.ts` — the PDF route implementation and its body schema
  - `src/routes/chrome/http/pdf.post.ts`, `src/routes/chromium/http/pdf.post.ts` — route registration
  - `src/http.ts` — the `HTTPRoutes` path enum
- Browserless docs: [PDF API](https://docs.browserless.io/rest-apis/pdf-api),
  [Connection URLs and Endpoints](https://docs.browserless.io/overview/connection-urls),
  [MIGRATION-2.0.md](https://github.com/browserless/browserless/blob/main/MIGRATION-2.0.md)
- Puppeteer: [`PDFOptions`](https://pptr.dev/api/puppeteer.pdfoptions) and
  `packages/puppeteer-core/src/common/PDFOptions.ts`
- Chrome DevTools Protocol: [`Page.printToPDF`](https://chromedevtools.github.io/devtools-protocol/tot/Page/#method-printToPDF)
- Chromium source:
  - [`components/printing/resources/print_header_footer_template_page.html`](https://chromium.googlesource.com/chromium/src/+/lkgr/components/printing/resources/print_header_footer_template_page.html)
    — **the single most load-bearing source in this document**
  - [`components/printing/renderer/print_render_frame_helper.cc`](https://chromium.googlesource.com/chromium/src/+/lkgr/components/printing/renderer/print_render_frame_helper.cc)
  - [`third_party/blink/public/web/web_print_params.h`](https://chromium.googlesource.com/chromium/src/+/lkgr/third_party/blink/public/web/web_print_params.h)
  - [`ui/webui/resources/css/text_defaults.css`](https://chromium.googlesource.com/chromium/src/+/lkgr/ui/webui/resources/css/text_defaults.css)

Live probes: unauthenticated / bogus-token HTTP requests to `chrome.browserless.io` and
`production-sfo.browserless.io`. No corpus material was used anywhere in this research.

---

## Q1 — Does the endpoint we call accept `displayHeaderFooter` / `headerTemplate` / `footerTemplate`? (load-bearing)

### Short answer

**Yes. VERIFIED.** And the v1/v2 framing in the ticket is largely a false alarm: the `options`
object on the Browserless PDF route is *typed as Puppeteer's `PDFOptions`* and is passed
through to Puppeteer untouched. There is no allow-list to get past.

### The evidence

Browserless's PDF route body schema (`src/shared/pdf.http.ts`) declares:

```ts
export interface BodySchema {
  // ...
  html?: Parameters<Page['setContent']>[0];
  options?: Parameters<Page['pdf']>[0] & {
    fullPage?: boolean;
  };
  // ...
}
```

**VERIFIED**: `options` is literally `Parameters<Page['pdf']>[0]` — Puppeteer's `PDFOptions` —
plus one Browserless-only extra (`fullPage`). Since `PDFOptions` includes `displayHeaderFooter`,
`headerTemplate` and `footerTemplate` ([pptr.dev](https://pptr.dev/api/puppeteer.pdfoptions),
confirmed against `PDFOptions.ts`), those three fields are part of the accepted schema by
construction.

The same file then does, at the end of the handler:

```ts
const pdfStream = await page.createPDFStream(options);
```

**VERIFIED**: the entire `options` object is handed straight to Puppeteer. Browserless does not
rewrite, filter or default any PDF option other than `fullPage` (which it converts into
`options.height`, and which it rejects if combined with `height` or `format`).

The Browserless [PDF API docs](https://docs.browserless.io/rest-apis/pdf-api) independently list
`displayHeaderFooter`, `headerTemplate` and `footerTemplate` among supported options, and state
that "Browserless's `/pdf` API uses Puppeteer under the hood."

**VERIFIED**: the `html` payload goes through `page.setContent(...)`, not `page.goto`. Relevant
to Q5 because it means the document's base URL is the blank page's, which affects relative URLs
in the *page* (not the templates — templates live in a different document entirely, see Q2).

### The v1/v2 question, and where the ticket's premise is wrong

The ticket assumes v2 lives at `/chrome/pdf` with a "different request schema". That is not what
the source says.

Route registration (`src/routes/chromium/http/pdf.post.ts`):

```ts
path = [HTTPRoutes.chromiumPdf, HTTPRoutes.pdf];
```

and (`src/routes/chrome/http/pdf.post.ts`):

```ts
export default class ChromePDFPostRoute extends PDF {
  browser = ChromeCDP;
  path = [HTTPRoutes.chromePdf];
}
```

with, from `src/http.ts`:

```
chromePdf   = '/chrome/pdf?(/)'
chromiumPdf = '/chromium/pdf?(/)'
edgePdf     = '/edge/pdf?(/)'
pdf         = '/pdf?(/)'
```

**VERIFIED**: on Browserless v2, `/pdf`, `/chromium/pdf`, `/chrome/pdf` and `/edge/pdf` all exist
simultaneously. `/pdf` and `/chromium/pdf` are the *same route class* (bundled Chromium);
`/chrome/pdf` is a one-line subclass that swaps the browser to stock Chrome and **inherits the
identical `BodySchema`**. There is no "different request schema" for v2 — bare `/pdf` is a
first-class v2 path, and the browser-prefixed variants differ only in which browser binary runs.

The browser-prefix requirement described in Browserless's migration material applies to
**WebSocket and BrowserQL paths** (`/chrome`, `/chromium/playwright`, `/firefox/playwright`,
`/chrome/bql`, …). The current [Connection URLs](https://docs.browserless.io/overview/connection-urls)
page documents REST paths as `/screenshot`, `/pdf`, `/content` — **unprefixed**. **VERIFIED.**

### Is `chrome.browserless.io` deprecated?

This is the genuinely murky part, and the answer is *not* the simple "v1 legacy host" story.

**VERIFIED from docs**: the current Connection URLs page lists `chrome.browserless.io` as the
default **private / dedicated fleet** hostname (alongside `chrome-us-west`, `chrome-us-east`,
`chrome-eu-uk`, `chrome-eu-ams`), while the **shared** fleet hostnames are
`production-sfo.browserless.io`, `production-lon.browserless.io`, `production-ams.browserless.io`.
So `chrome.browserless.io` is a live, currently-documented hostname — it was repurposed, not
retired. It is also true that it was the v1 hosted hostname.

**VERIFIED from live probes** (run on the research date, no valid key used):

| Request | `chrome.browserless.io` | `production-sfo.browserless.io` |
|---|---|---|
| DNS A record | `159.89.220.85` | `159.89.220.85` (same IP) |
| `POST /pdf` (no auth) | `502` | `401`, `Server: browserless` |
| `POST /pdf?token=bogus` | `401` — body: `Please sign-up for an account at https://browserless.io/` | `401` — body: `Invalid API key. Please check your API key and try again. (requestId: …)` |
| `POST /chrome/pdf?token=bogus` | `502` (no token) | `401` |
| `GET /` | `502` | — |

**INFERRED**: the two hostnames terminate on the same edge (same IP, same `Server: browserless`
header) but route to different backends — the distinct 401 bodies prove that. The
`Please sign-up for an account` body is the legacy/unrouted-fleet response; `production-sfo`
returns the modern structured error with a `requestId`.

**INFERRED**: the `502` from `chrome.browserless.io` when *no* token is supplied is what you get
when the private-fleet router has no fleet to route to. It is not evidence that the path is gone.

**UNKNOWN**: whether `chrome.browserless.io` still serves a **v1** server (old schema, silently
ignoring unknown params) or a **v2** server for dedicated customers. Both are consistent with the
probes. This matters because on a v1 server, unknown options were silently ignored — a v1 backend
would accept `displayHeaderFooter` in the request and could conceivably drop it, which is exactly
the failure mode #42 must not walk into.

**UNKNOWN**: whether there is a published sunset date for the v1 hosted service. None was found in
Browserless's docs, migration guide or changelog. The v1 documentation carries a "no longer
actively supported" banner — a support statement, not a shutdown date.

### A second, separate problem this research turned up: our auth header

`convex/pdf.ts` authenticates with `Authorization: Bearer ${apiKey}`. Browserless's documented
mechanism throughout the REST docs is the `?token=` query parameter.

**VERIFIED from live probes**: sending `Authorization: Bearer <anything>` with a JSON body to
either host returns `HTTP 500` from `openresty` (an edge error page, not a Browserless JSON
error), on both `chrome.browserless.io/pdf` and `production-sfo.browserless.io/pdf`. Sending no
`Authorization` header at all returns a clean `401` from Browserless itself.

**INFERRED**: the `Authorization` header is not part of the supported auth path and something at
the edge chokes on it. This is not a header/footer issue, but it is the highest-severity thing
found in this research and should be checked before #42 does anything else — if this reproduces
with a real key, the PDF path is broken today for reasons unrelated to headers and footers.

**UNKNOWN**: whether a *valid* Bearer key behaves differently. Cannot be tested without a key.
See experiment E0.

### Consequence for #42

#42's Puppeteer approach does **not** die. `displayHeaderFooter` / `headerTemplate` /
`footerTemplate` are accepted by the endpoint schema and forwarded verbatim to `page.pdf()`. The
open risks are the hostname/generation question and the auth-header question above, both of which
are settled by one authenticated smoke test.

---

## Q2 — Does the template inherit the page's `<style>` block? What are the defaults?

### Does it inherit page styles? No. VERIFIED, and more strongly than "it doesn't inherit".

Chromium renders headers and footers in a **completely separate `WebView`**, constructed fresh per
print job (`print_render_frame_helper.cc`, `class HeaderAndFooterContext`):

```cpp
static blink::WebView* CreateWebView(const blink::WebLocalFrame& source_frame) {
  auto* view = blink::WebView::Create(/* … */);
  view->GetSettings()->SetJavaScriptEnabled(true);
  return view;
}
```

Into that view it writes Chromium's own bundled template document
(`print_header_footer_template_page.html`), then injects our template as `innerHTML`:

```cpp
base::Value html(ui::ResourceBundle::GetSharedInstance().LoadDataResourceString(
    IDR_PRINT_HEADER_FOOTER_TEMPLATE_PAGE));
// Load page with script to avoid async operations.
ExecuteScript(&frame, "document.open(); document.write(", html, "); document.close();");
// …
ExecuteScript(&frame, "setupHeaderFooterTemplate(", options, ");");
```

and in the template page's own script:

```js
header.innerHTML = options['headerTemplate'] || `…default…`;
footer.innerHTML = options['footerTemplate'] || `…default…`;
```

**VERIFIED**: the templates are `innerHTML` fragments inside a different document, in a different
`WebView`, with a different (Chromium-bundled) stylesheet. Our page's `<style>` block, our
`@font-face` rules and our CSS custom properties are simply not present. **The #42 assertion that
all styling must be inline (or in a `<style>` tag *inside the template string*) is correct.**
Note the nuance: a `<style>` element inside the template string *will* apply, because `innerHTML`
inserts real `<style>` elements which do take effect — only `<script>` is inert (see Q5).

### What are the defaults? Our "~10px" assertion is NOT supported.

The bundled template document's stylesheet, verbatim from Chromium source:

```css
body { display: flex; flex-direction: column; margin: 0; }
#header, #footer { display: flex; flex: none; }
#header { align-items: flex-start; padding-top: 15pt; }
#footer { align-items: flex-end;   padding-bottom: 15pt; }
#content { flex: auto; }
.left   { flex: none; padding-left: 24pt; padding-right: 6pt; }
.center { flex: auto; padding-left: 24pt; padding-right: 24pt; text-align: center; }
.right  { flex: none; padding-left: 6pt;  padding-right: 24pt; }
.grow   { flex: auto; }
.text   { font-size: 8pt; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
```

plus `<link rel="stylesheet" href="chrome://resources/css/text_defaults.css">`.

**VERIFIED — defaults that unconditionally apply to our template:**

- `#header` is `display: flex` with `align-items: flex-start` and **`padding-top: 15pt`**.
- `#footer` is `display: flex` with `align-items: flex-end` and **`padding-bottom: 15pt`**.
  This 15pt (≈ 0.208in ≈ 20 CSS px) padding is *inside* the reserved margin and is not removable
  by styling our own template's outermost element — it is on the container Chromium owns.
  (This is the root cause behind [puppeteer#3672](https://github.com/puppeteer/puppeteer/issues/3672),
  "Default margins for header and footer are already added" — the issue thread is THIRD-PARTY, but
  the mechanism is VERIFIED here from source.)
- `body { margin: 0 }` — no body margin.
- Our template's root element becomes a **flex item** of `#header` / `#footer`. It will not fill
  the width unless we give it `width: 100%` or `flex: auto`. This is a real gotcha for a
  letterhead-style header.
- `.left` / `.center` / `.right` / `.grow` / `.text` are available for us to use, but only apply
  if we opt in by using those class names.

**VERIFIED — the `8pt` default is conditional, not universal.** `font-size: 8pt` lives on `.text`.
It applies **only** to elements we explicitly give `class="text"`. Chromium's own default header
and footer markup uses `class='… text …'`; our template will not, unless we write it.

**UNKNOWN — the actual default font size for a template with no font-size set.** If no `.text`
class is used, the font size comes from `body { font-size: $i18n{fontsize} }` in
`text_defaults.css`. That file is a template processed by a C++ data source, and its own header
comment warns: *"This file is dynamically processed by a C++ data source handler … Otherwise its
placeholders won't be expanded."* The header/footer document is written via `document.write` into
a bare `WebView` — **INFERRED**: `chrome://resources/…` very likely does not resolve in that
context, in which case neither `font-family` nor `font-size` is set and the UA default (16px)
applies. That would explain the cluster of "header font is *bigger* than I specified" reports
([puppeteer#9481](https://github.com/puppeteer/puppeteer/issues/9481),
[#7880](https://github.com/puppeteer/puppeteer/issues/7880),
[#7835](https://github.com/puppeteer/puppeteer/issues/7835) — all THIRD-PARTY).

**The widely-repeated claim that the default is `font-size: 0` is NOT supported by Chromium
source.** No `font-size: 0` appears anywhere in the template document. Treat it as THIRD-PARTY
folklore. The practical advice it produces — always set an explicit font-size — is nonetheless
correct, for the different reason above.

**#42 should therefore drop the "~10px default" claim entirely and instead mandate an explicit
`font-size` on the template's outermost element.** That makes the default moot, which is the only
robust position given the UNKNOWN above.

**VERIFIED — colour and `-webkit-print-color-adjust`.** Neither is set anywhere in the bundled
template stylesheet. Colour therefore defaults to the UA default (black). See Q6 for background
printing, which is the real constraint.

---

## Q3 — What is the exact clipping rule?

The relationship is exact and readable from source. **VERIFIED.**

In `print_render_frame_helper.cc`, `PrintHeaderAndFooter` passes the page layout in
**CSS pixels** (1/96 inch):

```cpp
mojom::PageSizeMarginsPtr page_layout_in_css_pixels =
    ConvertedPageSizeMargins(page_layout_in_device_pixels, GetDPI(params), kPixelsPerInch);
// …
PrintHeaderAndFooter(canvas, *header_footer_frame, page_index, page_count,
                     *frame, *page_layout_in_css_pixels, params);
```

and the template page's script consumes them as:

```js
body.style.width  = `${options.width}px`;
body.style.height = `${options.height}px`;
header.style.height = `${options.topMargin}px`;
footer.style.height = `${options.bottomMargin}px`;
```

### The rules, precisely

1. **Reserved margin == template box height, exactly. VERIFIED.**
   `#header`'s height is set to `margin.top` and `#footer`'s to `margin.bottom`, converted to CSS
   pixels. Our current `margin: { top: '1in', bottom: '1in' }` gives the header a box of exactly
   **96 CSS px tall**, of which the top **15pt (20px)** is Chromium's own padding — leaving
   **~76 px of usable header height**. Symmetrically for the footer.

2. **CSS px in a template means 1/96 inch on paper. VERIFIED.** The layout is handed over in CSS
   pixels and the printed page is `WebPrintParams(page_size)` with
   `print_scaling_option = kSourceSize` and `printer_dpi = 72` defaulting in
   `web_print_params.h`, whose comment states margins are "in CSS pixels (a CSS pixel is 1/96 of
   an inch)". So `font-size: 12px` in a template is 12/96 in on paper — the same physical size as
   `12px` in the body. **Caveat: this is the current source.** The historical "template px don't
   match page px" reports suggest older Chromium did this differently; see Q6.

3. **Overflow is clipped, never pushed, never scaled. VERIFIED**, from an explicit source comment:

   ```cpp
   // Avoid fragmentation. Everything (header + footer) should fit on one
   // page. Anything that partially overflows the page should be clipped rather
   // than pushed to a next page that is never to be seen. This may happen for
   // custom headers and (especially) footers.
   webkit_params.use_paginated_layout = false;
   ```

   So: content taller than the reserved margin is silently truncated. No scaling, no reflow, no
   spill onto the page body, no error.

4. **There is a *second*, separate hiding mechanism, and it only fires for `class="text"`.
   VERIFIED.** The template page runs:

   ```js
   for (const element of document.querySelectorAll(`.text`)) {
     // …
     if (elementIntersects(element, topMargin, bottomMargin, leftMargin, rightMargin)) {
       element.style.visibility = 'hidden';
     }
   }
   ```

   Any element carrying `class="text"` whose box (minus its own padding) intersects the *content*
   rectangle is set to `visibility: hidden` — it vanishes **entirely**, not partially. This is the
   real "header silently blank" trap. Because the selector is `.text`, **an element without
   `class="text"` is never hidden by this rule** and instead falls under the plain clipping in (3).

   **Practical guidance for #42: do not put `class="text"` on our template's outermost element.**
   Doing so converts a graceful bottom-clip into an all-or-nothing disappearance.

5. **Left/right margins clip too. VERIFIED.** `leftMargin` / `rightMargin` participate in
   `elementIntersects`, and `.left` / `.right` / `.center` carry 24pt/6pt paddings. A full-bleed
   header wider than the content box will be affected.

### Margin ruling implication for #42

**INFERRED**: with `margin.top: '1in'` the usable header band is ~76 CSS px (0.79in). A single
line at 11px plus leading fits comfortably; a two- or three-line letterhead block does not, and
will be clipped without warning. If #42 wants a multi-line running header, `margin.top` must grow
to accommodate content height **plus 20px of Chromium padding** — and growing `margin.top` shrinks
the body content area, which changes pagination and therefore `totalPages`.

---

## Q4 — Which substitution classes are supported, and are they exact?

**VERIFIED — the complete set is exactly five**, read straight from the template page's script:

```js
for (const cssClass of ['date', 'title', 'url', 'pageNumber', 'totalPages']) {
  for (const element of document.querySelectorAll(`.${cssClass}`)) {
    element.textContent = options[cssClass];
  }
}
```

`date`, `title`, `url`, `pageNumber`, `totalPages`. This matches both the
[CDP `Page.printToPDF`](https://chromedevtools.github.io/devtools-protocol/tot/Page/#method-printToPDF)
description and Puppeteer's `PDFOptions.ts` JSDoc verbatim. There are no undocumented extras.

The values injected, from `PrintHeaderAndFooter`:

```cpp
options.Set("pageNumber", base::checked_cast<int>(page_index + 1));
options.Set("totalPages", base::checked_cast<int>(total_pages));
options.Set("url", params.url);
std::u16string title = source_frame.GetDocument().Title().Utf16();
options.Set("title", title.empty() ? params.title : title);
options.Set(kSettingHeaderFooterDate, base::Time::Now().InMillisecondsFSinceUnixEpoch());
```

### Caveats — all VERIFIED from the same two files

1. **`pageNumber` is 1-based.** `page_index + 1`. Good — matches Word's `PAGE` field.
2. **Substitution is `textContent`, not `innerHTML`.** Anything already inside a `.pageNumber`
   element is destroyed. `<span class="pageNumber">Page </span>` does *not* render "Page 3"; it
   renders "3". Static text must live in a sibling node.
3. **`querySelectorAll` — every matching element is filled.** Multiple `.pageNumber` spans all get
   the number. No "first one wins" behaviour.
4. **The class is a plain CSS class**, so `class="pageNumber text right"` works and combines with
   the built-in helpers — but see the Q3 warning about `.text` and the disappearance rule.
5. **`date` is locale- and timezone-formatted at render time**, via
   `new Intl.DateTimeFormat(navigator.languages[0].split('@')[0], {dateStyle:'short', timeStyle:'short'})`
   — i.e. it includes a **time**, and its format depends on the container's locale. **INFERRED**:
   on a Browserless Linux container this is very likely `en-US` short date + time in UTC, which is
   almost certainly *not* what a letter wants. #42 should render its own date into the template
   string rather than using `class="date"`.
6. **`url` is the document location.** For our `html`-payload path (`page.setContent`), **INFERRED**:
   this is `about:blank`, which we would not want printed. Since we supply both templates (see 7),
   it will not appear unless we ask for it.
7. **If we supply only one template, Chromium fills in its own default for the other. VERIFIED:**

   ```js
   header.innerHTML = options['headerTemplate'] || `
     <div id=-internal-print-header class='date text left'></div>
     <div id=-internal-print-header class='title text center'></div>`;
   footer.innerHTML = options['footerTemplate'] || `
     <div id=-internal-print-footer class='url text left grow'></div>
     <div id=-internal-print-page-number class='text right'>
       <span class='pageNumber' …></span>/<span class='totalPages' …></span>
     </div>`;
   ```

   So passing `headerTemplate` alone yields Chromium's default footer (document URL on the left,
   `n/total` on the right). **This confirms the mechanism behind
   [puppeteer#10623](https://github.com/puppeteer/puppeteer/issues/10623) (THIRD-PARTY thread,
   VERIFIED mechanism).** #42 must always pass **both** templates; pass `'<span></span>'` for the
   one it does not want. Note the check is a JS truthiness check, so an empty string `''` also
   falls through to the default.

8. **`totalPages` counts pages of the whole document.** **INFERRED**: this makes header/footer
   height and margins circular with pagination — enlarging `margin.top` to fit a header can add a
   page and change `totalPages`. Not a bug, but worth stating in the fidelity contract.

### On `PAGE \* MERGEFORMAT`

**VERIFIED**: `pageNumber` / `totalPages` reproduce Word's `PAGE` and `NUMPAGES` field *values*.
They do not reproduce field *formatting switches*. `\* MERGEFORMAT` preserves the manual character
formatting applied to the field result across updates — there is no equivalent concept here,
because our template styling is static and applies to the injected text unconditionally. Reading
`\* MERGEFORMAT` as "just a page number, styled like its surroundings" is the right translation.

---

## Q5 — What can a template contain?

### Does a `<table>` render?

**INFERRED — yes, with one layout caveat, but this is the weakest-evidenced answer here.** The
template string is assigned via `header.innerHTML = …` into a normal Blink document, so a
`<table>` parses and lays out like any other element. Nothing in Chromium's print path
special-cases table markup.

The caveat: `#header` is `display: flex`, so a top-level `<table>` becomes a flex item. It will be
shrink-to-fit width unless given `width: 100%`, and `align-items: flex-start` (header) /
`flex-end` (footer) governs its cross-axis placement.

**This one deserves a real test rather than reasoning** — it is a direct dependency of #42 and
tables in flex containers have historically had quirks. See experiment E2.

### Are external resources (webfonts, images) fetched?

**INFERRED — no.** Two independent reasons from the same source:

1. The document is created synchronously and printed immediately. The source comment on the
   `document.write` is explicit: *"Load page with script to avoid async operations."*
   `setupHeaderFooterTemplate()` runs, then `frame.PrintBegin()` / `PrintPage()` / `PrintEnd()`
   fire in the same synchronous block. There is no point at which a network fetch could complete.
2. `HeaderAndFooterContext` builds a bare `WebView` with a minimal `HeaderAndFooterClient` that
   implements only `BindToFrame` and `FrameDetached`. No resource-loading plumbing is wired up.

**Consequence for #42: no webfonts in the header/footer. Fonts must be system fonts available in
the Browserless container.** The repo's existing `LETTER_CSS` comment ("Arial is a system font, no
`@import` needed") already assumes this for the body; the same discipline is *mandatory* for
templates, not merely convenient. Images must be `data:` URIs.

This aligns with the reports in [puppeteer#1853](https://github.com/puppeteer/puppeteer/issues/1853)
(THIRD-PARTY) that templates fall back to system fonts.

**UNKNOWN**: whether a `data:` URI image renders. It requires no network, so it should — but the
synchronous-print constraint applies to `data:` decoding too. See experiment E2.

### Are scripts stripped?

**VERIFIED, by HTML specification rather than by Chromium-specific code**: `<script>` elements
inserted via `innerHTML` are created with the "already started" flag such that they never execute.
`header.innerHTML = template` therefore leaves any `<script>` in our template inert. It is not
*stripped* (the element remains in the DOM and would occupy no layout), it simply never runs.

Note the asymmetry: `<style>` elements inserted via `innerHTML` **do** take effect. So a `<style>`
block inside a template string is a legitimate way to style it — contrary to the blanket "must be
inline" advice.

### Is there a size limit?

**UNKNOWN.** No limit appears in Chromium's print path, in Puppeteer's `PDFOptions`, or in
Browserless's `BodySchema`. The practical bounds are (a) the CDP message size for
`Page.printToPDF`, (b) Browserless's own request body limit, and (c) this repo's own
`MAX_HTML_BYTES` check in `convex/pdf.ts`, which currently measures only `args.html` and would
**not** count template bytes. **INFERRED**: templates of the size a letterhead needs (low
kilobytes) are nowhere near any of these. If #42 adds templates, the `MAX_HTML_BYTES` accounting
should be updated to include them for honesty, not because a limit is expected to bite.

---

## Q6 — Known-broken behaviours

### VERIFIED from source

1. **`printBackground: true` does NOT apply inside header/footer templates.**
   In `PrepareFrameAndViewForPrint::EnterPrintModeInternal`, the *page's* view gets:

   ```cpp
   web_view->GetSettings()->SetShouldPrintBackgrounds(params.should_print_backgrounds);
   ```

   `HeaderAndFooterContext::CreateWebView` — which builds the header/footer view — calls **only**
   `view->GetSettings()->SetJavaScriptEnabled(true)`. `SetShouldPrintBackgrounds` is never called
   on it, so it keeps its default of `false`.

   **Consequence: `background-color`, `background-image` and background-painted rules in a header
   or footer template will not print, even though `printBackground: true` is set for the page.**
   This is a concrete, checkable prediction and directly answers the sub-question in the ticket.
   Borders and text colour are unaffected (they are foreground paint). #42 must not use a
   background rule for e.g. a header rule-line; use `border-bottom` instead.

2. **Silently blank header/footer has two distinct causes**, both established above: (a) the
   `.text` + `elementIntersects` → `visibility: hidden` rule (Q3.4), and (b) plain clipping when
   content exceeds the reserved margin, including Chromium's non-removable 15pt padding (Q2/Q3.1).
   Neither produces an error, a warning, or a non-2xx response.

3. **Supplying only one template silently yields Chromium's default for the other** (Q4.7).

### THIRD-PARTY (issue threads — recorded, not promoted to fact)

- [puppeteer#9481](https://github.com/puppeteer/puppeteer/issues/9481),
  [#7880](https://github.com/puppeteer/puppeteer/issues/7880),
  [#7835](https://github.com/puppeteer/puppeteer/issues/7835): header/footer font renders larger
  than the specified `px`, reported as platform-dependent (specifically on Linux Docker images).
  Current Chromium source says the template is laid out in CSS pixels (Q3.2), so if these reports
  are accurate for the fleet's Chromium version, the behaviour has changed at some point. **This
  is exactly the kind of version-dependent claim that must be measured, not assumed.**
- [puppeteer#5663](https://github.com/puppeteer/puppeteer/issues/5663): class substitution
  (`pageNumber` et al.) reported not working on **non-bundled / custom Chromium builds** — the
  template page is a `ResourceBundle` resource (`IDR_PRINT_HEADER_FOOTER_TEMPLATE_PAGE`), so a
  build lacking that resource cannot substitute. Issue was closed as `unconfirmed` /
  `needs-feedback` with no maintainer resolution. **This is the single most dangerous
  THIRD-PARTY item for us**, because Browserless ships its own `ghcr.io/browserless/chromium`
  image. If that build lacks the resource, `pageNumber` renders empty and #42's core requirement
  fails. It is also trivially falsifiable by experiment E1.
- [puppeteer#14055](https://github.com/puppeteer/puppeteer/issues/14055): templates produce nothing
  at all on Firefox. Not applicable to us (we are on a Chromium route), but it confirms this is a
  Chromium-only feature — relevant if anyone ever suggests `/firefox/*`.
- [puppeteer#3672](https://github.com/puppeteer/puppeteer/issues/3672): default margins already
  applied; `margin-top: 0` on the template has no effect. Mechanism VERIFIED above (the 15pt
  padding sits on Chromium's `#header`, not on our element).

### UNKNOWN

- The exact Chromium version behind `chrome.browserless.io` and behind
  `production-sfo.browserless.io`. Everything version-sensitive above hangs on this.
- Whether Browserless's server rejects unrecognised fields inside `options` (as opposed to
  unrecognised top-level body fields). The migration guide states unknown parameters now return
  4xx; the route handler itself does not validate `options`, passing it wholesale to Puppeteer.
  Since our three fields *are* recognised, this is academic for #42 — but it means a typo in an
  option name may fail loudly or silently and we do not know which.
- Margin units other than px/in. Puppeteer accepts unit strings and numbers for `PDFMargin`;
  `'1in'` is what we send today and it demonstrably works. Whether `cm`/`mm`/`pt` round-trip
  cleanly through Browserless's JSON path was not tested.

---

## Experiments that would settle the rest

These are ordered. Each needs a real Browserless key and produces a PDF that can be inspected —
**none of them requires or should use any corpus material.** Use lorem-ipsum body text.

- **E0 — Auth and hostname smoke test (do this first; blocks everything).**
  Send a minimal `{ html, options: { format: 'Letter' } }` to, in order:
  (a) `chrome.browserless.io/pdf` with `Authorization: Bearer <key>` (what we send today),
  (b) the same with `?token=<key>` and no `Authorization` header,
  (c) `production-sfo.browserless.io/pdf?token=<key>`.
  Record status codes and whether a valid PDF comes back. **Settles: whether our current call
  works at all; whether the Bearer header is the problem; which hostname/generation we are on.**

- **E1 — Substitution + blank-header test.**
  Same request plus:
  `displayHeaderFooter: true`,
  `headerTemplate: '<div style="font-size:9px;width:100%;text-align:right;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>'`,
  `footerTemplate: '<span></span>'`,
  and enough body text to force 3 pages.
  **Settles: whether class substitution works on Browserless's Chromium build (the #5663 risk);
  whether templates render at all; whether `pageNumber` is 1-based in practice.** If this returns
  a PDF with "Page 1 of 3", the load-bearing risk in this whole document is closed.

- **E2 — Content and fidelity test.**
  Header template containing: a `<table>` with two cells; a `<style>` block setting a font-size; a
  `data:` URI image; an element with `background-color: #eee`; and a `<script>` that would set
  `document.title` if it ran.
  **Settles: Q5's table question; whether `<style>` inside a template applies; whether `data:`
  images render; whether `printBackground` reaches templates (predicted: no); whether scripts run
  (predicted: no).**

- **E3 — Ruler test for units and clipping.**
  Header template of a single div with a known height (e.g. `height:76px;background:none;
  border-bottom:1px solid #000; font-size:12px`) at `margin.top: '1in'`, then repeat at
  `'0.5in'`, `'1.5in'`.
  Measure the rendered text height and the rule-line position in the output PDF.
  **Settles: Q3.2 (does 1 template px == 1/96 in on the fleet's Chromium, or is the
  older larger-than-specified behaviour in play); Q3.1 (the effective 15pt padding);
  the exact clip threshold.**

- **E4 — `.text` disappearance test.**
  Two headers identical except one carries `class="text"` on its root, both slightly too tall for
  `margin.top`. **Settles: Q3.4 — confirms the all-or-nothing `visibility: hidden` behaviour and
  validates the "never use `class=text` on the root" guidance.**

## Summary table

| # | Question | Verdict | Confidence |
|---|---|---|---|
| 1 | Endpoint accepts `displayHeaderFooter`/`headerTemplate`/`footerTemplate` | **Yes** — `options` is typed as Puppeteer `PDFOptions` and forwarded to `page.createPDFStream` untouched | VERIFIED |
| 1b | v2 request shape / `/chrome/pdf` | Ticket premise wrong — `/pdf`, `/chromium/pdf`, `/chrome/pdf` all exist on v2 with the *same* body schema | VERIFIED |
| 1c | Is `chrome.browserless.io` deprecated? | Repurposed as the private-fleet hostname, still documented; whether it serves v1 or v2 is undetermined; no sunset date published | UNKNOWN |
| 1d | Our `Authorization: Bearer` header | Returns edge `500` with a bogus key on both hosts; `?token=` is the documented mechanism | INFERRED (test as E0) |
| 2 | Template inherits page `<style>`? | **No** — rendered in a separate `WebView` with a separate document | VERIFIED |
| 2b | Default font size ~10px? | **Unsupported.** `8pt` applies only via `class="text"`; the no-class default is likely the 16px UA default. `font-size: 0` folklore is not in the source | UNKNOWN — mandate explicit font-size |
| 2c | Other defaults | `#header` flex + `padding-top:15pt`; `#footer` flex + `padding-bottom:15pt`; `body{margin:0}`; no colour or `print-color-adjust` set | VERIFIED |
| 3 | Clipping rule | Template box height == reserved margin exactly (CSS px); overflow clipped, never scaled or pushed; plus an all-or-nothing `visibility:hidden` for `.text` elements intersecting the content box | VERIFIED |
| 4 | Substitution classes | Exactly `date`, `title`, `url`, `pageNumber`, `totalPages`; `textContent` overwrite; 1-based `pageNumber`; must pass **both** templates or Chromium injects its own default | VERIFIED |
| 5 | `<table>` in a template | Renders, but as a flex item — needs `width:100%` | INFERRED (test as E2) |
| 5b | External resources fetched | **No** — synchronous print, no loader wired. Use system fonts and `data:` URIs | INFERRED |
| 5c | Scripts | Inert (`innerHTML` insertion). `<style>` blocks, by contrast, *do* apply | VERIFIED (per HTML spec) |
| 5d | Size limit | None found in any layer | UNKNOWN |
| 6 | `printBackground` inside templates | **Does not apply** — `SetShouldPrintBackgrounds` is never called on the header/footer `WebView` | VERIFIED |
| 6b | Silently-blank header | Two verified mechanisms (`.text` hiding; margin clipping), both silent | VERIFIED |
| 6c | Class substitution on non-bundled Chromium builds | Reported broken; unconfirmed; directly relevant since Browserless ships its own Chromium image | THIRD-PARTY (test as E1) |
| 6d | Margin units other than px/in | Not tested | UNKNOWN |
