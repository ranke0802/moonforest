# capefit.py : does the sleeve stay under the cape? The running and walking clips, each arm, for a way of weighting the cape.
import sys;sys.path.insert(0,'/home/claude/work/rig')
import numpy as np
from g import *
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
import os;R=Rig(os.environ.get('GLB','e29.glb'));g=R.g;pr=g.j['meshes'][0]['primitives'][1];A=pr['attributes'];P=g.acc(A['POSITION']);J=g.acc(A['JOINTS_0']).astype(int);W=g.acc(A['WEIGHTS_0']);I=g.acc(pr['indices']).astype(int).reshape(-1,3)
import pickle;S=pickle.load(open('e-mesh.pkl','rb'))['body'];rest=S['rest'];part=np.rint(S['part']).astype(int);W62=S['W'][:,:62];ix=R.ix
bind=np.array([np.linalg.inv(m) for m in R.ibm]);US=np.linalg.norm(rest-rest.mean(0))/np.linalg.norm(P-P.mean(0))
if __name__=='__main__':
    print('US',US,[ (n,(bind[ix[n]][:3,3]).round(3)) for n in('LeftArm','LeftForeArm','LeftShoulder')])
def swing(q0,q1):
    # shortest turn between two directions
    a=q0/np.linalg.norm(q0);b=q1/np.linalg.norm(q1);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
nrm=lambda M:M[:3,:3]/np.linalg.norm(M[:3,:3],axis=0)
def pose(clip,t):
    w=R.world(clip,t);S_=np.einsum('jab,jbc->jac',w,R.ibm);ex={}
    for sd in('Left','Right'):
        sh,ar,fo=ix[sd+'Shoulder'],ix[sd+'Arm'],ix[sd+'ForeArm']
        # the arm's direction as bound and now, both in the shoulder's frame
        T=nrm(w[sh])@nrm(bind[sh]).T;d0=T@(bind[fo][:3,3]-bind[ar][:3,3]);d1=w[fo][:3,3]-w[ar][:3,3];Q=swing(d0,d1);full=nrm(w[ar])@nrm(bind[ar]).T
        # twist left over
        tw=Q.T@full@T.T if False else (Q@T).T@full;ex[sd]=(Q,T,np.degrees(np.arccos(np.clip((np.trace(tw)-1)/2,-1,1))),np.degrees(np.arccos(np.clip(d0@d1/np.linalg.norm(d0)/np.linalg.norm(d1),-1,1))))
        sc=np.linalg.norm(S_[sh][:3,:3],axis=0).mean();M=np.eye(4);M[:3,:3]=Q@T*sc;M[:3,3]=w[ar][:3,3]-M[:3,:3]@bind[ar][:3,3];ex[sd+'M']=M
    return S_,ex
if __name__=='__main__':
    for c in('Running','Casual_Walk'):
        for t in np.linspace(0,1,9)[:8]:
            _,e=pose(c,t);print(c,round(t,2),'L twist %.0f swing %.0f'%e['Left'][2:],'R twist %.0f swing %.0f'%e['Right'][2:])
Rr=np.hypot(rest[:,0],rest[:,2]);capeV=(part==1)&(rest[:,1]>1.07)&(rest[:,1]<1.345)&(Rr>.085)&((W62[:,ix['cloth_cape']]>.02)|(W62[:,ix['LeftArm']]+W62[:,ix['RightArm']]>.02))
capeF=I[capeV[I].all(1)];slv=np.flatnonzero((part==2)&(rest[:,1]>1.04));Nn=S['N']
def rays(o,d,T,far):
    # first hit distance of rays on triangles (n,3,3)
    a=T[:,0];e1=T[:,1]-a;e2=T[:,2]-a;out=np.full(len(o),np.inf)
    for s in range(0,len(o),64):
        O=o[s:s+64,None];D_=d[s:s+64,None];p=np.cross(D_,e2[None]);det=(e1[None]*p).sum(2);det=np.where(abs(det)<1e-12,1e-12,det);tv=O-a[None];u=(tv*p).sum(2)/det;q=np.cross(tv,e1[None]);v=(D_*q).sum(2)/det;t=(e2[None]*q).sum(2)/det
        ok=(u>=-1e-4)&(v>=-1e-4)&(u+v<=1.0001)&(t>1e-5)&(t<far);out[s:s+64]=np.where(ok,t,np.inf).min(1)
    return out
def skin(S_,ex,wt):
    M=np.einsum('vj,jab->vab',wt[:,:62],S_[:62])
    if wt.shape[1]>62:M+=np.einsum('v,ab->vab',wt[:,62],ex['LeftM'])+np.einsum('v,ab->vab',wt[:,63],ex['RightM'])
    H=np.c_[P,np.ones(len(P))];return np.einsum('vab,vb->va',M,H)[:,:3],M[:,:3,:3]
def score(wt,clip,t):
    S_,ex=pose(clip,t);Q,M=skin(S_,ex,wt);n=np.einsum('vab,vb->va',M,Nn);n/=np.linalg.norm(n,axis=1,keepdims=True);T_=Q[capeF];s=slv;o=Q[s];up=rays(o,n[s],T_,.10*sc_(Q));dn=rays(o,-n[s],T_,.045*sc_(Q));poke=np.isfinite(dn)&~np.isfinite(up);return poke,np.isfinite(up),Q
sc_=lambda Q:np.linalg.norm(Q-Q.mean(0))/np.linalg.norm(P-P.mean(0))
def full(wt,show=True):
    tot=0;L=[]
    for c,ts in(('Running',np.linspace(0,1,9)[:8]),('Casual_Walk',np.linspace(0,1,5)[:4])):
        for t in ts:
            k,u,_=score(wt,c,t);x=P[slv,0]>0;L.append((k&x).sum());L.append((k&~x).sum());tot+=k.sum()
    return tot,L
def newW(a0=20,a1=48,b0=1.315,b1=1.25,b2=1.255,b3=1.16,top=.55,low=.40,mix=1.0,fr=(24,52)):
    wt=np.c_[W62,np.zeros((len(W62),2))];
    for sd,k,nm in((1,62,'LeftArm'),(-1,63,'RightArm')):
        m=capeV&(rest[:,0]*sd>.02);x=rest[m,0]*sd;z=rest[m,2]+.01;ang=np.degrees(np.arctan2(x,abs(z)));bk=ss(.02,-.03,rest[m,2]);y=rest[m,1]
        fa=(ss(*fr,ang)*(1-bk)+ss(a0,a1,ang)*bk)*(top*ss(b0,b1,y)+low*ss(b2,b3,y));w=wt[m].copy();w[:,ix[nm]]=0;w[:,62:]=0;w/=np.maximum(w.sum(1,keepdims=True),1e-6);w*=(1-fa)[:,None];w[:,k]=fa*mix;w[:,ix[nm]]=fa*(1-mix);wt[m]=w
    return wt
if __name__=='__main__':
    print('cape',capeV.sum(),len(capeF),'sleeve',len(slv));k,u,_=0,0,0
    import time;t0=time.time()
    print('now',full(np.c_[W62,np.zeros((len(W62),2))]),round(time.time()-t0,1))
    for a in((28,56),(20,48),(12,40)):
        for hb in((1.315,1.25,1.255,1.16),(1.33,1.28,1.30,1.22)):print(a,hb,'swing',full(newW(*a,*hb)),'full',full(newW(*a,*hb,mix=0.))[0])
