# headinto.sh NAME stage out [size] : w/NAME-STAGE.pkl/.png as the head of the finished model (the one of 2026-12-28, agents/heads/ref); run in heads2 or heads3
set -e; N=$1; S=$2; K=${S%-drawn}; Z=${4:-1024}; B=w/bh-$3; REF=/home/claude/agents/heads/ref/$N-head.glb; mkdir -p $B; python3 - $N $K $B <<'P'
import sys,pickle,numpy as np
n,s,D=sys.argv[1:4];p=pickle.load(open('w/%s-%s.pkl'%(n,s),'rb'))['parts']['head'];r=np.asarray(p['rim'],bool);p['P']=np.where(r[:,None],p['P'],np.round(np.asarray(p['P'],float)*16384)/16384)   # (the seam stays corner on corner)
for q,t in dict(P='f4',N='f4',U='f4',W='f4',J='u2',F='u4').items():np.ascontiguousarray(p[q],t).tofile(D+'/head.'+q)
P
E=w/$N-$S-$Z; [ $E-v2.ktx2 -nt w/$N-$S.png ] || node enc.mjs w/$N-$S.png $Z $E v2
for L in ${LS:-90 140 200 270 350 450 600}; do rm -rf w/uq-$3; node uq.mjs dump $E-v2.ktx2 w/uq-$3; HEADSTAGE=$K python3 uq.py $N w/uq-$3 $L > w/uq-$3.log; node uq.mjs pack $E-v2.ktx2 w/uq-$3 $E-s.ktx2 >/dev/null; node packhead.mjs $B $REF m/$3.glb $E-s.ktx2 | grep -v prune > w/ph-$3.log; [ $(stat -c %s m/$3.glb) -le ${MAX:-1495000} ] && break; done; echo shared at $L; head -1 w/uq-$3.log; stat -c 'sheet %s' $E-s.ktx2; cat w/ph-$3.log; rm -rf $B w/uq-$3
