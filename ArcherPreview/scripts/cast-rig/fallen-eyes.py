# eyes.py R G B : the iris of the Fallen Saint in blood red, in place on her atlas and her faces' sheet. Nothing but iris texels change.
import sys;sys.path[:0]=['/home/claude/fallen/rig','/home/claude/fallen/heads','/home/claude/fallen/heads/tools','/home/claude/fallen']
import os;os.chdir('/home/claude/fallen')
import numpy as np,cv2,json,struct
from kit import R,pt
from look import G
G_=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s)
ss=lambda a,c,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(c-a),0,1))
T=np.array([float(v) for v in sys.argv[1:4]][::-1]);OUT='/home/claude/face14/'
def iris(im,where):
    c=G_(im,.7);b,g,r=c[...,0],c[...,1],c[...,2]
    m=(b-g>4)&(r-g>18)&(r<172)&(g<92)&where          # wine: more blue than green; lashes and lid are brown
    ring=(r<112)&(b>g-3)
    m=cv2.morphologyEx(m.astype('u1'),cv2.MORPH_OPEN,np.ones((3,3)));n,l,s,_=cv2.connectedComponentsWithStats(m);k=s[:,4]>=60;k[0]=False;m=k[l].astype('u1');m|=(cv2.dilate(m,np.ones((9,9)))&ring).astype('u1');return cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))*where.astype('u1')
def dye(im,m):
    o=im.astype('f4');lum=o@np.array([.114,.587,.299]);med=np.median(lum[m>0]);t=np.clip(lum/med,.12,1.45);w=G_(m.astype('f4'),1.)[...,None]
    # flat, no shine: the brighter half is pressed together, the dark ring and the shade under the lid stay
    t=np.where(t>1,1+(t-1)*.45,t**1.25);n=T*t[...,None];return (o*(1-w)+n*w).clip(0,255).round().astype('u1')
g=G('models/oa.glb');j=g.j;q=j['meshes'][0]['primitives'][0];a=q['attributes'];P=g.acc(a['POSITION']).astype(float);U=g.acc(a['TEXCOORD_0']);F=np.ascontiguousarray(g.acc(q['indices']).astype('i4').reshape(-1,3))
A=cv2.imread('atlas.png');S=2048;Z=np.full(S*S,-9e9,'f4');I=np.full(S*S,-1,'i4');B=np.zeros((S*S,3),'f4');uv=np.ascontiguousarray(np.c_[U*S,np.zeros(len(U))].astype('f4'));R.ras(len(F),pt(F),pt(uv),S,S,pt(Z),pt(I),pt(B));m=I>=0
p=np.zeros((S*S,3));p[m]=(P[F[I[m]]]*B[m][:,:,None]).sum(1);p=p.reshape(S,S,3);x=np.abs(p[...,0]+.003)
eye=(x>.012)&(x<.062)&(p[...,1]>1.455)&(p[...,1]<1.492)&(p[...,2]>.055);eye=cv2.dilate(eye.astype('u1'),np.ones((5,5)))>0
ma=iris(A,eye);oa=dye(A,ma);cv2.imwrite(OUT+'atlas-eyes.png',oa);print('atlas iris texels',int(ma.sum()),'eye texels',int(eye.sum()),'changed',int((oa!=A).any(2).sum()))
E=cv2.imread('models/faces-white.png',-1);h=E.shape[0];wh=np.zeros(E.shape[:2],bool);D=json.load(open('game/faces-fallen-elena.json'))
for n,(u,v,du,dv) in D['cells']['eyes'].items():
    if 'closed' in n:continue
    H,W=E.shape[:2];wh[int((v+dv*.33)*H):int((v+dv*.95)*H),int((u+du*.08)*W):int((u+du*.92)*W)]=1
wh[:,:]&=True
ms=iris(E[...,:3],wh);oe=E.copy();oe[...,:3]=dye(E[...,:3],ms);cv2.imwrite(OUT+'faces-eyes.png',oe);print('sheet iris texels',int(ms.sum()),'changed',int((oe!=E).any(2).sum()))
x0,x1=0,694;cv2.imwrite(OUT+'see.jpg',np.vstack([np.hstack([E[60:259,:694,:3],oe[60:259,:694,:3]]),np.hstack([E[330:510,:694,:3],oe[330:510,:694,:3]]),np.hstack([E[590:775,:694,:3],oe[590:775,:694,:3]])]))
e=np.argwhere(ma);crop=[(600,790,1630,1900)];cv2.imwrite(OUT+'seea.jpg',np.vstack([np.hstack([A[620:800,1660:1900],oa[620:800,1660:1900]]),np.hstack([A[480:660,180:420],oa[480:660,180:420]]),np.hstack([A[520:700,680:920],oa[520:700,680:920]]),np.hstack([A[740:920,1740:1980],oa[740:920,1740:1980]])]))
