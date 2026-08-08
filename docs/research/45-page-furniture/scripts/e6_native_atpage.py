"""
#45 / E6 — a fourth candidate the ticket does not list: NATIVE CSS @page
margin boxes, with no Paged.js and no Puppeteer templates.

E5c injected a deliberately unreachable Paged.js CDN and the furniture still
rendered, which means Browserless's Chromium supports @page margin boxes and
counter(page)/counter(pages) natively. This run removes the <script> tag
entirely to confirm that, and scores all six criteria on the result.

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


FILLER = "\n".join(f"<p>BODY-{i:02d} {LOREM}</p>" for i in range(1, 41))

HTML = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  @page {{
    size: A4;
    margin: 30mm 15mm 25mm 15mm;
    @top-left   {{ content: "NAT-HEAD-LEFT"; background-color: {BAR};
                   color: #FFFFFF; font-size: 10pt;
                   -webkit-print-color-adjust: exact;
                   print-color-adjust: exact; }}
    @top-center {{ content: "NAT-HEAD-GOLD"; color: {GOLD}; font-size: 10pt; }}
    @top-right  {{ content: "NAT-HEAD-RIGHT"; color: {GREY}; font-size: 10pt; }}
    @bottom-left   {{ content: "NAT-FOOT-LEFT"; color: {GREY}; font-size: 9pt; }}
    @bottom-center {{ content: "PAGEMARK " counter(page) " of " counter(pages);
                      color: {GREY}; font-size: 9pt; }}
    @bottom-right  {{ content: "NAT-FOOT-RIGHT"; color: {GREY}; font-size: 9pt; }}
  }}
  body {{ font-family: Arial, sans-serif; font-size: 12pt; }}
</style></head><body>{FILLER}</body></html>"""

payload = {
    "html": HTML,
    "options": {
        "format": "A4",
        "printBackground": True,
        "displayHeaderFooter": False,
        "margin": {"top": "0", "bottom": "0", "left": "0", "right": "0"},
    },
}

req = urllib.request.Request(
    f"https://chrome.browserless.io/pdf?token={load_key()}",
    data=json.dumps(payload).encode(),
    headers={"Content-Type": "application/json"}, method="POST")
try:
    with urllib.request.urlopen(req, timeout=120) as resp:
        pdf = resp.read()
except urllib.error.HTTPError as e:
    body = e.read().decode("utf-8", "replace")
    print(f"HTTP {e.code}; body {len(body)} bytes (not printed)")
    sys.exit(1)

out = os.path.join(HERE, "e6.pdf")
open(out, "wb").write(pdf)

from pypdf import PdfReader  # noqa: E402

reader = PdfReader(out)
print(f"bytes={len(pdf)} pages={len(reader.pages)}  (NO Paged.js, NO templates)")
for i, page in enumerate(reader.pages, 1):
    t = page.extract_text() or ""
    pm = re.search(r"PAGEMARK\s*(\S*)\s*of\s*(\S*)", t)
    zones = sum(m in t for m in ("NAT-HEAD-LEFT", "NAT-HEAD-GOLD",
                                 "NAT-HEAD-RIGHT", "NAT-FOOT-LEFT",
                                 "NAT-FOOT-RIGHT"))
    print(f"  page {i}: zones {zones}/5  pagemark="
          f"{pm.group(0) if pm else 'ABSENT'}")
