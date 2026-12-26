set -e; . /home/claude/npcfaces/env.sh; V=/home/claude/face14/v; D=$V/d; rm -rf $D; mkdir -p $D $V/out/lids; cp -r /home/claude/npcfaces/d/sword-instructor $D/valtan; cp $V/body.png $D/valtan/tex0.png; cp $V/face.png $D/valtan/tex1.png
python3 - <<'P'
import json,numpy as np
V='/home/claude/face14/v/';j=json.load(open(V+'model.json'));B=[open(V+f'b{i}.bin','rb').read() for i in range(2)]
def acc(i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];st=v.get('byteStride') or 12;return np.ndarray((a['count'],3),'f4',B[v['buffer']],v.get('byteOffset',0)+a.get('byteOffset',0),(st,4)).copy()
for n,q in enumerate([m for m in j['meshes'] if m['name'].startswith('merchant')][0]['primitives']):acc(q['attributes']['POSITION']).tofile(V+f'd/valtan/p{n}.pos');acc(q['attributes']['NORMAL']).tofile(V+f'd/valtan/p{n}.nrm')
P
cd $PYTHONPATH; export CAST_DUMP=$D; CAST_OUT=$V/out/lids python3 lids.py valtan | tail -2; CAST_OUT=$V/out python3 draw.py valtan | tail -2
cd $V; node ../swaptex.mjs --sheet out/valtan.png out/valtan.ktx2; R=/home/claude/ranke0802/moonforest/ArcherPreview/src/v03; cp out/valtan.ktx2 $R/models/cast-faces/valtan.ktx2; (echo "// valtan: the face near (scripts/cast-rig/castfaces/)."; printf 'export default '; cat out/valtan.json; echo ';') > $R/data/cast-faces/valtan.js
