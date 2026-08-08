# #45 — page furniture: E1–E7 artefacts

Rasters and scripts backing the findings written up on
[#45](https://github.com/acobbina717/ghost-writer/issues/45#issuecomment-5223898814).

**Throwaway branch. Not for merge to `main`.** This exists so the issue comment
has something to point at.

All runs hit the real `https://chrome.browserless.io/pdf` endpoint on Chromium
`HeadlessChrome/151.0.0.0`. **Lorem ipsum only — no corpus text was used or
rendered.** The scripts read `BROWSERLESS_API_KEY` from `.env.local` at runtime
and never print or embed it.

## Rasters

Page 1 of each run, via `qlmanage -t`. The source PDFs are **not** committed:
`.gitignore` has a blanket `*.pdf`, which is the safety net behind the
public-repo policy, and narrowing it is not this ticket's call. Re-run a script
to regenerate one.

| file | what it shows |
| --- | --- |
| `e1.png` | E1 — `pageNumber`/`totalPages` substitute on Browserless's Chromium |
| `e2.png` | E2 — fill and colour present, but header/body sources ambiguous |
| `e2b_a.png` | E2b-A — bar in the **template** only. Renders; content-sized |
| `e2b_b.png` | E2b-B — bar in the **body** only (control) |
| `e3.png` | E3 — Paged.js, all zones and counters |
| `e4.png` | E4 — **candidate 1 scoring all six criteria**; clean full-bleed bar |
| `e5_5a.png` | E5a — top margin too small: bar **silently overprints body text** |
| `e5_5b.png` | E5b — `class="text"` did **not** blank the furniture |
| `e5_5c.png` | E5c — Paged.js CDN dead, furniture renders anyway |
| `e6.png` | E6 — **native `@page` margin boxes**, no polyfill, no templates |
| `e7.png` | E7 — native full-bleed: works, but hairline seams + clipped edges |

## Why `e2b_a.png` is worth looking at

An early pixel test scanned for a bar spanning the full page width. The E2b
template div was content-sized, so the test read a rendered bar as *absent* and
appeared to confirm #43's "templates cannot print backgrounds". The raster shows
the bar plainly. **Judge these from the rasters, not from the PDF text layer or
a density heuristic** — the text layer in particular survives intact through
several of the failure modes here (E5a, and white-on-white text).

## Scripts

`e1_page_numbers.py`, `e2_fill_and_colour.py`, `e2b_isolate.py`,
`e3_pagedjs.py`, `e4_template_full.py`, `e5_failure_modes.py`,
`e6_native_atpage.py`, `e7_native_fullbleed.py`.

Each is standalone: `python3 scripts/eN_*.py`. Requires `pypdf`.
`e7_native_fullbleed.py` was originally run inline and is reconstructed here
verbatim.
