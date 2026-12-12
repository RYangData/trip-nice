#!/usr/bin/env python3
"""Contact sheets for checking photo matches by eye.

  python3 scripts/contact-sheet.py candidates <outdir>   every place with its top Commons candidates (0 = auto pick)
  python3 scripts/contact-sheet.py final <outdir>        the photos actually stored in public/photos
"""
import json, os, sys, io, urllib.request
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UA = 'NotreCoteDAzurTripPlanner/1.0 (https://nice-anni-boo.vercel.app; one-off photo credit script)'
mode, outdir = sys.argv[1], sys.argv[2]
os.makedirs(outdir, exist_ok=True)
cache = os.path.join(outdir, 'cache'); os.makedirs(cache, exist_ok=True)

def thumb(url, key):
    f = os.path.join(cache, key + '.jpg')
    if not os.path.exists(f):
        small = url.replace('/960px-', '/250px-')
        for u in (small, url):
            try:
                data = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=30).read()
                im = Image.open(io.BytesIO(data)).convert('RGB'); im.thumbnail((250, 250)); im.save(f, quality=80); break
            except Exception as e:
                err = e
        else:
            return None
    return Image.open(f)

def tile(im, w=200, h=130):
    t = Image.new('RGB', (w, h), (235, 235, 235))
    if im:
        im = im.copy(); im.thumbnail((w, h)); t.paste(im, ((w - im.width) // 2, (h - im.height) // 2))
    return t

if mode == 'candidates':
    cands = json.load(open(os.path.join(ROOT, 'scripts/photo-candidates.json')))
    ids = list(cands)
    only = sys.argv[3:]
    if only: ids = [i for i in ids if i in only]
    per = 16
    for s in range(0, len(ids), per):
        sheet = Image.new('RGB', (230 + 6 * 205, per * 150), 'white'); d = ImageDraw.Draw(sheet)
        for r, pid in enumerate(ids[s:s + per]):
            c = cands[pid]; y = r * 150
            d.text((4, y + 4), pid[:36], fill='black'); d.text((4, y + 20), c['name'][:36], fill=(90, 90, 90))
            d.text((4, y + 36), 'AUTO' if c['pick'] else 'no auto pick', fill=(0, 130, 0) if c['pick'] else (200, 0, 0))
            for k, cand in enumerate(c['candidates'][:6]):
                x = 230 + k * 205
                sheet.paste(tile(thumb(cand['thumb'], f"{pid}-{k}")), (x, y))
                d.text((x + 3, y + 132), f"{k} {cand['via']} {cand['title'][5:34]}", fill='black')
        sheet.save(os.path.join(outdir, f'candidates-{s // per + 1:02d}.png'))
else:
    pois = json.load(open(os.path.join(ROOT, 'src/data/pois.json')))
    have = [p for p in pois if p.get('image')]
    cols, per = 6, 36
    for s in range(0, len(have), per):
        chunk = have[s:s + per]
        sheet = Image.new('RGB', (cols * 205, ((len(chunk) + cols - 1) // cols) * 165), 'white'); d = ImageDraw.Draw(sheet)
        for i, p in enumerate(chunk):
            x, y = (i % cols) * 205, (i // cols) * 165
            sheet.paste(tile(Image.open(os.path.join(ROOT, 'public', p['image'])).convert('RGB')), (x, y))
            d.text((x + 3, y + 132), p['name'][:32], fill='black'); d.text((x + 3, y + 146), p['credit']['licence'][:32], fill=(90, 90, 90))
        sheet.save(os.path.join(outdir, f'final-{s // per + 1:02d}.png'))
print('sheets in', outdir)
