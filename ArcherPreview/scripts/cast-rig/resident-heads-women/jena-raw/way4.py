# way4.py : where the plait lies: given places, then out of the cloth (a finger's weight in it), evened, hanging -> w/way.npz
from base import *
import pickle
from thinlib import apart
from scipy.spatial import cKDTree
b=pickle.load(open('w/herbalist-b6.pkl','rb'))['parts']['body'];rb=pickle.load(open('w/herbalist-rb.pkl','rb'));f0=len(pickle.load(open('w/herbalist-l3.pkl','rb'))['F'])-len(rb['bow']['F']);F=np.concatenate([b['F'][:f0],b['F'][f0+len(rb['bow']['F']):]]);P=b['P'].astype(float);T=P[F];T=T[(T[...,0].max(1)>0)&(T[...,1].max(1)>1.15)];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-15;M=T.mean(1);tr=cKDTree(M)
G=np.array([[-.002,1.604,.006],[.004,1.583,.002],[.026,1.562,-.010],[.062,1.550,-.014],[.094,1.546,.008],[.117,1.543,.044],[.130,1.522,.090],[.139,1.478,.138],[.146,1.425,.165],[.151,1.370,.182],[.155,1.322,.190]])
wd=[.030,.046,.056,.070,.076,.078,.077,.074,.069,.063,.050];dp=[.028,.036,.044,.056,.062,.064,.063,.060,.056,.050,.042]
look=np.array([[0,0,-1],[0,.05,-1],[.05,.25,-1],[.15,.8,-.7],[.35,1,-.1],[.45,1,.4],[.38,.6,.8],[.30,.25,.95],[.25,.1,.97],[.22,.05,.98],[.20,.0,1]],float);look/=np.linalg.norm(look,axis=1,keepdims=True)
from scipy.interpolate import CubicSpline
L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(G,axis=0),axis=1))];s=np.linspace(0,L[-1],60);C=CubicSpline(L,G)(s);r=np.interp(s,L,dp)*.5-.0015;keep=ss(.03,.06,s);C0=C.copy()
for it in range(120):
    d=apart(C,T);j=tr.query(C,k=6)[1];nn=n[j].mean(1);nn/=np.linalg.norm(nn,axis=1,keepdims=True);sg=np.sign(((C-M[j[:,0]])*n[j[:,0]]).sum(1));h=d*sg;need=np.where(h<r,np.minimum(r-h,.004),0);far=np.where((h>r+.002)&(s>.20),np.minimum(h-r-.002,.0012),0)
    C=C+(need*keep)[:,None]*nn-(far*keep)[:,None]*np.array([.0,.12,1.])
    C[1:-1]=C[1:-1]+((C[2:]+C[:-2])/2-C[1:-1])*.45*keep[1:-1,None]
    if it<100:C[1:-1]=C[1:-1]*(1-.02)+C0[1:-1]*.02
print('most in the cloth mm %.1f'%((r-h)[s>.05].max()*1000),'moved',np.linalg.norm(C-C0,axis=1).max().round(3))
S2=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))];k=np.r_[0,.018,.04,.07,.105,.14,.175,.21,.25,.29,.33,.37,.41,.45,.49];k=np.r_[k[k<S2[-1]-.02],S2[-1]];I=lambda v:np.stack([np.interp(k,S2,np.interp(s,L,v[:,i])) for i in range(v.shape[1])],1)
Wy=np.stack([np.interp(k,S2,C[:,i]) for i in range(3)],1);np.savez('w/way.npz',WAY=Wy,WIDE=I(np.array(wd)[:,None])[:,0],DEEP=I(np.array(dp)[:,None])[:,0],LOOK=I(look));print(np.c_[k,Wy,np.interp(k,S2,(h-r)*1000)].round(3))
