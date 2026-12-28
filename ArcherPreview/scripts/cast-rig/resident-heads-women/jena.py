# jena.py : her back hair gathered to her left, where the plait of the body begins; the generated plait is left out, its bow goes with the hair
import numpy as np
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
KNOT=np.array([.005,.235,-.27]);TO=np.array([.335,.262,-.235]);BOW=np.array([.395,.30,-.37])
def reshape(P,raw,N,U,F,col,w,S,at):
    m=raw[F].mean(1);bow=(col[:,0]-col[:,1]>24)&(col[:,2]>col[:,1]-2)&(m[:,2]<-.12)&(m[:,1]<.32)
    for _ in range(3):
        v=np.zeros(w.max()+1);np.add.at(v,w[F[bow]].ravel(),1);bow=bow|((v[w[F]]>0).sum(1)==3)&(m[:,2]<-.24)&(col[:,2]>col[:,1]-30)
    # the bow is a piece of its own
    n0=len(raw);u=np.unique(F[bow]);to=np.arange(n0);to[u]=n0+np.arange(len(u));F=F.copy();F[bow]=to[F[bow]];raw=np.concatenate([raw,raw[u]]);N=np.concatenate([N,N[u]]);U=np.concatenate([U,U[u]]);w=np.concatenate([w,w[u]]);hair=(col[:,0]<240)&(col[:,0]-col[:,2]>58)&(col[:,1]<col[:,0]*.835)&(col[:,1]>col[:,2]+18)
    # the plait: hair of the middle of the back under the knot
    plait=hair&(m[:,1]<np.interp(m[:,2],[-.30,-.20,-.10],[.215,.19,.13]))&(np.abs(m[:,0]-.01)<.13)&(m[:,2]<-.10)&~bow
    K=w.max()+1;b=np.arange(len(raw))>=n0
    d=raw-KNOT;f=np.exp(-((d[:,0]/.26)**2+(np.maximum(d[:,1],0)/.30)**2+(np.minimum(d[:,1],0)/.2)**2+(d[:,2]/.24)**2)**1.5);f*=ss(-.02,-.14,raw[:,2]);skinv=np.zeros(K,bool);sk=(col[:,0]>240)&~bow;skinv[w[F[sk]].ravel()]=1;f=np.where(skinv[w],0,f);f[b]=1
    out=raw+(TO-KNOT)*f[:,None]
    # the bow turns with the back of the head, a little up
    a=np.radians(-55);R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]);out[b]=(raw[b]-KNOT)@R.T*.98+BOW;N=N.copy();N[b]=N[b]@R.T
    keep=~plait
    # crumbs left where plait and bow were
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
    from base import weld
    _,q=weld(out,2e-6);G=q[F];k=np.flatnonzero(keep);e=np.concatenate([G[k][:,[0,1]],G[k][:,[1,2]]]);_,c=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(q.max()+1,)*2),False);n=np.bincount(c[G[k][:,0]],minlength=c.max()+1);small=n[c[G[:,0]]]<60;print('crumbs',int((small&keep).sum()));keep&=~small
    return out,N,U,F[keep],keep,{}

def touch(P,pic,H,O):
    # the bow in the violet of her dress
    from base import cv2
    c=pic[...,::-1].astype(float);k=ss(14,30,c[...,0]-c[...,1])*ss(-6,6,c[...,2]-c[...,1])*(c[...,0]<205);k=cv2.GaussianBlur(k.astype('f4'),(0,0),.8)[...,None];c=c*(1+(np.array([.86,.95,1.03])-1)*k);return c[...,::-1].clip(0,255).round().astype('u1')
