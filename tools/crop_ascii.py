import sys
from PIL import Image

p = sys.argv[1]
cx, cy = int(sys.argv[2]), int(sys.argv[3])
cw, ch = int(sys.argv[4]), int(sys.argv[5])
out_w = int(sys.argv[6]) if len(sys.argv) > 6 else 110

im = Image.open(p).convert('RGB')
crop = im.crop((cx, cy, cx + cw, cy + ch))
H = int(out_w * ch / cw / 2.1)
small = crop.resize((out_w, H))
px = small.load()
chars = ' .:-=+*#%@'
for y in range(H):
    line = ''
    for x in range(out_w):
        r, g, b = px[x, y]
        lum = (r * 0.3 + g * 0.6 + b * 0.1) / 255
        line += chars[min(9, int(lum * 10))]
    print(line)
