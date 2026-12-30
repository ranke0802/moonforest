#!/usr/bin/env python3
"""far.py <folder of far.mjs> <out.webp> : the three grey pages one under the other (trees-far.js loadFar reads them)."""
import sys, json, os
import numpy as np
from PIL import Image
folder, out = sys.argv[1:3]; q = json.load(open(folder + '/far.json')); W, H = q['width'], q['height']
raw = lambda name, w, h: np.fromfile(folder + '/' + name, dtype=np.uint8).reshape(h, w)
way = np.fromfile(folder + '/far-way.raw', dtype=np.uint8); x, z = way[:way.size // 2].reshape(H // 2, W // 2), way[way.size // 2:].reshape(H // 2, W // 2)
page = np.concatenate([raw('far-shade.raw', W, H), raw('far-line.raw', W, H), np.concatenate([x, z], 1)], 0)
Image.fromarray(page).convert('RGB').save(out, quality=86, method=6); print(out, page.shape, os.path.getsize(out) // 1024, 'KB')
