# bib.py : the corner in the outline of the bib rounded, inwards only (nothing gets larger): the front of the bodice as a height over angle and height, evened there. w/herbalist-b4.pkl -> w/herbalist-b5.pkl
from base import *
import pickle
from scipy.ndimage import gaussian_filter,map_coordinates,distance_transform_edt as edt
d=pickle.load(open('w/herbalist-b4.pkl','rb'));b=d['parts']['body'];names=[x.replace('mixamorig:','') for x in d['names']];P=b['P'].astype(float);F=b['F'];N=b['N'].astype(float);_,w=weld(P,2e-6);arm=np.array([('Arm' in x) or ('Hand' in x) for x in names]);WA=np.zeros(len(P));[np.add.at(WA,np.arange(len(P)),b['W'][:,k]*arm[b['J'][:,k]]) for k in range(4)]
Z0=.03;Y0,Y1,nY,nA=1.20,1.50,300,360;A0=1.35      # a millimetre, .43 degrees
af=(WA[F].max(1)<.35)&(P[F][...,1].max(1)>Y0)&(P[F][...,1].min(1)<Y1)&(P[F][...,2].max(1)>Z0)
def grid_(P):
    ph=np.arctan2(P[:,0],P[:,2]-Z0);r=np.hypot(P[:,0],P[:,2]-Z0);u=(ph+A0)/(2*A0)*nA;v=(P[:,1]-Y0)/(Y1-Y0)*nY;ok=af&(np.abs(ph[F]).max(1)<A0+.2);Q=ras(np.stack([u,v,r],1),F[ok],nA,nY);z=Q[0].copy();h=Q[1]>=0;ii=edt(~h,return_distances=False,return_indices=True);return z[ii[0],ii[1]],u,v,r,ph
H,u,v,r,ph=grid_(P);y=np.linspace(Y0,Y1,nY)[:,None];a=np.linspace(-A0,A0,nA)[None];mask=ss(1.268,1.305,y)*(1-ss(1.385,1.425,y))*(1-ss(.85,1.15,np.abs(a)))
T=H.copy()
for _ in range(2):S=gaussian_filter(T,(14,13));T=T+np.minimum(S-T,0)*mask*.75
D=gaussian_filter(T-H,(3,3))*1.;D=np.minimum(D,0);dl=map_coordinates(D,[v-.5,u-.5],order=1,mode='nearest');deep=map_coordinates(H,[v-.5,u-.5],order=1,mode='nearest')-r
on=(np.abs(ph)<A0)&(P[:,1]>Y0)&(P[:,1]<Y1)&(P[:,2]>Z0)&(WA<.35);dl=np.where(on,dl*(1-ss(.03,.06,deep)),0);k=np.zeros(w.max()+1);c=np.bincount(w);k=np.bincount(w,dl)/c;dl=k[w]*(1-ss(.1,.35,WA));dl=(np.bincount(w,dl)/c)[w]
P2=P.copy();P2[:,0]+=np.sin(ph)*dl;P2[:,2]+=np.cos(ph)*dl;print('moved most mm %.1f, corners %d'%(-dl.min()*1000,int((dl<-2e-4).sum())))
fn=lambda X:np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]])
def vn(X):n=np.zeros((w.max()+1,3));f=fn(X);[np.add.at(n,w[F[:,q]],f) for q in range(3)];return (n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-15))[w]
n0,n1=vn(P),vn(P2);v_=np.cross(n0,n1);c_=(n0*n1).sum(1)[:,None];Nn=N*c_+np.cross(v_,N)+v_*((v_*N).sum(1)[:,None])/(1+np.maximum(c_,-.9));Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-12;mo=np.linalg.norm(n1-n0,axis=1)>1e-6;b['P']=P2.astype(b['P'].dtype);b['N']=np.where(mo[:,None],Nn,N).astype(b['N'].dtype);pickle.dump(d,open('w/herbalist-b5.pkl','wb'))
e=P2[F];t=af&(dl[F].min(1)<-1e-3);L=np.linalg.norm(e-np.roll(e,1,1),axis=2).max(1);print('triangles there',int(t.sum()),'longest sides mm',np.percentile(L[t],(50,90,100))*1000)
