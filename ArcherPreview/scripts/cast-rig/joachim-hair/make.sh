#!/bin/bash
# make.sh A|B
cd /home/claude/joa && /home/claude/heavy.sh node enc.mjs w/tex-$1.png w/$1.ktx2 && python3 swap.py w/$1.ktx2 m/$1.glb
