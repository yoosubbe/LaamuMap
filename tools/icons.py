#!/usr/bin/env python3
"""Puts the pictures of the business types on one sheet for the app.
   python3 tools/icons.py <project files>/business-icons/icons
The order comes from main-app/app/public/kinds.js. The pictures are own drawings, made with source/r.py beside them."""
import re, sys
from pathlib import Path
from PIL import Image
PUB = Path(__file__).resolve().parent.parent / 'main-app/app/public'; CELL, COLS = 112, 7
K = re.findall(r"^  (\w+): \['", (PUB / 'kinds.js').read_text(encoding='utf8'), re.M)
S = Image.new('RGBA', (CELL * COLS, CELL * -(-len(K) // COLS)))
for i, k in enumerate(K):
    a = Image.open(Path(sys.argv[1]) / f'{k}.png').convert('RGBA').resize((CELL - 4, CELL - 4), Image.LANCZOS); S.paste(a, (i % COLS * CELL + 2, i // COLS * CELL + 2))
S.save(PUB / 'kinds.webp', quality=74, alpha_quality=70, method=6); print(len(K), 'pictures,', round((PUB / 'kinds.webp').stat().st_size / 1024), 'kB')
