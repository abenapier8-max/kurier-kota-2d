import sys, collections
from PIL import Image

for p in sys.argv[1:]:
    im = Image.open(p).convert('RGB')
    w, h = im.size
    px = im.load()
    # sample 200x120
    cols = collections.Counter()
    tot = 0
    for y in range(0, h, max(1, h // 120)):
        for x in range(0, w, max(1, w // 200)):
            r, g, b = px[x, y]
            cols[(r // 16 * 16, g // 16 * 16, b // 16 * 16)] += 1
            tot += 1
    top = cols.most_common(6)
    # brightness bands
    bright = sum(c for (k, c) in cols.items() if sum(k) > 300)
    dark = sum(c for (k, c) in cols.items() if sum(k) < 60)
    green = sum(c for (k, c) in cols.items() if k[1] > k[0] + 25 and k[1] > k[2] + 25)
    print(f'{p} {w}x{h} uniq={len(cols)} bright={bright/tot:.2f} dark={dark/tot:.2f} green={green/tot:.2f}')
    print('  top:', top[:4])
