#!/bin/bash
cd /home/claude/work/head; touch /tmp/paint.lock; ./all.sh e > /tmp/fe.log 2>&1; python3 glbout.py e $1.glb e-tex >> /tmp/fe.log 2>&1; echo ok > /tmp/two.e; ./both.sh $1 $2 > /tmp/both.log 2>&1; echo ok > /tmp/round.ok
