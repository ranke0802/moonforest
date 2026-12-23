#!/bin/bash
# next.sh EN JN : Joachim from the marks on, Elena's head paint, both into the game
cd /home/claude/work/head; touch /tmp/paint.lock; ./all.sh j > /tmp/fj.log 2>&1; python3 glbout.py j $2.glb j-tex >> /tmp/fj.log 2>&1; echo ok > /tmp/two.j
SH=head ./look.sh e > /tmp/fe.log 2>&1; python3 glbout.py e $1.glb e-tex >> /tmp/fe.log 2>&1; echo ok > /tmp/two.e; ./both.sh $1 $2 > /tmp/both.log 2>&1; echo ok > /tmp/round.ok
