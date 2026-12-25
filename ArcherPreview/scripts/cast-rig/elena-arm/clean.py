# clean.py : 망토 속 찌꺼기(새 소매 자리에 든 면)를 걷고, 겉면이 안으로 꺼진 점은 이웃 자리로 편다
from scraps import *
def clean():
    I,P=build.I,build.P;sl=np.isin(l,(1,33,3,38,39,40,11));k=np.flatnonzero(~sl&(np.abs(P[:,0])>.05)&(P[:,1]>1.05)&(P[:,1]<1.36)&~touched);dep=np.full(len(P),-9.)
    for s,sg in(('Left',1),('Right',-1)):m=k[P[k,0]*sg>0];dep[m]=inside(P[m],s,sg)
    w=weld(P);n=w.max()+1;din=np.full(n,-9.);np.maximum.at(din,w,dep);Dt=din[w[I]];F=np.flatnonzero((Dt>.03).any(1)&~sl[I[:,0]]);far=F[(Dt[F].min(1)<-1.9)&((Dt[F]>.03).sum(1)==1)]
    sink=np.unique(w[I[far]][Dt[far]>.03]);X=np.zeros((n,3));X[w]=P;X0=X.copy();is_=np.zeros(n,bool);is_[sink]=1
    nb={q:set() for q in sink}
    for f in I[np.isin(w[I],sink).any(1)]:
        for a in w[f]:
            if a in nb:nb[a]|={x for x in w[f] if x!=a and (is_[x] or din[x]<-1.0)}
    for _ in range(80):
        for q in sink:
            if nb[q]:X[q]=np.mean([X[x] for x in nb[q]],0)
    print('편 점',len(sink),'최대 cm',(np.linalg.norm(X-X0,axis=1).max()*100).round(2),X0[sink].round(3).tolist())
    mv=np.flatnonzero(is_[w]);P[mv]=X[w[mv]];touched[mv]=1;din[sink]=-9
    v,_,_=belong();cen=np.abs(P[I].mean(1)[:,0]);drop=np.flatnonzero((din[w[I]]>.03).any(1)&~sl[I[:,0]]&(v[I].any(1)|np.isin(l[I[:,0]],(7,10,12,13,32,35,36))|(cen>.125)));print('걷은 찌꺼기 면',len(drop));build.I=np.delete(I,drop,0)
    # 편 점의 법선
    N=build.N;w=weld(P)
    for q in np.unique(w[mv]):
        f=build.I[(w[build.I]==q).any(1)];x=np.cross(P[f[:,1]]-P[f[:,0]],P[f[:,2]]-P[f[:,0]]);vs=np.flatnonzero(w==q);m=x.sum(0);N[vs]=unit(m) if np.linalg.norm(m)>0 else N[vs]
if __name__=='__main__':sleeves();clean();normals(np.unique(build.I[np.isin(l[build.I[:,0]],(1,33))])[:0]);
