"""
#45 / E5 — criterion 6: does each candidate fail loudly, or silently?

Candidates 1 and 3 both pass criteria 1-5, so how they break decides between
them. Three provocations:

  5a  candidate 1, top margin smaller than the header  -> clipped? loud?
  5b  candidate 1, furniture wrapped in class="text"   -> #43's blanking rule
  5c  candidate 3, Paged.js script URL unreachable     -> CDN failure

Each prints the HTTP status and whether the furniture markers survive into
the text layer. A run that returns 200 with the furniture gone is a SILENT
failure, which is the outcome the ticket cares about most.
Lorem ipsum only. Never the corpus.
"""

import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ENV = "/Users/forgi/Desktop/Development/ghost-writer/.env.local"
BAR, GOLD, GREY = "#1A1A1A", "#C9A227", "#808080"
LOREM = ("Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do "
         "eiusmod tempor incididunt ut labore et dolore magna aliqua.")


def load_key():
    for line in open(ENV):
        m = re.match(r'\s*BROWSERLESS_API_KEY\s*=\s*(.*)', line)
        if m:
            return m.group(1).strip().strip('"').strip("'")
    sys.exit("BROWSERLESS_API_KEY not found in .env.local")


KEY = load_key()
FILLER = "\n".join(f"<p>BODY-{i:02d} {LOREM}</p>" for i in range(1, 31))
DOC = (f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>'
       f'body{{font-family:Arial,sans-serif;font-size:12pt;}}</style></head>'
       f'<body>{FILLER}</body></html>')

HEADER = f"""<div style="width:100%; font-size:0;">
  <div style="background-color:{BAR}; color:#FFFFFF; font-size:10pt;
       padding:3mm 15mm; -webkit-print-color-adjust:exact;">MARK-HEAD</div>
</div>"""
FOOTER = f"""<div style="width:100%; font-size:9pt; color:{GREY};
     padding:0 15mm;">MARK-FOOT PAGEMARK <span class="pageNumber"></span>
     of <span class="totalPages"></span></div>"""

# #43's trap: Chromium's built-in print stylesheet hides .text in templates.
HEADER_TEXTCLASS = HEADER.replace('<div style="background-color',
                                  '<div class="text" style="background-color')

PAGEDJS_CSS = f"""
  @page {{ size: A4; margin: 30mm 15mm 25mm 15mm;
    @top-left {{ content: "MARK-HEAD"; background-color: {BAR};
                color:#FFFFFF; font-size:10pt;
                -webkit-print-color-adjust:exact; }}
    @bottom-center {{ content: "MARK-FOOT PAGEMARK " counter(page)
                     " of " counter(pages); color:{GREY}; font-size:9pt; }}
  }}
  body {{ font-family: Arial, sans-serif; font-size: 12pt; }}"""


def pagedjs_doc(src):
    return (f'<!DOCTYPE html><html><head><meta charset="utf-8">'
            f'<script src="{src}"></script><style>{PAGEDJS_CSS}</style>'
            f'</head><body>{FILLER}</body></html>')


RUNS = {
    "5a candidate 1, top margin 8mm (header is taller)": {
        "html": DOC,
        "options": {"format": "A4", "printBackground": True,
                    "displayHeaderFooter": True,
                    "headerTemplate": HEADER, "footerTemplate": FOOTER,
                    "margin": {"top": "8mm", "bottom": "25mm",
                               "left": "15mm", "right": "15mm"}},
    },
    "5b candidate 1, furniture in class=\"text\"": {
        "html": DOC,
        "options": {"format": "A4", "printBackground": True,
                    "displayHeaderFooter": True,
                    "headerTemplate": HEADER_TEXTCLASS,
                    "footerTemplate": FOOTER,
                    "margin": {"top": "30mm", "bottom": "25mm",
                               "left": "15mm", "right": "15mm"}},
    },
    "5c candidate 3, Paged.js CDN unreachable": {
        "html": pagedjs_doc("https://unpkg.invalid/pagedjs/paged.polyfill.js"),
        "options": {"format": "A4", "printBackground": True,
                    "displayHeaderFooter": False,
                    "margin": {"top": "0", "bottom": "0",
                               "left": "0", "right": "0"}},
        "gotoOptions": {"waitUntil": "networkidle0"},
        "waitForTimeout": 5000,
    },
}

from pypdf import PdfReader  # noqa: E402

for name, payload in RUNS.items():
    req = urllib.request.Request(
        f"https://chrome.browserless.io/pdf?token={KEY}",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"}, method="POST")
    print(f"\n=== {name} ===")
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            pdf, status = resp.read(), resp.status
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")
        print(f"  HTTP {e.code} — LOUD failure; body {len(body)} b (not printed)")
        continue

    tag = name.split()[0]
    path = os.path.join(HERE, f"e5_{tag}.pdf")
    open(path, "wb").write(pdf)
    reader = PdfReader(path)
    text = reader.pages[0].extract_text() or ""
    head, foot = "MARK-HEAD" in text, "MARK-FOOT" in text
    print(f"  HTTP {status}, {len(pdf)} bytes, {len(reader.pages)} pages")
    print(f"  MARK-HEAD present: {head}   MARK-FOOT present: {foot}")
    if status == 200 and not (head and foot):
        print("  >>> SILENT failure: 200 OK, furniture missing")
    elif status == 200:
        print("  >>> survived (check the raster for visual clipping)")
