# jena.sh stage out size bodyq : from the thinned head on: shape, drawing, plait, pack
set -e; cd /home/claude/heads3; S=$1; STAGE=$S TO=q$S python3 shape.py herbalist|tail -1; python3 drawhair.py herbalist $S; python3 plait.py | tail -2; python3 join.py $S | tail -4; bash quick2.sh herbalist j$S jbody $2 $3 $4
