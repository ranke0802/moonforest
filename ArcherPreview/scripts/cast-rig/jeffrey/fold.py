import sys;sys.path.insert(0,'/home/claude/neck');sys.argv=['x'];from nk import *
import pickle
ns=load('/home/claude/faces/r3/youth.glb','Idle_Stand');d=pickle.load(open('new.pkl','rb'));V,F,w,N=d['V'],d['F'],d['w'],d['N'];nm=ns['nm'];X=ns['world'](.3)@ns['IB'];M4=[X[nm.index(k)] for k in('Head','Neck','Spine2')]
P=sum(w[:,k,None]*(np.c_[V,np.ones(len(V))]@M4[k].T)[:,:3] for k in range(3));Q=sum(w[:,k,None]*(N@M4[k][:3,:3].T) for k in range(3))
fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);a=np.linalg.norm(fn,axis=1);fn/=a[:,None]+1e-15;dt=(fn*Q[F].mean(1)).sum(1)
fb=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);fb/=np.linalg.norm(fb,axis=1,keepdims=True)+1e-15;db=(fb*N[F].mean(1)).sum(1)
c=V[F].mean(1);nk=(c[:,1]<1.60)&(c[:,2]<.075)&(c[:,2]>-.03);print('against their normals: bind',((db<0)&nk).sum(),'posed',((dt<0)&nk).sum())
for i in [j for j in np.flatnonzero((dt<.1)&nk&(db>.1))][:14]:print(i>=len(F)-8*93,c[i].round(3),'posed',P[F[i]].mean(0).round(3),'dot',dt[i].round(2),db[i].round(2),'mm2',(a[i]*5e5).round(1))
y=P[F].mean(1);print('x right side front ticks region: verts of strip on -x');
k=np.arange(len(V)-5*94,len(V)).reshape(5,94);import math
for r in range(5):
    q=P[k[r]];s=q[:,0]<-.02;print(r,q[s][:,[0,1,2]].round(3)[::5].tolist()[:8])
