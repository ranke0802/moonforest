# groove.py : how much of the surface near a place stands above it: the grooves between locks (hair3.py, braid.py). e: triangles (n,3,3), a: their areas, metres
from base import *
from numba import prange
@njit(parallel=True,cache=True)
def conc(X,N,Sm,order,start,lo,cell,dim,r,flat):
    out=np.zeros(len(X),np.float32)
    for i in prange(len(X)):
        x=X[i];g0=int((x[0]-lo[0])/cell);g1=int((x[1]-lo[1])/cell);g2=int((x[2]-lo[2])/cell);s=0.;w=0.
        for u in range(max(0,g0-1),min(dim[0],g0+2)):
            for v in range(max(0,g1-1),min(dim[1],g1+2)):
                for k in range(max(0,g2-1),min(dim[2],g2+2)):
                    c_=(u*dim[1]+v)*dim[2]+k
                    for j in range(start[c_],start[c_+1]):
                        q=Sm[order[j]];d0=q[0]-x[0];d1=q[1]-x[1];d2=q[2]-x[2];d=np.sqrt(d0*d0+d1*d1+d2*d2)
                        if d>r or d<1e-7:continue
                        f=1-(d/r)**2;up=(d0*N[i,0]+d1*N[i,1]+d2*N[i,2])/d;w+=f*r/max(d,.15*r)
                        if up>flat:s+=f*(up-flat)*r/max(d,.15*r)
        out[i]=s/max(w,1e-9)
    return out
def field(e,a,X,N,r,step,flat=.06):
    rng=np.random.default_rng(1);k=rng.poisson(a/step**2);i=np.repeat(np.arange(len(e)),k);w=rng.random((len(i),2));f=w.sum(1)>1;w[f]=1-w[f];Sm=e[i,0]+(e[i,1]-e[i,0])*w[:,:1]+(e[i,2]-e[i,0])*w[:,1:]
    lo=Sm.min(0)-r*2;dim=np.ceil((Sm.max(0)+r*2-lo)/r).astype(np.int64)+1;q=((Sm-lo)/r).astype(np.int64);k=(q[:,0]*dim[1]+q[:,1])*dim[2]+q[:,2];order=np.argsort(k);start=np.searchsorted(k[order],np.arange(dim.prod()+1));return conc(X,N,Sm,order,start,lo,r,dim,r,flat)
