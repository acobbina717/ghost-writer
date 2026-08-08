"""
#45 / E2b — E2 put a filled bar in BOTH the header template and the body view,
so its 2 rectangle fills were ambiguous. This isolates them.

Run A: filled bar in the header TEMPLATE only, body clean.
Run B: filled bar fixed in the BODY only, no template.

Distinct text markers per surface, and fills are reported with their y
position so template output (top margin) is distinguishable from body output.
Lorem ipsum only. Never the corpus.
"""

import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ENV = "/Users/forgi/Desktop/Development/ghost-writer/.env.local"
BAR, GOLD = "#1A1A1A", "#C9A227"
LOREM = ("Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do "
         "eiusmod tempor incididunt ut labore et dolore magna aliqua.")


def load_key():
    for line in open(ENV):
        m = re.match(r'\s*BROWSERLESS_API_KEY\s*=\s*(.*)', line)
        if m:
            return m.group(1).strip().strip('"').strip("'")
    sys.exit("BROWSERLESS_API_KEY not found in .env.local")


KEY = load_key()
FILLER = "\n".join(f"<p>BODY-{i:02d} {LOREM}</p>" for i in range(1, 25))


def bar(marker):
    return (f'<div style="background-color:{BAR}; color:#FFFFFF; padding:4mm;'
            f' font-size:10pt; -webkit-print-color-adjust:exact;'
            f' print-color-adjust:exact;">{marker}-WHITE'
            f' <span style="color:{GOLD};">{marker}-GOLD</span></div>')


def html(body):
    return (f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>'
            f'body{{font-family:Arial,sans-serif;font-size:12pt;}}</style>'
            f'</head><body>{body}</body></html>')


RUNS = {
    "A: bar in TEMPLATE only": {
        "html": html(FILLER),
        "headerTemplate": bar("TPLBAR"),
    },
    "B: bar in BODY only": {
        "html": html(f'<div style="position:fixed;top:0;left:0;right:0;">'
                     f'{bar("BODYBAR")}</div>{FILLER}'),
        "headerTemplate": '<div></div>',
    },
}

from pypdf import PdfReader  # noqa: E402

for name, cfg in RUNS.items():
    payload = {
        "html": cfg["html"],
        "options": {
            "format": "A4",
            "printBackground": True,
            "displayHeaderFooter": True,
            "headerTemplate": cfg["headerTemplate"],
            "footerTemplate": '<div></div>',
            "margin": {"top": "30mm", "bottom": "25mm",
                       "left": "15mm", "right": "15mm"},
        },
    }
    req = urllib.request.Request(
        f"https://chrome.browserless.io/pdf?token={KEY}",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            pdf = resp.read()
    except urllib.error.HTTPError as e:
        e.read()
        print(f"{name}: HTTP {e.code}")
        continue

    tag = name[0].lower()
    open(os.path.join(HERE, f"e2b_{tag}.pdf"), "wb").write(pdf)
    page = PdfReader(os.path.join(HERE, f"e2b_{tag}.pdf")).pages[0]
    text = page.extract_text() or ""
    stream = page.get_contents().get_data().decode("latin-1")
    height = float(page.mediabox.height)

    rects = [(float(x), float(y), float(w), float(h)) for x, y, w, h in
             re.findall(r"([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) re[\s\S]{0,20}?\bf\*?\b",
                        stream)]
    dark = [(0.102, 0.102, 0.102) == tuple(round(float(v), 3) for v in m)
            for m in re.findall(r"([\d.]+) ([\d.]+) ([\d.]+) rg", stream)]

    print(f"\n=== {name} ===")
    markers = ('TPLBAR-WHITE', 'TPLBAR-GOLD', 'BODYBAR-WHITE', 'BODYBAR-GOLD')
    print(f"  markers in text     : {[m for m in markers if m in text]}")
    print(f"  #1A1A1A fill set    : {any(dark)}")
    print(f"  filled rects (x,y,w,h), page height {height:.0f}:")
    for r in rects:
        zone = "TOP MARGIN" if r[1] + r[3] > height - 90 else "body area"
        print(f"      {tuple(round(v, 1) for v in r)}  -> {zone}")
    if not rects:
        print("      NONE — nothing was filled")
