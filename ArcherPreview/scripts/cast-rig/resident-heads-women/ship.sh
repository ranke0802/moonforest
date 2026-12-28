# ship.sh NAME file-name : the packed head, its sheet, into the game
set -e; cd /home/claude/heads3; A=../ranke0802/moonforest/ArcherPreview/src/v03; cp m/$1.glb $A/models/$2-head.glb; cp m/$1-face.ktx2 $A/models/cast-faces/$2-head.ktx2; cp m/$1-face.js $A/data/cast-faces/$2-head.js
