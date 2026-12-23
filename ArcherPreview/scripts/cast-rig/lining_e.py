# lining_e.py : the inside of Elena's skirts, seen when she falls or from low behind her in a run: every face that nobody sees from level or from above gets one warm shade
# of the skirt's own cloth, a little deeper to the middle. It had been a patchwork. The last step of body_back.sh. In and out: e-mesh.pkl, e-tex-body.png
import pickle,numpy as np,cv2
from wrapmap import seen,texmap
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];T=cv2.imread('e-tex-body.png');W=T.shape[0];P,I=S['P'],S['i'];pt=np.rint(S['part'][I[:,0]]).astype(int);y=P[I][:,:,1]
if S.get('lining'):raise SystemExit('done before')
v=seen(S,(2,8,10,22,24),els=(0,12,28,50));q=np.isin(pt,(1,20,21))&(y.max(1)<.675)&(y.min(1)>.285)&(v<3e-6);print('lining faces',q.sum())
use=cv2.dilate((texmap(S,W)[0]>=0).astype('u1'),np.ones((5,5),'u1'))
for u_,v_ in np.unique(np.rint(S['uv'][np.unique(I)]*W).astype(int),axis=0):use[max(v_-4,0):v_+5,max(u_-4,0):u_+5]=1
J=cv2.integral(use).astype(np.int64);h_,w_=72,14;k=np.argwhere(J[h_:,w_:]-J[:-h_,w_:]-J[h_:,:-w_]+J[:-h_,:-w_]==0)
if not len(k):raise SystemExit('no room')
ty,tx=k[0];col=np.array([163,176,207.]);t=np.linspace(0,1,h_)[:,None,None];T=T.astype('f4');T[ty:ty+h_,tx:tx+w_]=col*(.90+.10*np.clip(t*1.3,0,1));print('strip at',tx,ty)
f=I[q];r=np.hypot(P[f][:,:,0]-.003,P[f][:,:,2]+.005).mean(1);o=len(P);keys=[a for a,b in S.items() if hasattr(b,'shape') and b.shape[:1]==P.shape[:1] and a not in('V','F')]
for a in keys:S[a]=np.concatenate([S[a],S[a][f.ravel()]])
S['uv'][o:]=np.c_[np.full(f.size,(tx+w_/2)/W),np.repeat((ty+5+(h_-10)*np.clip(r/.24,0,1))/W,3)];I=I.copy();I[q]=o+np.arange(f.size).reshape(-1,3);u,ix=np.unique(I,return_inverse=True)
for a in keys:S[a]=S[a][u]
S['i']=ix.reshape(-1,3).astype('i4');S['lining']=1;pickle.dump(M,open('e-mesh.pkl','wb'));cv2.imwrite('e-tex-body.png',T.clip(0,255).astype('u1'));print('body now',len(u),len(S['i']))
