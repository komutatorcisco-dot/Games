#!/usr/bin/env python3
"""Портреты игроков украинской лиги → img/career/<номер>.webp. Адреса — photos.json из build_career.py. Запуск: python3 -I tools/data/career_photos.py <папка>"""
import io, json, os, sys, time, urllib.request
from PIL import Image
os.makedirs('img/career', exist_ok=True); n = bad = 0
for k, u in json.load(open(sys.argv[1] + '/photos.json')).items():
    f = f'img/career/{k}.webp'
    if os.path.exists(f): continue
    try:
        b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (compatible; fetch)'}), timeout=15).read()
        im = Image.open(io.BytesIO(b)).convert('RGBA'); w = im.width; im = im.crop((0, 0, w, min(im.height, round(w * 1.15)))); im.thumbnail((104, 120)); im.save(f, quality=78, method=6); n += 1; bad = 0
    except Exception as e:
        print(k, e); bad += 1
        if bad > 5: print('сайт не пускает, стоп'); break
    time.sleep(0.25)
print('готово', n)
