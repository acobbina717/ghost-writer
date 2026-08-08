"""
#45 / E2 — can a Puppeteer header/footer template render a filled bar
(criterion 3) and coloured text (criterion 4)?

#43 reports templates cannot print backgrounds, but #43's host finding was
later shown to be an artefact of probing without a valid key, so this
re-verifies against the real endpoint with a real key.

The same shapes are ALSO placed in the body view as a control, because
candidate 2 (hybrid) depends on the body view rendering what the template
cannot.

Colour is checked by reading the page content stream: `rg`/`g` set fill
colour, `re ... f` fills a rectangle. Lorem ipsum only. Never the corpus.
"""

import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ENV = "/Users/forgi/Desktop/Development/ghost-writer/.env.local"

BAR = "#1A1A1A"      # letter 02's header cell fill
GOLD = "#C9A227"
GREY = "#808080"


def load_key():
    for line in open(ENV):
        m = re.match(r'\s*BROWSERLESS_API_KEY\s*=\s*(.*)', line)
        if m:
            return m.group(1).strip().strip('"').strip("'")
    sys.exit("BROWSERLESS_API_KEY not found in .env.local")


LOREM = ("Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do "
         "eiusmod tempor incididunt ut labore et dolore magna aliqua.")

# A filled bar with light + gold text, as a reusable shape.
BAR_HTML = f"""<div style="background-color:{BAR}; color:#FFFFFF;
  padding:4mm; font-size:10pt; -webkit-print-color-adjust:exact;
  print-color-adjust:exact;">
  BARTEXT-WHITE <span style="color:{GOLD};">BARTEXT-GOLD</span>
</div>"""

# Control copy of the same shape, fixed in the BODY view (candidate 2).
BODY = f"""
<div style="position:fixed; top:0; left:0; right:0;">{BAR_HTML}</div>
<div style="color:{GREY}; font-size:9pt;">GREYTEXT-BODY</div>
""" + "\n".join(f"<p>BODY-{i:02d} {LOREM}</p>" for i in range(1, 25))

HTML = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  body {{ font-family: Arial, sans-serif; font-size: 12pt; }}
</style></head><body>{BODY}</body></html>"""

HEADER = BAR_HTML  # criterion 3 + 4 in the template

FOOTER = f"""<div style="font-size:9pt; width:100%; padding:0 12mm;
  color:{GREY}; display:flex; justify-content:space-between;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;">
  <span>GREYTEXT-FOOTER</span>
  <span>PAGEMARK <span class="pageNumber"></span> of
        <span class="totalPages"></span></span>
</div>"""

payload = {
    "html": HTML,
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

out = os.path.join(HERE, "e2.pdf")
open(out, "wb").write(pdf)
print(f"bytes={len(pdf)} magic={pdf[:5]!r}")

from pypdf import PdfReader  # noqa: E402

reader = PdfReader(out)
print(f"pages={len(reader.pages)}\n")

page = reader.pages[0]
text = page.extract_text() or ""
stream = page.get_contents().get_data().decode("latin-1")

print("--- text markers on page 1 ---")
for marker in ("BARTEXT-WHITE", "BARTEXT-GOLD",
               "GREYTEXT-FOOTER", "GREYTEXT-BODY", "PAGEMARK"):
    print(f"  {marker:18s}: {marker in text}")

# Non-black fill colours actually emitted.
rgb = {tuple(round(float(v), 3) for v in m)
       for m in re.findall(r"([\d.]+) ([\d.]+) ([\d.]+) rg", stream)}
grey = {round(float(g), 3) for g in re.findall(r"^([\d.]+) g$", stream, re.M)}
fills = len(re.findall(r"\bre\b[\s\S]{0,40}?\bf\*?\b", stream))

print("\n--- colour operators in page 1 content stream ---")
print(f"  distinct RGB fill colours : {sorted(rgb)}")
print(f"  distinct grey fill levels : {sorted(grey)}")
print(f"  rectangle fill ops        : {fills}")


def near(c, target, tol=0.06):
    return all(abs(a - b) <= tol for a, b in zip(c, target))


want = {
    "bar fill #1A1A1A": (0.102, 0.102, 0.102),
    "gold text #C9A227": (0.788, 0.635, 0.153),
    "grey text #808080": (0.502, 0.502, 0.502),
}
print("\n--- expected colours present? ---")
for name, target in want.items():
    hit = any(near(c, target) for c in rgb) or (
        len(set(target)) == 1 and any(abs(g - target[0]) <= 0.06 for g in grey))
    print(f"  {name:20s}: {hit}")
