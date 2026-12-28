# mask.py : which texels are his hair. By colour, then by triangle; what lies on the face itself (brows, lashes, lids) is not. -> w/hair.npy
from jj import *
import scipy.sparse as sp;from scipy.sparse.csgraph import connected_components as cc
D=np.load('w/field.npz');h,Q,p,hair,frac=(D[k] for k in('h','Q','p','hair','frac'));H=load('joachim-head',tex='/home/claude/wt/out-heads/plain/j-tex.png');F=H.F;c=H.P[F].mean(1);t=H.tex[...,::-1].astype(float)
_,w=weld(H.P,2e-6);G=w[F];K=w.max()+1
skin=(t[...,0]>165)&h;sf=np.bincount(Q[skin],minlength=len(F))/np.maximum(np.bincount(Q[h],minlength=len(F)),1)
# the face's own surface in front: depth of the skin, bridged under the locks
from scipy.interpolate import RBFInterpolator
front=(c[:,2]>.045)&(c[:,1]>1.445)&(c[:,1]<1.60)&(sf>.95)&(np.abs(H.N[F].mean(1)[:,2])>.45);q=c[front];q=q[np.random.default_rng(0).permutation(len(q))[:1500]]
from scipy.spatial import cKDTree
# outermost skin only
d=RBFInterpolator(q[:,:2],q[:,2],neighbors=40,smoothing=1e-7,kernel='thin_plate_spline')
box=(np.abs(p[...,0])<.075)&(p[...,1]>1.500)&(p[...,1]<1.600)&(p[...,2]>.03)&h;zf=np.zeros(h.shape);zf[box]=d(p[box][:,:2].astype(float));high=p[...,2]-zf
onface=box&(high<.0042)&(p[...,1]<1.551)&(p[...,0]>-.059)&(p[...,0]<.0435)
m=hair.copy()
# holes and strokes of another brown inside hair triangles
tri=(frac>.5)&(sf<.12);m|=h&tri[np.maximum(Q,0)]&~skin
m=cv2.morphologyEx(m.astype('u1'),cv2.MORPH_CLOSE,np.ones((5,5)))>0
green=(t[...,1]>t[...,2]+18)&(t[...,1]>t[...,0]-14);green|=(np.linalg.norm(p-np.array([.025,1.49,-.04]),axis=-1)<.020)&(t[...,0]-t[...,1]<27);green=cv2.dilate(cv2.morphologyEx(green.astype('u1'),cv2.MORPH_OPEN,np.ones((5,5))),np.ones((7,7)))>0
violet=(np.abs(t[...,0]-t[...,2])<24)&(t[...,0]<110)&(p[...,1]<1.47)
neck=(p[...,1]<1.452)&(p[...,2]>-.052)
m&=h&~green&~violet&~onface&~skin&~neck
np.save('w/hair.npy',m);print('hair texels',m.sum()/h.sum(),'on the face, left out',(hair&onface).sum())
x=H.tex.copy();x[m]=(x[m]*.35+np.array([200,60,200])*.65).astype('u1');x[hair&onface]=(0,255,255);H.tex=x
grid([[view([H],y,q,s,a,1000,light=0.25,back=1.) for y,q,s,a in((0,0,.16,(0,1.545,0)),(45,0,.16,(0.03,1.545,0)),(-45,0,.16,(-.03,1.545,0)))],[view([H],y,q,s,a,1000,light=.25,back=1.) for y,q,s,a in((90,0,.33,(0,1.565,.02)),(180,0,.33,(0,1.565,0)),(-90,0,.33,(0,1.565,.02)))]],'w/mask.jpg')
