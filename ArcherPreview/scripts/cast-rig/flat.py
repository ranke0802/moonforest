# flat.py e|j out.jpg [pre] : the painted model flat, in the painting's pose, beside the painting (front, 45, 90)
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
from bakelib import *
import pickle
from placing import place
who,out=sys.argv[1:3];pre=sys.argv[3] if len(sys.argv)>3 else who+'-tex'
S=pickle.load(open(who+'-mesh.pkl','rb'));V=pickle.load(open(who+'-views.pkl','rb'));T={s:cv2.imread(f'{pre}-{s}.png').astype('f4') for s in('head','body')};S0=T['head'].shape[0]
Pv=np.vstack([S[s]['rest'] for s in('head','body')]);nh=len(S['head']['rest']);Fv=np.vstack([S['head']['i'],S['body']['i']+nh]);UV=np.vstack([S[s]['uv'] for s in('head','body')]);sh=np.r_[np.zeros(len(S['head']['i']),int),np.ones(len(S['body']['i']),int)]
K=4;o=[]
if len(sys.argv)>4:
    from warp import warp
    from scipy.spatial import cKDTree
    D=pickle.load(open(who+'-rig0.pkl','rb'));pt=np.rint(np.r_[S['head']['part'],S['body']['part']]).astype(int);sat=cKDTree(D['rest'][D['sat']]).query(Pv)[0]<.002 if who=='e' else None;Pv=warp(who,Pv,pt,sat,sys.argv[4]=='yaw')
for v in V:
    H,W=v['im'].shape[:2];P3=place(v,Pv);px=np.c_[P3[0]*K,P3[1]*K,P3[2]];i,bc,z=ras(px,Fv,W,H);uv=interp(UV,Fv,i,bc)*S0;h=(sh[np.maximum(i,0)]==0);c=np.where(h[...,None],sample(T['head'],uv[...,0],uv[...,1],cv2.INTER_LINEAR),sample(T['body'],uv[...,0],uv[...,1],cv2.INTER_LINEAR));c[i<0]=243
    o.append(np.vstack([v['im'],c]))
h=max(a.shape[0] for a in o);cv2.imwrite(out,np.hstack([cv2.copyMakeBorder(a,0,h-a.shape[0],0,0,cv2.BORDER_CONSTANT,value=(243,)*3) for a in o]).clip(0,255).astype('u1'),[1,92])
