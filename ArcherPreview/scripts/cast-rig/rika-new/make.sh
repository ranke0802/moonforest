#!/bin/bash
# make.sh : every file of the new Rika the game loads, from what she is made of, in one go. Run it again whenever one of the sources has changed; what has not changed is not made again (KEEP, KTX_CACHE): about
# a minute then, some minutes for a new head.
#   MODEL   rika.glb (unpacked, two pictures of 2048), beside it face-line.json (the edge of her jaw) and, if there, rika.meta.json
#   PAINT   the 4096 picture that the head's 2048 one was reduced from: her face gets more points out of it (finer.py) and her expressions are drawn on it (bsheet.py). Another picture than the model
#           wears, or none: the head stays as it is, the expressions come from the model's own
#   BARE    the same model without the mark under her left eye, BAREPAINT its 4096 picture: her expressions are drawn on these, the mark is always the head's own (paintb.py paints face B and the mark on
#           any body of hers and leaves both: NODOT=bare.glb python3 paintb.py body.glb rika.glb head-4k.png). Left out: MODEL and PAINT
#   SHEATH  her slim sheath (one mesh without a skeleton)
#   MOVES   rika-moves.json, all recorded clips; the four that are used go along
#   CAPE    the purple cape's paint; FUR what the black one knows of her body and how it hangs (fur-cape.bin)
#   PACK    a folder with node_modules: sharp, ktx2-encoder, @gltf-transform, meshoptimizer; python3 with numpy, scipy, cv2; gcc
#   DRAFT   1: pictures stay png and webp: to look at her at once, while the encoder's memory (570 MB) is not to be had. Make it again without it before anything is given away: the tests ask for KTX2
#   GATE    a command that is given the megabytes a step will need and then the step (a machine shared with others)
# 1 finer.py (240 s, 300 MB) -> KEEP/head-….glb   2 bsheet.py (90 s, 1050 MB) -> KEEP/faces-…/   3 light.py (10 s), pack.mjs, picture.mjs (570 MB) -> public/assets/rika-r1/ and src/v03/rika-new/files-list.js
# (30 Dec, evening: between light.py and pack.mjs her pictures are laid out anew, so that no skin lies within 56 points of dark hair of another island, or every seam of her face is a dark thread from 3 m on: uv/throat.py IN A;
#  uv/relay.py A B 56 4 2560 0 1; uv/filled.py B C 1; uv/relay.py C OUT 48 4 2048 1 0. A minute and a half; the head's picture is 2048 x 2560 then. uv/bleed8.py FILE METRES says how far the seams are off.)
set -e
H=$(cd "$(dirname "$0")" && pwd); A=$(cd "$H/../../.." && pwd); MODEL=${MODEL:-/home/claude/rika-new/rika.glb}; S=$(dirname "$MODEL"); PAINT=${PAINT:-$S/head-4k-neck.png}; MOVES=${MOVES:-/home/claude/mv/rika-moves.json}; CAPE=${CAPE:-/home/claude/rikapage/assets/cape.webp}; FUR=${FUR:-/home/claude/page23/assets/fur-cape.bin} BARE=${BARE:-$MODEL} BAREPAINT=${BAREPAINT:-$PAINT} SHEATH=${SHEATH:-/home/claude/page23/assets/sheath.glb}
KEEP=${KEEP:-/home/claude/rika-game/face}; export PACK=${PACK:-/home/claude/work/tools} KTX_CACHE=${KTX_CACHE:-/home/claude/rika-game/ktx-cache}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; cd "$H"; mkdir -p "$KEEP"
gate(){ local need=$1; shift; if [ -n "$GATE" ]; then "$GATE" "$need" "$@"; else "$@"; fi; }
of(){ cat "$@" 2>/dev/null | sha256sum | cut -c1-12; }
# (kept by the head alone: a new body under the same head makes neither again)
HK=$(python3 samehead.py key "$MODEL"); HEAD=$KEEP/head-$HK-$(of "$PAINT" finer.py look.py ras.c).glb; FACES=$KEEP/faces-$HK-$(of "$BAREPAINT" battle.py bsheet.py jaw.py lips.py faces.py sheet.py face.py look.py ras.c facepack.py ../head2/express.py ../castfaces/softmouth.py)
if [ ! -f "$HEAD" ]; then if [ -f "$PAINT" ]; then gate 520 python3 finer.py "$MODEL" "$PAINT" "$T/head.glb"; else cp "$MODEL" "$T/head.glb"; fi; rm -f "$KEEP"/head-*.glb; mv "$T/head.glb" "$HEAD"; fi
if [ ! -f "$FACES/faces.json" ]; then MODEL="$BARE" PAINT="$BAREPAINT" gate 1050 python3 bsheet.py "$T/faces" game; mv "$T/faces/faces.json" "$T/faces/wide.json"; python3 facepack.py "$T/faces/wide.json" "$T/faces/faces.json" "$T/faces/faces.png"; rm -rf "$KEEP"/faces-*; mv "$T/faces" "$FACES"; fi
python3 samehead.py put "$MODEL" "$HEAD" "$T/whole.glb"; python3 light.py "$T/whole.glb" "$T/light.glb"
if [ -n "$DRAFT" ]; then node pack.mjs "$T/light.glb" "$T/body.glb" '{"draft":true}'; else gate 600 node pack.mjs "$T/light.glb" "$T/body.glb" "${PACKING:-{\"quality\":2,\"rdo\":1.8\}}"; fi
[ -f "$SHEATH" ] && if [ -n "$DRAFT" ]; then node pack.mjs "$SHEATH" "$T/sheath.glb" '{"draft":true}'; else gate 450 node pack.mjs "$SHEATH" "$T/sheath.glb" '{"quality":2,"rdo":0.8}'; fi
node moves.mjs "$MOVES" "$T/moves.json"
ROWS=("rika.glb=$T/body.glb" "moves.json=$T/moves.json")
[ -f "$S/face-line.json" ] && ROWS+=("face-line.json=$S/face-line.json")
if [ -n "$DRAFT" ]; then cp "$FACES/faces.png" "$T/faces.png"; ROWS+=("faces.ktx2=$T/faces.png"); else gate 450 node picture.mjs "$FACES/faces.png" "$T/faces.ktx2" '{"quality":2,"rdo":0.6,"alpha":true}'; ROWS+=("faces.ktx2=$T/faces.ktx2"); fi; ROWS+=("faces.json=$FACES/faces.json")
[ -n "$DRAFT" ] && ROWS+=("cape.webp=$CAPE")
[ -z "$DRAFT" ] && [ -f "$CAPE" ] && { node picture.mjs "$CAPE" "$T/cape.ktx2" '{"quality":2,"rdo":0.6}'; ROWS+=("cape.webp=$T/cape.ktx2"); }
[ -f "$FUR" ] && ROWS+=("fur-cape.${FUR##*.}=$FUR")
[ -f "$T/sheath.glb" ] && ROWS+=("sheath.glb=$T/sheath.glb")
# (the same pictures packed harder: 6 % less to fetch, not a point changed)
[ -z "$DRAFT" ] && for f in "$T/body.glb" "$T/sheath.glb" "$T/faces.ktx2" "$T/cape.ktx2"; do [ -f "$f" ] && node harder.mjs "$f"; done
# (and what lies between the islands of her pictures, where nobody ever looks, packs to nothing)
[ -z "$DRAFT" ] && node quiet.mjs "$T/body.glb"
META=$(node -e 'const fs=require("fs"),f=process.argv[1]+"/rika.meta.json";console.log(JSON.stringify({id:"moonforest-rika-new",folder:"assets/rika-r1/",...(fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):{})}))' "$S") node list.mjs "$A/public/assets/rika-r1" "$A/src/v03/rika-new/files-list.js" "${ROWS[@]}"
