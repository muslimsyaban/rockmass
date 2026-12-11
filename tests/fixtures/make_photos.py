"""Synthetic outcrop photos for the practice dataset. Usage: python3 make_photos.py OUTDIR"""
import random, sys
from PIL import Image, ImageDraw, ImageFilter
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/dummy'
random.seed(7)
base = {'ST-01': (150, 128, 98), 'ST-02': (118, 112, 104), 'ST-03': (140, 120, 95), 'ST-04': (52, 50, 48)}
for sid, col in base.items():
    w, h = 2400, 1800
    im = Image.new('RGB', (w, h), col); d = ImageDraw.Draw(im)
    for y in range(0, h, 6):
        k = random.randint(-18, 18) + (25 if (y // 90) % 2 else 0)
        d.line([(0, y + random.randint(-3, 3)), (w, y + 40 + random.randint(-3, 3))], fill=tuple(max(0, min(255, c + k)) for c in col), width=6)
    for _ in range(14):
        x, y = random.randint(0, w), random.randint(0, h)
        dx, dy = random.choice([(500, 700), (-600, 500), (700, -150)])
        d.line([(x, y), (x + dx, y + dy)], fill=tuple(max(0, c - 55) for c in col), width=5)
    im.filter(ImageFilter.GaussianBlur(1.2)).save(f'{out}/{sid}.jpg', quality=85)
