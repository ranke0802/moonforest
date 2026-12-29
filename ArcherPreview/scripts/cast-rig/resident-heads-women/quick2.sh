# quick2.sh NAME head-stage body-stage out size bodyq : packed as they are (nothing shared), to look at
set -e; cd /home/claude/heads3; N=$1; B=w/bin-$4; python3 bins.py $N $2 $3 $B; SRC=$(python3 -c "from people import *;print(P['$N']['src'])"); MAT=$(python3 -c "from people import *;print(P['$N']['mat'])")
node enc.mjs w/$N-$2.png $5 $B/pic v1 ; node enc.mjs $B/body.png 2048 $B/bp $6; node pack.mjs $B $SRC m/$4.glb $MAT $B/pic-v1.ktx2 $B/bp-$6.ktx2 | grep -v prune; rm -rf $B
