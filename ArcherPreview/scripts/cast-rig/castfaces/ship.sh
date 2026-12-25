#!/bin/bash
# ship.sh NAME… : what draw.py (or, for Rika, lids.py) left in $CAST_OUT, packed and put in its place in the game. PACK: a folder that has face-atlas.mjs with sharp and ktx2-encoder.
R=$(cd "$(dirname "$0")/../../.." && pwd); cd "${PACK:-$R/scripts/cast-rig}"
for k in "$@"; do node face-atlas.mjs "$CAST_OUT/$k.png" "$R/src/v03/models/cast-faces/$k.ktx2" | tail -1 || exit 1; (echo "// $k: the face near (scripts/cast-rig/castfaces/)."; printf 'export default '; cat "$CAST_OUT/$k.json"; echo ';') > "$R/src/v03/data/cast-faces/$k.js"; done
