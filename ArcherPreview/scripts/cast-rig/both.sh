#!/bin/bash
# both.sh EGLB JGLB : pack both, build, open
cd /home/claude/work/head; ./pack.sh "$1" "$2"; /home/claude/quick.sh | cut -c1-120; cd /home/claude/shots; ./up.sh E26 0 >/tmp/up.log 2>&1; echo up; date
