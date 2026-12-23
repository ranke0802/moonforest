#!/bin/bash
# look.sh e|j : paint, flat picture (/tmp/c1.jpg: model over uncovered map) 
pkill -f "node d.mjs 9414"; cd /home/claude/work/head; W(){ for i in $(seq 1 60); do [ $(free -m | awk "NR==2{print \$7}") -gt 5900 ] && break; sleep 4; done; }
for s in ${SH:-head body}; do for t in 1 2 3; do touch /tmp/paint.lock; W; ONLY=$s python3 paint2.py $1 > /tmp/p2-$1-$s.log 2>&1 && break; echo "paint $s failed, again"; tail -2 /tmp/p2-$1-$s.log; sleep 5; done; tail -${2:-4} /tmp/p2-$1-$s.log; done; rm -f /tmp/paint.lock;
[ $1 = e ] && case "${SH:-head body}" in *head*) cp e-tex-head.png e-tex-head-raw.png; python3 hair_side.py e-tex-head-raw.png e-tex-head.png; python3 face_e.py; python3 braidclean_e.py; python3 braidtail_e.py; python3 eyeside_e.py;; esac
[ $1 = e ] && case "${SH:-head body}" in *body*) python3 capemap.py; cp e-tex-body.png e-tex-body-raw.png; python3 cape_clean.py e-tex-body-raw.png e-tex-body.png; python3 waist_e.py; python3 backskirt_e.py; python3 plug_e.py; python3 sleevetop_e.py; python3 undercape_e.py; python3 legs_e.py; python3 cape_right.py; python3 arms_e.py;; esac
[ $1 = j ] && case "${SH:-head body}" in *head*) cp j-tex-head.png j-tex-head-raw.png; cp j-mesh.pkl j-mesh-painted.pkl; ./jhead.sh;; esac
[ $1 = j ] && case "${SH:-head body}" in *body*) cp j-tex-body.png j-tex-body-raw.png; python3 j_touch.py body; python3 boots_j.py; python3 handtip_j.py;; esac
 python3 - $1 <<'P'
import cv2,numpy as np,sys
w=sys.argv[1]
for s in('head','body'):
    a=cv2.imread(f'{w}-tex-{s}.png').astype('f4');c=cv2.imread(f'{w}-cov-{s}.png',0).astype('f4')[...,None]/255
    cv2.imwrite(f'dbg-{s}.png',(a*c+np.array([0,200,0])*(1-c)).astype('u1'))
P
python3 flat.py $1 /tmp/f$1.jpg; python3 flat.py $1 /tmp/fd.jpg dbg; python3 - $1 <<'P'
import cv2,numpy as np,sys
a=cv2.imread(f'/tmp/f{sys.argv[1]}.jpg');b=cv2.imread('/tmp/fd.jpg');h=a.shape[0]//2
cv2.imwrite('/tmp/c1.jpg',cv2.resize(np.vstack([a[h:],b[h:]]),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
P
