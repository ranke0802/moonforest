# pack4.sh out bodyq headlam : body of final3.py and paint3.py, head with its tail
set -e; cd /home/claude/heads3; SRC=$(python3 -c "from people import *;print(P['herbalist']['src'])"); cp w/herbalist-p3.png ${BIN:-w/bin-b4}/body.png
[ -f w/p3-$2.ktx2 ] && cmp -s w/p3-$2.png w/herbalist-p3.png || { cp w/herbalist-p3.png w/p3-$2.png; node enc.mjs w/herbalist-p3.png 2048 w/p3 $2; }
H=w/herbalist-jht20000-1024-s$3.ktx2; [ -f $H ] || H=w/herbalist-jht20000-1024-s300.ktx2; node pack.mjs ${BIN:-w/bin-b4} $SRC m/$1.glb herbalist-head $H w/p3-$2.ktx2 | grep -v prune
