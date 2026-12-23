# The skirt as one sheet: which corners belong to it, which hang on it (inner hem, lining, bag, buttons), and how.
import numpy as np,json
P=np.fromfile('POSITION.bin','f4').reshape(-1,3).astype(float);J=np.fromfile('JOINTS_0.bin','u1').reshape(len(P),-1);W=np.fromfile('WEIGHTS_0.bin','u1').reshape(len(P),-1)/255.;W/=W.sum(1,keepdims=True)
I=np.fromfile('INDEX.bin','u2').reshape(-1,3).astype(int);S=json.load(open('skin.json'));nm=S['names'];UV=np.fromfile('TEXCOORD_0.bin','u2').reshape(-1,2)/65535.
sk=[i for i,n in enumerate(nm) if n.startswith('cloth_sk')];w=(W*np.isin(J,sk)).sum(1)
_,first,inv=np.unique(np.round(P*20000).astype(int),axis=0,return_index=True,return_inverse=True);inv=inv.ravel()
Q=P[first];n=len(Q);T=inv[I];T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
wq=np.zeros(n);wq[inv]=w
def comps(T,n):
    par=np.arange(n)
    def f(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in T:
        x,y=f(a),f(b)
        if x!=y:par[x]=y
        x,y=f(b),f(c)
        if x!=y:par[x]=y
    return np.array([f(i) for i in range(n)])
if __name__=='__main__':
    act=wq>0;TS=T[act[T].all(1)];c=comps(TS,n);ids,cnt=np.unique(c[np.unique(TS)],return_counts=True);main=ids[cnt.argmax()];M=TS[c[TS[:,0]]==main]
    print('main',len(np.unique(M)),'tris',len(M))
    # layers: a ray outward from every corner of the main sheet: is there another part of it further out?
    cx,cz=-.0032,-.0161;tri=Q[M];v=np.unique(M);hit=np.zeros(n)
    for a in v:
        p=Q[a];d=np.array([p[0]-cx,0,p[2]-cz]);r=np.hypot(d[0],d[2]);d/=r;o=p+d*.0015
        e1=tri[:,1]-tri[:,0];e2=tri[:,2]-tri[:,0];h=np.cross(d,e2);det=(e1*h).sum(1);ok=np.abs(det)>1e-12;s=o-tri[:,0];u=(s*h).sum(1)/np.where(ok,det,1);q=np.cross(s,e1);vv=(q*d).sum(1)/np.where(ok,det,1);t=(e2*q).sum(1)/np.where(ok,det,1)
        g=ok&(u>=0)&(vv>=0)&(u+vv<=1)&(t>1e-4)&(t<.15)&~(M==a).any(1)
        if g.any():hit[a]=t[g].min()
    inner=hit>0;print('inner corners',inner[v].sum(),'gaps',np.percentile(hit[inner],[5,50,95]).round(3))
    np.savez('cloth.npz',Q=Q,inv=inv,T=T,M=M,inner=inner,hit=hit,wq=wq,comp=c,main=main)
    y=Q[v][:,1];
    for lo in np.arange(.28,1.0,.06):
        m=(y>=lo)&(y<lo+.06);print('%.2f'%lo,m.sum(),'inner',inner[v][m].sum())
    # open edges
    import collections
    ec=collections.Counter(tuple(sorted(e)) for t in M for e in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])));b=[e for e,k in ec.items() if k==1];m3=[e for e,k in ec.items() if k>2];bb=np.unique(b);print('open edges',len(b),'over 2',len(m3));print(np.histogram(Q[bb][:,1],bins=np.arange(.28,1.02,.06)))
    el=np.array([np.linalg.norm(Q[a]-Q[b]) for a,b in ec]);print('edge',np.percentile(el,[5,50,95,100]).round(3))
