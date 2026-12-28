#!/bin/bash
# soft-ship.sh NAME… : what softmouth.py left in $SOFT_OUT, packed over the sheet that is there. PACK: a folder that has face-atlas.mjs with sharp and ktx2-encoder.
H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/../../.." && pwd)
for k in "$@"; do F="$R/src/v03/models/cast-faces/$k.ktx2"; node "$H/mouth-atlas.mjs" "$F" "$SOFT_OUT/$k.png" "$SOFT_OUT/$k.rects.json" "$SOFT_OUT/$k.ktx2" || exit 1; cp "$SOFT_OUT/$k.ktx2" "$F"
 D="$R/src/v03/data/cast-faces/$k.js"; T="// $k: the face near (scripts/cast-rig/castfaces/)."; [ -f "$D" ] && head -1 "$D" | grep -q '^//' && T=$(head -1 "$D")
 (printf '%s\n' "$T"; printf 'export default '; cat "$SOFT_OUT/$k.json"; echo ';') > "$D"; done
