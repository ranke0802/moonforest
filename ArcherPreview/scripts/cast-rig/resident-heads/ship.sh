# ship.sh NAME… : m/NAME.* into the game
G=/home/claude/ranke0802/moonforest/ArcherPreview/src/v03; for n in "$@"; do cp /home/claude/heads2/m/$n.glb $G/models/$n-head.glb; cp /home/claude/heads2/m/$n-face.ktx2 $G/models/cast-faces/$n-head.ktx2; cp /home/claude/heads2/m/$n-face.js $G/data/cast-faces/$n-head.js; done
