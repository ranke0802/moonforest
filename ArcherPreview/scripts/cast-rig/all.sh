#!/bin/bash
# all.sh e|j : from the marks to the flat picture
cd /home/claude/work/head; python3 applywarp.py $1 && if [ $1 = j ]; then cp j-rigw.pkl j-rig.pkl; python3 fix_j.py; else python3 hair.py $1 | tail -3 && python3 body_e.py | tail -4 && python3 braid_e.py && python3 hairshell_e.py && python3 close_e.py; fi && python3 finish.py $1 2>&1 | grep tris && { [ $1 = j ] || python3 hoodlift.py; } && python3 paint0.py $1 2>&1 | grep " d " ; python3 paint1.py $1 | grep -v "kept" && ./look.sh $1
