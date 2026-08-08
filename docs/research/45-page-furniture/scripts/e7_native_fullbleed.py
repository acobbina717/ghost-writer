"""
#45 / E7 — can a NATIVE @page filled bar span the full page width?

E6 showed native @page margin boxes render fill, but a margin box is sized to
its own box, so one filled box covers about a third of the width. This fills
the three top boxes AND both top corner boxes to chase a full-bleed bar.

Result: full width is achievable, but with hairline white seams at every box
boundary and text clipped at the outer edges. Lorem ipsum only.
"""
import json, os, re, urllib.request

ENV = "/Users/forgi/Desktop/Development/ghost-writer/.env.local"
KEY = [re.match(r'\s*BROWSERLESS_API_KEY\s*=\s*(.*)', l).group(1).strip().strip('"').strip("'")
       for l in open(ENV) if re.match(r'\s*BROWSERLESS_API_KEY\s*=', l)][0]

BAR = "#1A1A1A"
L = ("Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod "
     "tempor incididunt ut labore et dolore magna aliqua.")
F = "\n".join(f"<p>BODY-{i:02d} {L}</p>" for i in range(1, 31))

corners = "".join(
    f'@{b} {{ content: " "; background-color:{BAR}; '
    f'-webkit-print-color-adjust:exact; }}'
    for b in ("top-left-corner", "top-right-corner"))

html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page {{ size:A4; margin:30mm 15mm 25mm 15mm;
  {corners}
  @top-left {{ content:"E7-LEFT"; background-color:{BAR}; color:#FFF;
               font-size:10pt; -webkit-print-color-adjust:exact; }}
  @top-center {{ content:"E7-CENTRE"; background-color:{BAR}; color:#FFF;
                 font-size:10pt; -webkit-print-color-adjust:exact; }}
  @top-right {{ content:"E7-RIGHT"; background-color:{BAR}; color:#FFF;
                font-size:10pt; -webkit-print-color-adjust:exact; }}
}}
body{{font-family:Arial,sans-serif;font-size:12pt;}}</style></head>
<body>{F}</body></html>"""

payload = {"html": html,
           "options": {"format": "A4", "printBackground": True,
                       "displayHeaderFooter": False,
                       "margin": {"top": "0", "bottom": "0",
                                  "left": "0", "right": "0"}}}

req = urllib.request.Request(
    f"https://chrome.browserless.io/pdf?token={KEY}",
    data=json.dumps(payload).encode(),
    headers={"Content-Type": "application/json"}, method="POST")
pdf = urllib.request.urlopen(req, timeout=120).read()
open(os.path.join(os.path.dirname(__file__), "e7.pdf"), "wb").write(pdf)
print("bytes", len(pdf))
