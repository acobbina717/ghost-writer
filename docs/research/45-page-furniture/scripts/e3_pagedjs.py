"""
#45 / E3 — candidate 3: Paged.js injected into the wrapper HTML.

Paged.js polyfills @page margin boxes and counter(page)/counter(pages) into
real DOM in the BODY view, where printBackground already applies. If it works
it scores all six criteria with one mechanism.

Puppeteer margins are 0 here and displayHeaderFooter is off — @page owns the
margins under Paged.js. Lorem ipsum only. Never the corpus.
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


FILLER = "\n".join(f"<p>BODY-{i:02d} {LOREM}</p>" for i in range(1, 31))

HTML = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8">
<script src="https://unpkg.com/pagedjs/dist/paged.polyfill.js"></script>
<style>
  @page {{
    size: A4;
    margin: 30mm 15mm 25mm 15mm;

    @top-left {{
      content: "PJHEAD-LEFT";
      background-color: {BAR};
      color: #FFFFFF;
      font-size: 10pt;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }}
    @top-right {{
      content: "PJHEAD-GOLD";
      color: {GOLD};
      font-size: 10pt;
    }}
    @bottom-left  {{ content: "PJFOOT-LEFT"; color: {GREY}; font-size: 9pt; }}
    @bottom-center {{
      content: "PAGEMARK " counter(page) " of " counter(pages);
      color: {GREY}; font-size: 9pt;
    }}
    @bottom-right {{ content: "PJFOOT-RIGHT"; color: {GREY}; font-size: 9pt; }}
  }}
  body {{ font-family: Arial, sans-serif; font-size: 12pt; }}
</style></head>
<body>{FILLER}</body></html>"""

payload = {
    "html": HTML,
    "options": {
        "format": "A4",
        "printBackground": True,
        "displayHeaderFooter": False,
        "margin": {"top": "0", "bottom": "0", "left": "0", "right": "0"},
    },
    # Paged.js must finish paginating before the PDF is taken.
    "gotoOptions": {"waitUntil": "networkidle0"},
    "waitForTimeout": 5000,
}

req = urllib.request.Request(
    f"https://chrome.browserless.io/pdf?token={load_key()}",
    data=json.dumps(payload).encode(),
    headers={"Content-Type": "application/json"},
    method="POST",
)

try:
    with urllib.request.urlopen(req, timeout=180) as resp:
        pdf = resp.read()
except urllib.error.HTTPError as e:
    body = e.read().decode("utf-8", "replace")
    print(f"HTTP {e.code}; body {len(body)} bytes (not printed)")
    # Status alone is the signal; the body can echo the query string.
    sys.exit(1)

out = os.path.join(HERE, "e3.pdf")
open(out, "wb").write(pdf)
print(f"bytes={len(pdf)} magic={pdf[:5]!r}")

from pypdf import PdfReader  # noqa: E402

reader = PdfReader(out)
print(f"pages={len(reader.pages)}\n")

for i, page in enumerate(reader.pages, 1):
    text = page.extract_text() or ""
    pm = re.search(r"PAGEMARK\s*(\S*)\s*of\s*(\S*)", text)
    print(f"--- page {i} ---")
    print(f"  PJHEAD-LEFT/GOLD : {'PJHEAD-LEFT' in text} / {'PJHEAD-GOLD' in text}")
    print(f"  PJFOOT L/R       : {'PJFOOT-LEFT' in text} / {'PJFOOT-RIGHT' in text}")
    print(f"  pagemark         : {pm.group(0)!r}" if pm else "  pagemark         : ABSENT")
