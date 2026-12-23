#!/bin/bash
cd /home/claude/work/head; touch /tmp/paint.lock; ./all.sh j > /tmp/fj.log 2>&1; python3 glbout.py j $1.glb j-tex >> /tmp/fj.log 2>&1; echo ok > /tmp/two.j; ./both.sh "" $1 > /tmp/both.log 2>&1; echo ok > /tmp/round.ok
