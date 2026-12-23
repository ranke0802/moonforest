# capelining.py : the inside of Elena's short cape goes with its outside (user 2026-12-23, seen on the review pictures: dark patches on her back whenever the cape
# swung). Outside and inside had been weighted each for itself, so at the same height the lining followed the cape's joint sooner and came out through the cloth.
# Every inner corner takes the weights of the outside right over it, and lies at least GAP under it. In glbout.py after every other weight.
import numpy as np
from scipy.spatial import cKDTree
GAP=.006
def follow(B,name):
    P,I,W=B['rest'],B['i'],B['W'];cape=np.array([i for i,n in enumerate(name) if n.startswith('cloth_cape')]);c=W[:,cape].sum(1);T=P[I];m=T.mean(1);n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);a=np.linalg.norm(n,axis=1);n/=a[:,None]+1e-12
    # the back and the sides, between its hem and the hood; out: away from her upright middle
    r=m*[1,0,1]-[.003,0,-.01];r/=np.linalg.norm(r,axis=1,keepdims=True)+1e-9;far=np.hypot(m[:,0]/1.55,m[:,2]+.01);zone=(m[:,1]>1.06)&(m[:,1]<1.36)&(m[:,2]<.03)&(a>1e-10);d=(n*r).sum(1);tc=c[I].max(1)
    out=zone&(d>.15)&(tc>.02)
    K=8;b=np.array([(i,j,K-i-j) for i in range(K+1) for j in range(K+1-i)],float)/K;S=np.einsum('kc,tcx->tkx',b,T[out]).reshape(-1,3);tri=np.repeat(np.flatnonzero(out),len(b));bar=np.tile(b,(out.sum(),1));t=cKDTree(S)
    inn=np.zeros(len(P),bool);inn[np.unique(I[zone&(d<-.15)&(tc>.02)])]=True;keep=np.zeros(len(P),bool);keep[np.unique(I[out])]=True;inn&=~keep
    v=np.flatnonzero(inn);D,q=t.query(P[v]);f=tri[q];near=(D<.045);v,D,q,f=v[near],D[near],q[near],f[near]
    gap=((S[q]-P[v])*n[f]).sum(1);ok=gap>-.02;v,q,f,gap=v[ok],q[ok],f[ok],gap[ok]
    W[v]=(W[I[f]]*bar[q][:,:,None]).sum(1);move=np.clip(GAP-gap,0,.012);P[v]-=n[f]*move[:,None]
    print('cape lining: outside',out.sum(),'triangles, inside',len(v),'corners, nearer than',GAP*1000,'mm',(move>0).sum())
