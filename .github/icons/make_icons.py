import base64, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.getcwd()
im = Image.open(os.path.join(HERE, 'art.jpg.b64')).convert('RGB') if False else None
raw = base64.b64decode(open(os.path.join(HERE, 'art.jpg.b64'), 'rb').read())
open('/tmp/art.jpg', 'wb').write(raw)
im = Image.open('/tmp/art.jpg').convert('RGB')

L, T, R, B = 228, 228, 1023, 1023
INSET = 6
tile = im.crop((L + INSET, T + INSET, R + 1 - INSET, B + 1 - INSET))
N = tile.size[0]

SS = 4
mask = Image.new('L', (N * SS, N * SS), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, N * SS - 1, N * SS - 1], radius=int((168 - INSET) * SS), fill=255)
mask = mask.resize((N, N), Image.LANCZOS)

art = tile.convert('RGBA')
art.putalpha(mask)


def sharpen(img):
    return img.filter(ImageFilter.UnsharpMask(radius=1.1, percent=55, threshold=2))


def save(img, size, name, do_sharpen=True):
    o = img.resize((size, size), Image.LANCZOS)
    if do_sharpen and size >= 96:
        o = sharpen(o)
    p = os.path.join(ROOT, name)
    o.save(p, optimize=True)
    print(name, size, os.path.getsize(p))


save(art, 512, 'icon-512.png')
save(art, 192, 'icon-192.png')
save(art, 180, 'icon-180.png')

arr = np.asarray(tile).astype(np.uint8)
pad = int(N * 0.18)
bleed = np.pad(arr, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
Image.fromarray(bleed, 'RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(ROOT, 'icon-maskable-512.png'), optimize=True)
print('icon-maskable-512.png', os.path.getsize(os.path.join(ROOT, 'icon-maskable-512.png')))


def zoom(img, factor):
    w = int(img.size[0] / factor)
    off = (img.size[0] - w) // 2
    return img.crop((off, off, off + w, off + w)).resize((img.size[0], img.size[0]), Image.LANCZOS)


fav = zoom(art, 1.22)
save(fav, 32, 'favicon-32.png', do_sharpen=False)
save(fav, 64, 'favicon-64.png')
print('done')
