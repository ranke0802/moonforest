# pack.sh NAME head-stage body-stage out [bytes] : at most so many bytes in all; the body's picture ETC1S, the head's UASTC (1024) with as many blocks shared (uq.py) as that takes
set -e; cd /home/claude/heads3; N=$1; B=w/bin-$N; python3 bins.py $N $2 $3 $B; SRC=$(python3 -c "from people import *;print(P['$N']['src'])"); MAT=$(python3 -c "from people import *;print(P['$N']['mat'])"); MAX=${5:-1495000}
[ -f w/$N-body-e192.ktx2 ] && cmp -s $B/body.png w/$N-bodypic.png || { cp $B/body.png w/$N-bodypic.png; S=$(python3 -c "import cv2;print(cv2.imread('w/$N-bodypic.png').shape[0])"); node enc.mjs w/$N-bodypic.png $S w/$N-body e192; }
if [ -n "$DRAFT" ]; then node enc.mjs w/$N-$2.png 1024 w/$N-pic e255 >/dev/null; node pack.mjs $B $SRC m/$4.glb $MAT w/$N-pic-e255.ktx2 w/$N-body-e192.ktx2 | grep -v prune; rm -rf $B; exit 0; fi
[ w/$N-pic-u1.ktx2 -nt w/$N-$2.png ] || node enc.mjs w/$N-$2.png 1024 w/$N-pic u1
rm -rf w/uq-$N w/uq0-$N; node uq.mjs dump w/$N-pic-u1.ktx2 w/uq0-$N
for L in ${LS:-90 140 200 280 400 560}; do rm -rf w/uq-$N; cp -r w/uq0-$N w/uq-$N; python3 uq.py $N w/uq-$N $L > w/uq-$N.log; node uq.mjs pack w/$N-pic-u1.ktx2 w/uq-$N w/$N-pic.ktx2 >/dev/null; [ $(( $(stat -c %s w/$N-pic.ktx2) + $(stat -c %s w/$N-body-e192.ktx2) + ${REST:-690000} )) -le $MAX ] && break; done
node pack.mjs $B $SRC m/$4.glb $MAT w/$N-pic.ktx2 w/$N-body-e192.ktx2 | grep -v prune; echo shared at $L; head -1 w/uq-$N.log; rm -rf $B w/uq-$N w/uq0-$N
