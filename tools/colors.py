import sys
from PIL import Image

p = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else None
im = Image.open(p).convert('RGB')
w, h = im.size
# warna dominan
cols = {}
for y in range(0, h, 4):
    for x in range(0, w, 4):
        r, g, b = im.getpixel((x, y))
        key = (r // 32 * 32, g // 32 * 32, b // 32 * 32)
        cols[key] = cols.get(key, 0) + 1
top = sorted(cols.items(), key=lambda kv: -kv[1])[:8]
for k, v in top:
    print(k, v)
print('size', w, h)
