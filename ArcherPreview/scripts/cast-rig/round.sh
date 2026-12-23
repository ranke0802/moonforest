#!/bin/bash
# round.sh EN JN [e][j] : paint what is asked, export, build, open, take the pictures. Marks /tmp/round.ok
cd /home/claude/work/head; rm -f /tmp/round.ok; W=$3; [ -n "$W" ] && { pkill -f d.mjs; for i in $(seq 1 20); do [ $(free -m | awk "NR==2{print \$7}") -gt 6900 ] && break; sleep 2; done; }
if [[ $W == *e* ]]; then ONLY=head python3 paint2.py e > /tmp/pe.log 2>&1; ONLY=body python3 paint2.py e >> /tmp/pe.log 2>&1; python3 glbout.py e $1.glb e-tex >> /tmp/pe.log 2>&1; fi
if [[ $W == *j* ]]; then python3 paint2.py j > /tmp/pj.log 2>&1; python3 glbout.py j $2.glb j-tex >> /tmp/pj.log 2>&1; fi
./both.sh $1 $2 > /tmp/game.log 2>&1; echo ok > /tmp/round.ok
