import sys
from PIL import Image

p = sys.argv[1]
W = int(sys.argv[2]) if len(sys.argv) > 2 else 100
im = Image.open(p).convert('RGB')
w, h = im.size
H = int(W * h / w / 2)
small = im.resize((W, H))
px = small.load()
chars = ' .:-=+*#%@'
for y in range(H):
    line = ''
    for x in range(W):
        r, g, b = px[x, y]
        lum = (r * 0.3 + g * 0.6 + b * 0.1) / 255
        line += chars[min(9, int(lum * 10))]
    print(line)
