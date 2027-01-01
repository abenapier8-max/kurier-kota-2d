import zlib, struct, os, math

def png(path, size, draw):
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            r, g, b = draw(x, y, size)
            row += bytes((r, g, b))
        rows.append(bytes(row))
    raw = b''.join(rows)

    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

    out = b'\x89PNG\r\n\x1a\n'
    out += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))
    out += chunk(b'IDAT', zlib.compress(raw, 9))
    out += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(out)

def clamp(v, a=0, b=255):
    return max(a, min(b, int(v)))

def make(size, maskable=False):
    s = size
    def draw(x, y, _):
        # background: dark with green glow, rounded
        u = x / s; v = y / s
        # rounded mask
        r = 0.22 if not maskable else 0.0
        inset = 0.06 if maskable else 0.0
        cx, cy = 0.5, 0.5
        half = 0.5 - inset
        dx = abs(u - cx) - (half - r)
        dy = abs(v - cy) - (half - r)
        dist = math.hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) - r
        if dist > 0:
            return (5, 7, 10)
        # green radial glow
        d = math.hypot(u - 0.5, v - 0.42)
        glow = max(0, 1 - d / 0.75) ** 2
        base = (12, 18, 24)
        gcol = (24, 160, 90)
        c = tuple(clamp(base[i] + (gcol[i] - base[i]) * glow * 0.9) for i in range(3))
        # road: vertical stripe
        if abs(u - 0.5) < 0.09 and 0.30 < v < 0.78:
            return (232, 238, 244)
        # road dashes
        if abs(u - 0.5) < 0.02 and 0.30 < v < 0.78 and int(v * 14) % 2 == 0:
            return (12, 18, 24)
        # green parcel box (square) bottom
        if 0.30 < u < 0.70 and 0.52 < v < 0.74:
            return (43, 212, 115) if not (0.44 < u < 0.56 and 0.52 < v < 0.56) else (8, 40, 24)
        # white arrow/chevron top pointing right
        if 0.30 < v < 0.48 and 0.32 < u < 0.68:
            # triangle
            t = (v - 0.30) / 0.18
            left = 0.32 + 0.10 * (1 - abs(t * 2 - 1))
            if u > left and u < 0.68:
                return (255, 255, 255)
        return c
    return draw

base = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(base, '..', 'ikon')
os.makedirs(out, exist_ok=True)
png(os.path.join(out, 'ikon-192.png'), 192, make(192))
png(os.path.join(out, 'ikon-512.png'), 512, make(512))
png(os.path.join(out, 'ikon-maskable-512.png'), 512, make(512, True))
png(os.path.join(out, 'apple-touch-icon.png'), 180, make(180))
print('ok', os.listdir(out))
