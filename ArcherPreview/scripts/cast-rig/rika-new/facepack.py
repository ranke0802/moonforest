# facepack.py faces.json OUT.json [faces.png] : the numbers of her face sheet small, as page/src/rika-face.js unpackFace() reads them: places as whole numbers of 1/80 mm, directions of 1/100, picture places of 1/16384, base64.
# A third of the size; nothing of her moves by more than a hundredth of a millimetre. With the picture: triangles of the nets on which no drawing of theirs has any paint (two points round about counted in) are left out,
# with the corners only they had: they were drawn every time and never seen. Her lids get a net of their own that way, a good third of the eyes'.
import sys,json,base64
import numpy as np
J=json.load(open(sys.argv[1]))
if len(sys.argv)>3:
    import cv2
    A=cv2.imread(sys.argv[3],-1)[...,3];A=cv2.dilate((A>0).astype('u1'),np.ones((5,5),'u1'));H,W=A.shape
    # her lids lie on the eyes' net (face-sheet.js place()): they get one of their own, of the triangles that are theirs
    if 'lid' not in J['sheets'] and 'lid-closed' in J['cells']['eyes']:J['sheets']['lid']={k:list(v) for k,v in J['sheets']['eyes'].items() if k in 'pnui'}
    for part,q in J['sheets'].items():
        cells=sorted({tuple(v) for n,v in J['cells'].get(part,J['cells']['eyes']).items() if part!='lid' or n.startswith('lid-')});u=np.array(q['u']).reshape(-1,2);F=np.array(q['i']).reshape(-1,3);seen=np.zeros(len(F),bool)
        for x,y,w,h in cells:
            P=np.c_[(x+u[:,0]*w)*W,(y+u[:,1]*h)*H]-.5
            for k in np.nonzero(~seen)[0]:
                t=P[F[k]];lo=np.floor(t.min(0)).astype(int);hi=np.ceil(t.max(0)).astype(int);x0,y0,x1,y1=max(0,lo[0]),max(0,lo[1]),min(W-1,hi[0]),min(H-1,hi[1])
                if x1<x0 or y1<y0 or not A[y0:y1+1,x0:x1+1].any():continue
                M=np.zeros((y1-y0+1,x1-x0+1),'u1');cv2.fillConvexPoly(M,np.round((t-[x0,y0])*16).astype('i4'),1,8,4);seen[k]=(A[y0:y1+1,x0:x1+1]&M).any()
        G=F[seen];used=np.unique(G);new=np.full(len(u),-1);new[used]=np.arange(len(used));print(part,'triangles',len(F),'->',len(G),'corners',len(u),'->',len(used));q['i']=new[G].ravel().tolist()
        for key,k in (('p',3),('n',3),('u',2),('d',3),('c',3)):
            if key in q:q[key]=np.array(q[key]).reshape(-1,k)[used].ravel().tolist()
U=1.25e-5;b=lambda a,t:base64.b64encode(np.asarray(a).astype(t).tobytes()).decode();mm=lambda v:b(np.clip(np.round(np.array(v)/U),-32767,32767),'<i2')
most=max(np.abs(np.array(q['p'])).max() for q in J['sheets'].values());assert most<32767*U,'a place %.3f m from her head is out of reach'%most
s={k:dict(p=mm(q['p']),n=b(np.round(np.array(q['n'])*100),'i1'),u=b(np.round(np.array(q['u'])*16384),'<i2'),i=b(q['i'],'<u2'),**({'d':mm(q['d']),'c':mm(q['c'])} if 'd' in q else {})) for k,q in J['sheets'].items()}
o={'packed':1,'unit':U,**{k:v for k,v in J.items() if k not in('sheets','jaw')},'sheets':s,**({'jaw':dict(p=mm(J['jaw']['p']),d=mm(J['jaw']['d']))} if 'jaw' in J else {})};t=json.dumps(o,separators=(',',':'),ensure_ascii=False);open(sys.argv[2],'w').write(t);print(sys.argv[2],len(t))
