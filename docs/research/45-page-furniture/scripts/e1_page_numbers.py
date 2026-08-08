"""
#45 / E1 — does Chromium's pageNumber/totalPages class substitution work on
Browserless's own Chromium build?

puppeteer#5663 reports these failing on non-bundled builds; Browserless ships
ghcr.io/browserless/chromium. If substitution fails, criterion 2 ("counts
pages") kills candidate 1 (Puppeteer header/footer templates) outright.

Lorem ipsum only. Never the corpus. The key is read from .env.local and is
never printed.
"""

import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ENV = "/Users/forgi/Desktop/Development/ghost-writer/.env.local"


def load_key():
    for line in open(ENV):
        m = re.match(r'\s*BROWSERLESS_API_KEY\s*=\s*(.*)', line)
        if m:
            return m.group(1).strip().strip('"').strip("'")
    sys.exit("BROWSERLESS_API_KEY not found in .env.local")


LOREM = (
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod "
    "tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim "
    "veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea "
    "commodo consequat. Duis aute irure dolor in reprehenderit in voluptate "
    "velit esse cillum dolore eu fugiat nulla pariatur."
)

# Long enough to force 3+ pages. Marked so we can tell body text from furniture.
BODY = "\n".join(f"<p>BODY-{i:02d} {LOREM}</p>" for i in range(1, 31))

HTML = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  body {{ font-family: Arial, sans-serif; font-size: 12pt; }}
</style></head>
<body>{BODY}</body></html>"""

# Deliberately avoids class="text" — #43 verified Chromium's default
# footer stylesheet blanks that class with visibility:hidden.
HEADER = """<div style="font-size:9pt; width:100%; padding:0 12mm;
  -webkit-print-color-adjust:exact;">RUNNING-HEADER-MARKER</div>"""

FOOTER = """<div style="font-size:9pt; width:100%; padding:0 12mm;
  display:flex; justify-content:space-between;
  -webkit-print-color-adjust:exact;">
  <span>LEFT-ZONE</span>
  <span>PAGEMARK <span class="pageNumber"></span> of
        <span class="totalPages"></span></span>
  <span>RIGHT-ZONE</span>
</div>"""

payload = {
    "html": HTML,
    "options": {
        "format": "A4",
        "printBackground": True,
        "displayHeaderFooter": True,
        "headerTemplate": HEADER,
        "footerTemplate": FOOTER,
        # Generous margins: #43 verified margin clipping as a silent blanker.
        "margin": {"top": "25mm", "bottom": "25mm",
                   "left": "15mm", "right": "15mm"},
    },
}

url = f"https://chrome.browserless.io/pdf?token={load_key()}"
req = urllib.request.Request(
    url,
    data=json.dumps(payload).encode(),
    headers={"Content-Type": "application/json"},
    method="POST",
)

try:
    with urllib.request.urlopen(req, timeout=120) as resp:
        status, pdf = resp.status, resp.read()
except urllib.error.HTTPError as e:
    # Redact: an error body can echo the query string back at us.
    body = e.read().decode("utf-8", "replace")
    print(f"HTTP {e.code}; body {len(body)} bytes (not printed)")
    sys.exit(1)

out = os.path.join(HERE, "e1.pdf")
open(out, "wb").write(pdf)
print(f"status={status} bytes={len(pdf)} magic={pdf[:5]!r} tail={pdf[-6:]!r}")

from pypdf import PdfReader  # noqa: E402

reader = PdfReader(out)
print(f"pages={len(reader.pages)}\n")

for i, page in enumerate(reader.pages, 1):
    text = page.extract_text() or ""
    furniture = [ln.strip() for ln in text.splitlines()
                 if ln.strip() and not ln.strip().startswith("BODY-")
                 and "Lorem ipsum" not in ln and "BODY-" not in ln]
    has_header = "RUNNING-HEADER-MARKER" in text
    pagemark = re.search(r"PAGEMARK\s*(\S*)\s*of\s*(\S*)", text)
    print(f"--- page {i} ---")
    print(f"  header repeated : {has_header}")
    print(f"  pagemark        : {pagemark.group(0)!r}" if pagemark
          else "  pagemark        : ABSENT")
    print(f"  zones L/R       : {'LEFT-ZONE' in text} / {'RIGHT-ZONE' in text}")
    print(f"  furniture lines : {furniture}")
