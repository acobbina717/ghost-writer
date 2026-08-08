"""
#45 / E4 — candidate 1 scored properly on all six criteria at once.

E2b's template bar was content-sized, which made an earlier density test read
it as absent. It is not absent: the template DOES paint backgrounds on this
build, contradicting #43. This run uses a full-width bar plus a 3-zone footer
with page counters, on a forced 3-page document, so criteria 1-6 are all
visible in one artefact. Lorem ipsum only. Never the corpus.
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
         "eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim "
         "ad minim veniam, quis nostrud exercitation ullamco laboris nisi.")


def load_key():
    for line in open(ENV):
        m = re.match(r'\s*BROWSERLESS_API_KEY\s*=\s*(.*)', line)
        if m:
            return m.group(1).strip().strip('"').strip("'")
    sys.exit("BROWSERLESS_API_KEY not found in .env.local")


FILLER = "\n".join(f"<p>BODY-{i:02d} {LOREM}</p>" for i in range(1, 36))

HEADER = f"""<div style="width:100%; margin:0; font-size:0;">
  <div style="background-color:{BAR}; color:#FFFFFF; font-size:10pt;
       padding:3mm 15mm; display:flex; justify-content:space-between;
       -webkit-print-color-adjust:exact; print-color-adjust:exact;">
    <span>TPL-LEFT</span>
    <span style="color:{GOLD};">TPL-CENTRE-GOLD</span>
    <span>TPL-RIGHT</span>
  </div>
</div>"""

FOOTER = f"""<div style="width:100%; font-size:9pt; color:{GREY};
     padding:0 15mm; display:flex; justify-content:space-between;
     -webkit-print-color-adjust:exact; print-color-adjust:exact;">
  <span>FOOT-LEFT</span>
  <span>PAGEMARK <span class="pageNumber"></span> of
        <span class="totalPages"></span></span>
  <span>FOOT-RIGHT</span>
</div>"""

payload = {
    "html": f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      body {{ font-family: Arial, sans-serif; font-size: 12pt; }}
    </style></head><body>{FILLER}</body></html>""",
    "options": {
        "format": "A4",
        "printBackground": True,
        "displayHeaderFooter": True,
        "headerTemplate": HEADER,
        "footerTemplate": FOOTER,
        "margin": {"top": "30mm", "bottom": "25mm",
                   "left": "15mm", "right": "15mm"},
    },
}

req = urllib.request.Request(
    f"https://chrome.browserless.io/pdf?token={load_key()}",
    data=json.dumps(payload).encode(),
    headers={"Content-Type": "application/json"},
    method="POST",
)
try:
    with urllib.request.urlopen(req, timeout=120) as resp:
        pdf = resp.read()
except urllib.error.HTTPError as e:
    body = e.read().decode("utf-8", "replace")
    print(f"HTTP {e.code}; body {len(body)} bytes (not printed)")
    sys.exit(1)

out = os.path.join(HERE, "e4.pdf")
open(out, "wb").write(pdf)

from pypdf import PdfReader  # noqa: E402

reader = PdfReader(out)
print(f"bytes={len(pdf)} pages={len(reader.pages)}")
for i, page in enumerate(reader.pages, 1):
    t = page.extract_text() or ""
    pm = re.search(r"PAGEMARK\s*(\S*)\s*of\s*(\S*)", t)
    print(f"  page {i}: header={'TPL-LEFT' in t} gold={'TPL-CENTRE-GOLD' in t} "
          f"zones={'FOOT-LEFT' in t and 'FOOT-RIGHT' in t} "
          f"pagemark={pm.group(0) if pm else 'ABSENT'!r}")
