#!/bin/bash
# make.sh : every file of the new Rika the game loads, from what she is made of, in one go. Run it again whenever one of the sources has changed; what has not changed is not made again (KEEP, KTX_CACHE): about
# a minute then, some minutes for a new head.
#   MODEL   rika.glb (unpacked, two pictures of 2048), beside it face-line.json (the edge of her jaw) and, if there, rika.meta.json
#   PAINT   the 4096 picture that the head's 2048 one was reduced from: her face gets more points out of it (finer.py) and her expressions are drawn on it (sheet.py). Another picture than the model
#           wears, or none: the head stays as it is, the expressions come from the model's own
#   MOVES   rika-moves.json, all recorded clips; the four that are used go along
#   CAPE    the purple cape's paint; FUR what the black one knows of her body and how it hangs (fur-cape.json)
#   PACK    a folder with node_modules: sharp, ktx2-encoder, @gltf-transform, meshoptimizer; python3 with numpy, scipy, cv2; gcc
#   DRAFT   1: pictures stay png and webp: to look at her at once, while the encoder's memory (570 MB) is not to be had. Make it again without it before anything is given away: the tests ask for KTX2
#   GATE    a command that is given the megabytes a step will need and then the step (a machine shared with others)
# 1 finer.py (240 s, 300 MB) -> KEEP/head-….glb   2 sheet.py (60 s, 860 MB) -> KEEP/faces-…/   3 light.py (10 s), pack.mjs, picture.mjs (570 MB) -> public/assets/rika-r1/ and src/v03/rika-new/files-list.js
set -e
H=$(cd "$(dirname "$0")" && pwd); A=$(cd "$H/../../.." && pwd); MODEL=${MODEL:-/home/claude/rika-new/rika.glb}; S=$(dirname "$MODEL"); PAINT=${PAINT:-$S/head-4k-neck.png}; MOVES=${MOVES:-/home/claude/mv/rika-moves.json}; CAPE=${CAPE:-/home/claude/rikapage/assets/cape.webp}; FUR=${FUR:-/home/claude/cape2/deliver/assets/fur-cape.json}
KEEP=${KEEP:-/home/claude/rika-game/face}; export PACK=${PACK:-/home/claude/work/tools} KTX_CACHE=${KTX_CACHE:-/home/claude/rika-game/ktx-cache}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; cd "$H"; mkdir -p "$KEEP"
gate(){ local need=$1; shift; if [ -n "$GATE" ]; then "$GATE" "$need" "$@"; else "$@"; fi; }
of(){ cat "$@" 2>/dev/null | sha256sum | cut -c1-12; }
# (kept by the head alone: a new body under the same head makes neither again)
HK=$(python3 samehead.py key "$MODEL"); HEAD=$KEEP/head-$HK-$(of "$PAINT" finer.py look.py ras.c).glb; FACES=$KEEP/faces-$HK-$(of "$PAINT" faces.py sheet.py face.py look.py ras.c ../head2/express.py ../castfaces/softmouth.py)
if [ ! -f "$HEAD" ]; then if [ -f "$PAINT" ]; then gate 520 python3 finer.py "$MODEL" "$PAINT" "$T/head.glb"; else cp "$MODEL" "$T/head.glb"; fi; rm -f "$KEEP"/head-*.glb; mv "$T/head.glb" "$HEAD"; fi
if [ ! -f "$FACES/faces.json" ]; then MODEL="$MODEL" PAINT="$PAINT" gate 900 python3 sheet.py "$T/faces"; rm -rf "$KEEP"/faces-*; mv "$T/faces" "$FACES"; fi
python3 samehead.py put "$MODEL" "$HEAD" "$T/whole.glb"; python3 light.py "$T/whole.glb" "$T/light.glb"
if [ -n "$DRAFT" ]; then node pack.mjs "$T/light.glb" "$T/body.glb" '{"draft":true}'; else gate 600 node pack.mjs "$T/light.glb" "$T/body.glb" "${PACKING:-{\"quality\":2,\"rdo\":0.8\}}"; fi
node -e 'const fs=require("fs"),[,from,to]=process.argv,d=JSON.parse(fs.readFileSync(from)),want=["ease","walk","run","back"],list=Array.isArray(d.clips)?d.clips:Object.entries(d.clips).map(([name,c])=>({name,...c}));d.clips=list.filter(c=>want.includes(c.name));if(d.clips.length!==want.length)throw new Error("clips: "+d.clips.map(c=>c.name));fs.writeFileSync(to,JSON.stringify(d,(k,v)=>typeof v==="number"?+v.toFixed(4):v));' "$MOVES" "$T/moves.json"
ROWS=("rika.glb=$T/body.glb" "moves.json=$T/moves.json")
[ -f "$S/face-line.json" ] && ROWS+=("face-line.json=$S/face-line.json")
if [ -n "$DRAFT" ]; then cp "$FACES/faces.png" "$T/faces.png"; ROWS+=("faces.ktx2=$T/faces.png"); else gate 450 node picture.mjs "$FACES/faces.png" "$T/faces.ktx2" '{"quality":2,"rdo":0.6,"alpha":true}'; ROWS+=("faces.ktx2=$T/faces.ktx2"); fi; ROWS+=("faces.json=$FACES/faces.json")
[ -n "$DRAFT" ] && ROWS+=("cape.webp=$CAPE")
[ -z "$DRAFT" ] && [ -f "$CAPE" ] && { node picture.mjs "$CAPE" "$T/cape.ktx2" '{"quality":2,"rdo":0.6}'; ROWS+=("cape.webp=$T/cape.ktx2"); }
[ -f "$FUR" ] && ROWS+=("fur-cape.json=$FUR")
# (the same pictures packed harder: 6 % less to fetch, not a point changed)
[ -z "$DRAFT" ] && for f in "$T/body.glb" "$T/faces.ktx2" "$T/cape.ktx2"; do [ -f "$f" ] && node harder.mjs "$f"; done
META=$(node -e 'const fs=require("fs"),f=process.argv[1]+"/rika.meta.json";console.log(JSON.stringify({id:"moonforest-rika-new",folder:"assets/rika-r1/",...(fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):{})}))' "$S") node list.mjs "$A/public/assets/rika-r1" "$A/src/v03/rika-new/files-list.js" "${ROWS[@]}"
