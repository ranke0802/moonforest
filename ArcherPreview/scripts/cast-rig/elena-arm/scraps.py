from build import *;import build
def sleeves():
    SS=[]
    for a in(('Left','L',33,1),('Right','R',1,-1)):S=sleeve(*a);build.build(S);SS.append(S)
    build.I=np.vstack([np.delete(build.I,np.concatenate([S['drop'] for S in SS]),0)]+[S['tris'] for S in SS]);return SS
def inside(X,s,sg):
    A,E=[b.bind[b.ix[s+j]][:3,3] for j in('Arm','ForeArm')];u=unit(E-A);f=np.array([0,0,1.]);f=unit(f-(f@u)*u);o=np.cross(f,u);o*=np.sign(o[0]*sg);q=X-A;t=100*q@u;v=q-(q@u)[:,None]*u;r=100*np.linalg.norm(v,axis=1);ph=np.arctan2(v@o,v@f);rt=[r_[0] for r_ in ROWS];R=np.array([np.interp(t[i],rt,[radius(r_[1],ph[i:i+1])[0] for r_ in ROWS]) for i in range(len(X))]);return np.where((t>-2.6)&(t<22),R-r,-9)
if __name__=='__main__':
    sleeves();I=build.I;P=build.P;sl=np.isin(l,(1,33,3,38,39,40));other=~sl&(np.abs(P[:,0])>.05)&(P[:,1]>1.05)&(P[:,1]<1.36)
    k=np.flatnonzero(other);dep=np.full(len(P),-9.);
    for s,sg in(('Left',1),('Right',-1)):
        m=k[P[k,0]*sg>0];dep[m]=inside(P[m],s,sg)
    F=np.flatnonzero((dep[I]>.05).any(1));print('소매 속에 든 면',len(F))
    v,old_,ok=belong();import collections
    uvm=uv[I[F]].mean(1);col=T[(uvm[:,1]*1023).astype(int),(uvm[:,0]*1023).astype(int)][:,::-1].astype(int)
    for f,c in list(zip(F,col)):
        print(f,'겹',l[I[f][0]],'깊이',dep[I[f]].round(1),'자리',P[I[f]].mean(0).round(3),'색',c,'v',v[I[f]].astype(int),max(b.W[I[f]].sum(0).argsort()[-2:].tolist(),key=lambda i:0) and [b.J[i] for i in b.W[I[f]].sum(0).argsort()[-2:]])
