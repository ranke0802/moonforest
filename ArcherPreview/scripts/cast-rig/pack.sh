#!/bin/bash
# pack.sh e8 j8 : both into the game
cd /home/claude/work/tools
[ -n "$1" ] && node pack-cast.mjs /home/claude/work/head/$1.glb /home/claude/work/head/apprentice-elena.glb '{"tex":2048,"rdo":1.5}' > /tmp/pack-e.log 2>&1 && cp /home/claude/work/head/apprentice-elena.glb /home/claude/ranke0802/moonforest/ArcherPreview/src/v03/models/
[ -n "$2" ] && node pack-cast.mjs /home/claude/work/head/$2.glb /home/claude/work/head/joachim.glb '{"tex":2048,"rdo":1.5}' > /tmp/pack-j.log 2>&1 && cp /home/claude/work/head/joachim.glb /home/claude/ranke0802/moonforest/ArcherPreview/src/v03/models/
echo packed; date
