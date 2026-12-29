import numpy as np
from PIL import Image
D=np.load('new.npz',allow_pickle=True);V,I,J,W,U,nm,at=[D[k] for k in('V','I','J','W','U','names','at')];nm=list(nm)
TEX=np.asarray(Image.open('bird.png').convert('RGB')).astype(float)
par={'spine':'pelvis','neck':'spine','head':'neck','wing.R':'spine','wing.L':'spine','hand.L':'wing.L','hand.R':'wing.R','tail_1':'pelvis','fold.L':'spine','fold.R':'spine','flank':'spine','thigh.L':'pelvis','thigh.R':'pelvis','shin.L':'thigh.L','shin.R':'thigh.R','paw.L':'shin.L','paw.R':'shin.R','pelvis':None}
def rot(ax,a):
    c,s=np.cos(a),np.sin(a);x,y,z=ax;return np.array([[c+x*x*(1-c),x*y*(1-c)-z*s,x*z*(1-c)+y*s],[y*x*(1-c)+z*s,c+y*y*(1-c),y*z*(1-c)-x*s],[z*x*(1-c)-y*s,z*y*(1-c)+x*s,c+z*z*(1-c)]])
X,Y,Z=np.eye(3)
def skin(R,scale=None,pitch=0.):
    M={}
    def m(n):
        if n in M:return M[n]
        q=par[n];o=at[nm.index(n)]-(at[nm.index(q)] if q else 0);L=np.eye(4);L[:3,:3]=R.get(n,np.eye(3))*((scale or {}).get(n,1));L[:3,3]=o;M[n]=(m(q) if q else np.eye(4))@L;return M[n]
    S=np.stack([m(n)@np.block([[np.eye(3),-at[k][:,None]],[np.zeros((1,3)),np.ones((1,1))]]) for k,n in enumerate(nm)])
    h=np.c_[V,np.ones(len(V))];P=np.einsum('vk,vkij,vj->vi',W,S[J],h)[:,:3];return P@rot(X,pitch).T
def draw(P,yaw,el=.12,size=460,span=.5,cy=.13,bg=(178,176,120)):
    c=P@rot(Y,yaw).T@rot(X,el).T;s=size/span;sx=size/2+c[:,0]*s;sy=size/2-(c[:,1]-cy)*s;z=c[:,2]
    im=np.tile(np.array(bg,float),(size,size,1));zb=np.full((size,size),-9.);T=I;a,b,d=T.T
    ar=(sx[b]-sx[a])*(sy[d]-sy[a])-(sx[d]-sx[a])*(sy[b]-sy[a])
    fn=np.cross(c[b]-c[a],c[d]-c[a]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;lam=.80+.20*np.clip(fn@np.array([.4,.8,.45]),-.4,1)
    for k in np.where(ar<0)[0]:
        x=sx[T[k]];y=sy[T[k]];x0,x1,y0,y1=int(max(0,np.floor(x.min()))),int(min(size-1,np.ceil(x.max()))),int(max(0,np.floor(y.min()))),int(min(size-1,np.ceil(y.max())))
        if x1<x0 or y1<y0:continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);A=ar[k]
        w1=((gx-x[0])*(y[2]-y[0])-(x[2]-x[0])*(gy-y[0]))/A;w2=((x[1]-x[0])*(gy-y[0])-(gx-x[0])*(y[1]-y[0]))/A;w0=1-w1-w2
        ok=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
        if not ok.any():continue
        zz=w0*z[T[k,0]]+w1*z[T[k,1]]+w2*z[T[k,2]];sub=zb[y0:y1+1,x0:x1+1];ok&=zz>sub
        if not ok.any():continue
        uv=w0[...,None]*U[T[k,0]]+w1[...,None]*U[T[k,1]]+w2[...,None]*U[T[k,2]];t=TEX[np.clip((uv[...,1]*2048).astype(int),0,2047),np.clip((uv[...,0]*2048).astype(int),0,2047)]
        sub[ok]=zz[ok];im[y0:y1+1,x0:x1+1][ok]=t[ok]*lam[k]
    ink=(zb>-8);e=np.zeros_like(ink);
    for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):e|=ink&~np.roll(ink,(dy,dx),(0,1))
    im[e]=(60,45,45);return im.clip(0,255).astype('u1')
def wing(phase,open_=1.):
    """phase 0..1 of a beat: down stroke first"""
    up=np.cos(phase*2*np.pi);lag=np.cos(phase*2*np.pi-.9);rise=max(0,-np.sin(phase*2*np.pi))
    f=.22+.72*up;h=.20*lag*1.0-.10+.0;back=.55*rise;R={}
    for s,x in(('L',1),('R',-1)):
        R['wing.'+s]=rot(Z,x*f)@rot(Y,x*.18*rise);R['hand.'+s]=rot(Z,x*(-.38*rise+.22*max(0,np.sin(phase*2*np.pi))))@rot(Y,x*back)
    for s in'LR':R['thigh.'+s]=rot(X,.9);R['shin.'+s]=rot(X,.35)
    R['tail_1']=rot(X,.10-.08*up);return R
