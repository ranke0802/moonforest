"""Fits a few planes to the game's own two rocks (json {P,I} in metres at scale 1, made by look-lab/L1/tools/rockdump.mjs), so that the new rocks keep the surface one can stand on.
Prints plane lists for src/v03/look/ground-stones-grow.js and how far the new surface lies from the old one. Usage: fit_stones.py <folder with the json files>"""
import json,sys,numpy as np
from scipy.spatial import ConvexHull,cKDTree
D=sys.argv[1]
def load(id):
    d=json.load(open(f'{D}/{id}.json'));return np.array(d['P']).reshape(-1,3),np.array(d['I']).reshape(-1,3)
def surface(P,I,n,rng):
    T=P[I];c=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);a=np.linalg.norm(c,axis=1);k=rng.choice(len(I),n,p=a/a.sum());u,v=rng.random(n),rng.random(n);f=u+v>1;u[f]=1-u[f];v[f]=1-v[f]
    return T[k,0]+(T[k,1]-T[k,0])*u[:,None]+(T[k,2]-T[k,0])*v[:,None],c[k]/np.maximum(a[k],1e-12)[:,None]
def heights(P,I,xs,zs):
    """top of the old rock over a grid"""
    H=np.full((len(zs),len(xs)),-np.inf);T=P[I]
    for t in T:
        x0,x1=np.searchsorted(xs,t[:,0].min()),np.searchsorted(xs,t[:,0].max(),'right');z0,z1=np.searchsorted(zs,t[:,2].min()),np.searchsorted(zs,t[:,2].max(),'right')
        if x0>=x1 or z0>=z1:continue
        X,Z=np.meshgrid(xs[x0:x1],zs[z0:z1]);a,b,c=t;d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2])
        if abs(d)<1e-12:continue
        u=((b[2]-c[2])*(X-c[0])+(c[0]-b[0])*(Z-c[2]))/d;v=((c[2]-a[2])*(X-c[0])+(a[0]-c[0])*(Z-c[2]))/d;w=1-u-v;m=(u>=0)&(v>=0)&(w>=0);y=u*a[1]+v*b[1]+w*c[1];h=H[z0:z1,x0:x1];h[m]=np.maximum(h[m],y[m])
    return H
def fit(S,N,k,rng,steps=40,flat=.35):
    """k planes by clusters of points that look the same way and lie together"""
    size=np.ptp(S,0).max();i=[rng.integers(len(S))]
    for _ in range(k-1):
        d=np.min([1.4*((N-N[j])**2).sum(1)+((S-S[j])/size)**2@np.ones(3) for j in i],0);i.append(rng.choice(len(S),p=d/d.sum()))
    n=N[i].copy();c=S[i].copy()
    for _ in range(steps):
        d=np.stack([1.4*((N-n[j])**2).sum(1)+(((S-c[j])/size)**2).sum(1)*flat for j in range(k)]);l=d.argmin(0)
        for j in range(k):
            m=l==j
            if m.sum()<4:continue
            n[j]=N[m].mean(0);n[j]/=np.linalg.norm(n[j]);c[j]=S[m].mean(0)
    return n,(n*c).sum(1),l
def settle(pieces,S,rounds=30):
    """shift the planes until the solid's surface lies evenly on the points"""
    for _ in range(rounds):
        depth=np.stack([(S@n.T-d).max(1) for n,d in pieces]);w=depth.argmin(0)
        for q,(n,d) in enumerate(pieces):
            m=w==q
            if not m.any():continue
            g=S[m]@n.T-d;a=g.argmax(1);r=g.max(1)
            for j in range(len(d)):
                t=a==j
                if t.sum()>3:d[j]+=np.median(r[t])*.7
    return pieces
def top(pieces,X,Z):
    out=np.full(X.shape,-np.inf)
    for n,d in pieces:
        lo=np.full(X.shape,-np.inf);hi=np.full(X.shape,np.inf)
        for (a,b,c),e in zip(n,d):
            q=e-a*X-c*Z
            if b>1e-6:hi=np.minimum(hi,q/b)
            elif b<-1e-6:lo=np.maximum(lo,q/b)
            else:hi=np.where(q<0,-np.inf,hi)
        out=np.maximum(out,np.where(hi>lo,hi,-np.inf))
    return out
def tell(name,pieces,P,I,box):
    xs=np.linspace(P[:,0].min(),P[:,0].max(),90);zs=np.linspace(P[:,2].min(),P[:,2].max(),90);old=heights(P,I,xs,zs);X,Z=np.meshgrid(xs,zs);new=top(pieces,X,Z);m=np.isfinite(old)&np.isfinite(new);gy,gx=np.gradient(old);step=xs[1]-xs[0];flat=m&(1/np.sqrt(1+(gx/step)**2+(gy/step)**2)>.64);e=(new-old)[flat]
    print('//',name,'planes',[len(d) for _,d in pieces],'over the old top where one can stand: mean %.3f, half within %.3f, nine tenths within %.3f m at scale 1; covers %.2f of its ground'%(e.mean(),np.median(abs(e)),np.quantile(abs(e),.9),(np.isfinite(new)&np.isfinite(old)).sum()/np.isfinite(old).sum()))
    # into the form's own box: x,z over the width, y over the height
    out=[]
    for n,d in pieces:
        q=n*box;l=np.linalg.norm(q,axis=1);out.append([[round(float(v),3) for v in (*(a/s),e/s)] for a,s,e in zip(q,l,d)])
    print(' '+json.dumps(out).replace(' ','')+',')
rng=np.random.default_rng(12)
P,I=load('rock-01-mossy-boulder');box=np.array([3.43,2.2,3.61])
print('export const FITTED_BOULDERS=[')
for v in range(4):
    best=None
    for _ in range(10):
        S,N=surface(P,I,5000,rng);k=S[:,1]>.12;S,N=S[k],N[k];n,d,_l=fit(S,N,[15,17,13,16][v],rng);pc=settle([(n,d)],S);e=abs((S@n.T-d).max(1)).mean()
        if best is None or e<best[0]:best=(e,pc)
    n,d=best[1][0];pc=[(np.vstack([n,[0,-1,0]]),np.append(d,.32*2.2))];tell('boulder %d'%v,pc,P,I,box)
print('];')
P,I=load('rock-02-jagged-outcrop');box=np.array([4.75,4.5,3.46])
print('export const FITTED_CRAGS=[')
def inside(Q):# by the sign of the nearest face: good enough for a closed lump
    S,N=surface(P,I,20000,np.random.default_rng(1));t=cKDTree(S);d,i=t.query(Q,k=5);return ((Q[:,None]-S[i])*N[i]).sum(2).mean(1)<0
for v in range(2):
    best=None
    for _ in range(6):
        Q=rng.random((9000,3))*np.ptp(P,0)+P.min(0);Q=Q[inside(Q)];k=[5,6][v];c=Q[rng.choice(len(Q),k,False)]
        W=np.array([1,.55,1])
        for _i in range(25):l=(((Q[:,None]-c)*W)**2).sum(2).argmin(1);c=np.array([Q[l==j].mean(0) if (l==j).any() else c[j] for j in range(k)])
        S,N=surface(P,I,7000,rng);m=S[:,1]>.1;S,N=S[m],N[m];pc=[]
        for j in range(k):
            q=Q[l==j]
            if len(q)<60:continue
            h=ConvexHull(q);T=q[h.simplices];cc=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);s=np.sign((cc*h.equations[:,:3]).sum(1));I2=h.simplices.copy();I2[s<0]=I2[s<0][:,::-1];S2,N2=surface(q,I2,1500,rng);n,d,_l=fit(S2,N2,10,rng,30);pc.append((n,d+.05))
        pc=settle(pc,S,40);e=abs(np.stack([(S@n.T-d).max(1) for n,d in pc]).min(0)).mean()
        if best is None or e<best[0]:best=(e,pc)
    pc=[(np.vstack([n,[0,-1,0]]),np.append(d,.32*4.5*.5)) for n,d in best[1]];tell('crag %d'%v,pc,P,I,box)
print('];')
