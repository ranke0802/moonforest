# crumbs.py who : small loose pieces of the generated head's own hood (all below the hood's rim, 40 triangles at most) leave the head; nothing else is touched
import sys,numpy as np;import scipy.sparse as sp;from scipy.sparse.csgraph import connected_components as cc
who=sys.argv[1];f=f'/home/claude/wt/out-heads/plain/{who}-head.npz';D=dict(np.load(f));P,F=D['P'],D['F'];lim={'e':1.33,'j':1.386}[who]
_,w=np.unique(np.round(P,5),axis=0,return_inverse=True);G=w.ravel()[F];n=G.max()+1;lb=cc(sp.coo_matrix((np.ones(2*len(G)),(np.r_[G[:,0],G[:,1]],np.r_[G[:,1],G[:,2]])),(n,n)),False)[1][G[:,0]];go=np.zeros(len(F),bool)
for q in np.unique(lb):
    m=lb==q
    if m.sum()<=40 and P[F[m]][...,1].max()<lim and (D['L'][m]!=3).all():go|=m
if who=='j':   # points of the under-collar that stood up through throat and chin
    t=P[F];go|=(D['L']==3)&((np.abs(t[...,0]+.004)<.034)&(t[...,1]>1.412)&(t[...,2]>0)).any(1)
k=~go;us=np.unique(F[k]);re=np.full(len(P),-1);re[us]=np.arange(len(us))
for a in('P','N','U','old','uv0'):
    if a in D and len(D[a])==len(P):D[a]=D[a][us]
for a in('L',):D[a]=D[a][k]
D['F']=re[F[k]].astype(F.dtype);np.savez(f,**D);print(who,'gone',go.sum(),'left',k.sum(),{a:v.shape for a,v in D.items()})
