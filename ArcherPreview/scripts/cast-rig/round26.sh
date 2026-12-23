#!/bin/bash
# round26.sh E J (names without .glb) : pack, build, open E26 (both on stage), then the review pictures. PICS=0: no pictures
cd /home/claude/work/head; for m in "$1" "$2"; do [ -z "$m" ] || [ -f "$m.glb" ] || { echo "no $m.glb"; exit 1; }; done
./both.sh "$1" "$2" > /tmp/both.log 2>&1; touch /tmp/both.ok /tmp/round.ok
[ "$PICS" = 0 ] || { /home/claude/shots/front.sh; /home/claude/shots/full.sh; }
