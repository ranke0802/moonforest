# field.py : for every texel of his head: where it lies, its normal, hair or not; and how much of the surface near it stands above it (grooves between locks), at some radii. -> w/field.npz
from jj import *
from texmap import texmap
from numba import prange
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
H=load('joachim-head',tex='/home/claude/wt/out-heads/plain/j-tex.png');T=2048;h,Q,p,n=texmap(H,T);F=H.F;c=H.P[F].mean(1);e=H.P[F];a=np.linalg.norm(np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]),axis=1)/2
print('tri edge mm median',np.median(np.linalg.norm(e[:,1]-e[:,0],axis=1)).round(5)*1000,'area m2',a.sum().round(3),'texel mm',np.sqrt(a.sum()/h.sum())*1000)
t=H.tex[...,::-1].astype(float);med=np.array([104,71,55.]);hair=h&(np.abs(t-med).max(-1)<34)&(t[...,0]-t[...,2]>28)&(p[...,1]>1.40)
# per triangle: most of its texels
cnt=np.bincount(Q[h],minlength=len(F));hc=np.bincount(Q[hair],minlength=len(F));frac=hc/np.maximum(cnt,1)
def points(step,sel):
    # evenly strewn over the triangles
    rng=np.random.default_rng(1);m=rng.poisson(a[sel]/step**2);i=np.repeat(sel,m);u=rng.random((len(i),2));f=u.sum(1)>1;u[f]=1-u[f];P=e[i,0]+(e[i,1]-e[i,0])*u[:,:1]+(e[i,2]-e[i,0])*u[:,1:];return P
@njit(parallel=True,cache=True)
def conc(X,N,S,order,start,lo,cell,dim,r,flat):
    out=np.zeros(len(X),np.float32)
    for i in prange(len(X)):
        x=X[i];g0=int((x[0]-lo[0])/cell);g1=int((x[1]-lo[1])/cell);g2=int((x[2]-lo[2])/cell);s=0.;w=0.
        for u in range(max(0,g0-1),min(dim[0],g0+2)):
            for v in range(max(0,g1-1),min(dim[1],g1+2)):
                for k in range(max(0,g2-1),min(dim[2],g2+2)):
                    c_=(u*dim[1]+v)*dim[2]+k
                    for j in range(start[c_],start[c_+1]):
                        q=S[order[j]];d0=q[0]-x[0];d1=q[1]-x[1];d2=q[2]-x[2];d=np.sqrt(d0*d0+d1*d1+d2*d2)
                        if d>r or d<1e-7:continue
                        f=1-(d/r)**2;up=(d0*N[i,0]+d1*N[i,1]+d2*N[i,2])/d
                        w+=f*r/max(d,.15*r)
                        if up>flat:s+=f*(up-flat)*r/max(d,.15*r)
        out[i]=s/max(w,1e-9)
    return out
def field(X,N,r,step,flat=.06):
    S=points(step,np.arange(len(F)));lo=S.min(0)-r*2;dim=np.ceil((S.max(0)+r*2-lo)/r).astype(np.int64)+1;g=((S-lo)/r).astype(np.int64);k=(g[:,0]*dim[1]+g[:,1])*dim[2]+g[:,2];order=np.argsort(k);start=np.searchsorted(k[order],np.arange(dim.prod()+1));print('r',r,'points',len(S));return conc(X,N,S,order,start,lo,r,dim,r,flat)
if __name__=='__main__':
    X=p[h].astype(float);N=n[h].astype(float);out={}
    for r,step in((.0012,.00022),(.0025,.0004),(.006,.0009),(.014,.002)):out['r%d'%round(r*1e4)]=field(X,N,r,step)
    np.savez('w/field.npz',h=h,Q=Q,p=p,n=n,hair=hair,frac=frac,**out)
    for k,v in out.items():
        print(k,np.percentile(v,[10,50,80,90,95,99]).round(3));I=np.full((T,T,3),255,'u1');s=np.percentile(v,97);g=(255*(1-np.clip(v/s,0,1))).astype('u1');I[h]=g[:,None];H.tex=I
        grid([[view([H],y,0,.33,(0,1.565,0),900,light=0,back=1.) for y in(0,45,90,180)]],'w/f-%s.jpg'%k)
