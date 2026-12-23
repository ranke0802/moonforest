#!/bin/bash
# jhead.sh [lines] : Joachim's head after paint2 (j-mesh-painted.pkl, j-tex-head-raw.png): eyes on one surface, back hair, face, then the fringe and temples built anew
cd /home/claude/work/head; cp j-mesh-painted.pkl j-mesh.pkl; { python3 eyeflat_j.py; python3 j_touch.py head && python3 face_j.py && python3 fmask_j.py && python3 rehair_j.py && python3 hairside_j.py && python3 flick_j.py; } > /tmp/jh.log 2>&1; tail -n ${1:-6} /tmp/jh.log
