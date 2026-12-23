# stubble_j.py : the few short strokes of beard on Joachim's chin (user 2026-12-24, after the picture of the told scene): some thirty on the tip of the chin, a fan of finer ones just under it that runs together
# toward the throat, a dozen tiny ones along the lower jaw. No shade, no moustache, nothing on the cheeks. Each is a line on the surface itself (places in space), so no seam of the picture cuts it.
# plain/j-tex-clean.png -> plain/j-tex.png (only texels under a stroke change)
import sys,ctypes,numpy as np,cv2;H='/home/claude/wt/out-heads';R=ctypes.CDLL(H+'/tools/ras.so');pt=lambda a:a.ctypes.data_as(ctypes.c_void_p);from scipy.spatial import cKDTree
D=np.load(f'{H}/plain/j-head.npz');P,F,L,U,N=[D[k] for k in('P','F','L','U','N')];T=cv2.imread(f'{H}/plain/j-tex-clean.png');n=T.shape[0];SS=3;W=n*SS
c=P[F].mean(1);s=(L==0)&(c[:,1]>1.395)&(c[:,1]<1.475)&(c[:,2]>-.02);I=np.ascontiguousarray(F[s],'i4');A=np.ascontiguousarray(np.c_[U*W,np.zeros(len(U))],'f4')
Z=np.full(W*W,-9e9,'f4');ID=np.full(W*W,-1,'i4');B=np.zeros((W*W,3),'f4');R.ras(len(I),pt(I),pt(A),W,W,pt(Z),pt(ID),pt(B));at=np.flatnonzero(ID>=0);X=(P[I[ID[at]]]*B[at][:,:,None]).sum(1);tr=cKDTree(X);print('texel mm',1e3*np.sqrt(np.median(np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1)/np.maximum(np.abs(np.linalg.det(np.stack([(U[I[:,1]]-U[I[:,0]])*n,(U[I[:,2]]-U[I[:,0]])*n],1))),1e-9))))
# the edge of the chin seen from the front: for each x the lowest front point of the skin, going round from the front (upper) to beneath (lower)
fr=X[(X[:,2]>.05)&(np.abs(X[:,0])<.075)];nrm=N[I[ID[at]]].mean(1)
def edge(x):
    d=abs(x-cx);k0=np.abs(X[:,0]-x)<.0018;q,nn=X[k0],nrm[k0];nn=nn/np.linalg.norm(nn,axis=1,keepdims=True);k=(nn[:,1]<-.5)&(nn[:,2]>-.08)&(nn[:,2]<.5)&(q[:,1]<1.439+(d/.05)**1.5*.033)&(q[:,2]>.095-d*.95);q=q[k]
    return np.median(q,0) if len(q)>5 else None
def snap(p):return X[tr.query(p)[1]]
cx=-.0045;rng=np.random.default_rng(24);S=[]
def stroke(a,b,w,k):S.append((snap(a),snap(b),w,k))
E={}
for x in np.arange(-.066,.0665,.001):
    e=edge(cx+x)
    if e is not None:E[round(x,3)]=e
xs=np.array(sorted(E));ed=np.array([E[k] for k in xs]);ed=cv2.GaussianBlur(ed.astype('f4'),(1,0),0) if False else np.stack([np.convolve(np.pad(ed[:,q],3,mode='edge'),np.ones(7)/7,'valid') for q in range(3)],1);at_e=lambda x:np.array([np.interp(x,xs,ed[:,q]) for q in range(3)]);print('chin edge',at_e(0).round(4),'at 20 mm',at_e(.02).round(4),at_e(-.02).round(4),'at 45',at_e(.045).round(4))
# the tip of the chin: rows standing on the edge, the upper ones fewer
g=lambda a:a[np.argsort(a)]
for x in np.linspace(-.0175,.0175,19)+rng.uniform(-.0006,.0006,19):
    e=at_e(x);l=rng.uniform(.0030,.0052);u=rng.uniform(.0010,.0032);lean=-.16*np.sign(x)*abs(x)/.0175+rng.uniform(-.10,.10);stroke(e+[0-lean*(u+l),u+l,.001],e+[0-lean*u,u,.001],rng.uniform(.00034,.00046),rng.uniform(.8,1.))
for x in np.linspace(-.0145,.0155,14)+rng.uniform(-.0009,.0009,14):
    e=at_e(x);u=rng.uniform(.0062,.0112);l=rng.uniform(.0026,.0048);lean=-.18*x/.0175+rng.uniform(-.12,.12);stroke(e+[-lean*(u+l),u+l,.001],e+[-lean*u,u,.001],rng.uniform(.00032,.00042),rng.uniform(.7,1.))
# just beneath: a fan that runs together toward the throat
for x in np.linspace(-.0150,.0150,20)+rng.uniform(-.0004,.0004,20):
    e=at_e(x);b=rng.uniform(.0012,.0028);l=rng.uniform(.0035,.0068);d=np.array([-.42*x/.015,-.05,-1.]);d/=np.linalg.norm(d);stroke(e+d*b,e+d*(b+l),rng.uniform(.00024,.00032),rng.uniform(.55,.85))
# along the lower jaw: tiny ones, farther and farther apart
for sg in(-1,1):
    for x in (.0215,.0248,.0285,.0330,.0385,.0450):
        x=sg*(x+rng.uniform(-.0008,.0008));e=at_e(x);l=rng.uniform(.0014,.0026);u=rng.uniform(.0010,.0024);stroke(e+[-sg*.0004,u+l,.0008*sg*0],e+[0,u,0],rng.uniform(.00024,.00030),rng.uniform(.45,.75))
a=np.zeros(len(X),'f4')
for p,q,w,k in S:
    m=np.array(tr.query_ball_point((p+q)/2,np.linalg.norm(q-p)/2+.0015));d=q-p;t=((X[m]-p)@d/max(d@d,1e-12)).clip(0,1);r=np.linalg.norm(X[m]-p-t[:,None]*d,axis=1);ww=w*np.interp(t,[0,.25,.75,1],[.45,1,.9,.35]);a[m]=np.maximum(a[m],k*np.clip((ww-r)/(.00012)+.5,0,1))
im=np.zeros(W*W,'f4');im[at]=a;im=cv2.resize(im.reshape(W,W),(n,n),interpolation=cv2.INTER_AREA);
# a thin border round each island carries the stroke on
cov=np.zeros(W*W,'f4');cov[at]=1;cov=cv2.resize(cov.reshape(W,W),(n,n),interpolation=cv2.INTER_AREA);v=np.where(cov>0,im/np.maximum(cov,1e-3),0);v=np.where(cov>0,v,cv2.dilate(v,np.ones((3,3),'u1')))[...,None]
tone=np.array([.46,.49,.56]);o=(T*(1-v)+T*tone*v).round().astype('u1');cv2.imwrite(f'{H}/plain/j-tex.png',o);print('strokes',len(S),'texels touched',int((np.abs(o.astype(int)-T).max(2)>0).sum()),'share %.3f %%'%(100*(np.abs(o.astype(int)-T).max(2)>0).mean()));np.save(f'{H}/plain/j-stubble.npy',np.array([np.r_[p,q,w,k] for p,q,w,k in S]))
