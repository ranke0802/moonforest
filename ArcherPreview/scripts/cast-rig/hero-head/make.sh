#!/bin/bash
# make.sh : Rika's finished head (src/v03/hero-head.js) from assets/models/violet-warrior-v3.glb. Run in this folder; needs numpy, cv2, Pillow.
#  seg.py    which triangles of the face are locks of hair (creases sharper than 40 degrees); ids.py draws them with their numbers
#  build.py  TIP TH: gives them to the hair, draws the ends of the locks together (corners nearer than TIP), curves what is off by more than TH
#  sheet0.py, paint.py, strokes.py: the face from the front, without the strokes of hair; brows and the lashes' outer ends drawn anew in their place
#  export.py the file. The picture is packed by scripts/cast-rig/face-atlas.mjs (needs sharp and ktx2-encoder).
set -e; R=../../..
python3 build.py .0066 .00035; python3 sheet0.py; python3 paint.py; python3 export.py $R/src/v03/models/rika-head.bin
echo "then: node ../face-atlas.mjs /tmp/rika-face.png $R/src/v03/models/rika-face.ktx2"
