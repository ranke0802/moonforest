# people.py : the three of heads3 (hair3.py, place.py, headthin.py). raw: the generated head's own units; S, at: its size and place on the body, metres.
import numpy as np,jena
DARK=dict(shade=(.74,.72,.72),deep=(.50,.48,.48),stroke=(.62,.60,.60),light=(1.42,1.38,1.36),shine_a=.6,stroke_a=.7)   # dark hair: its shade goes down, its shine far up
MARKS=dict(elder=[(429.3, 562.4, -0.0977, 0.4463), (621.3, 560.1, 0.1034, 0.4463), (454.4, 709.1, -0.0759, 0.2877), (597.5, 706.7, 0.0791, 0.2853), (508.0, 655.5, -0.019, 0.3458), (543.8, 655.5, 0.0222, 0.3458), (480.6, 473.0, -0.0444, 0.5384), (375.7, 500.4, -0.1449, 0.5178), (570.0, 473.0, 0.0525, 0.5396), (682.1, 496.9, 0.1675, 0.5142), (524.7, 832.0, 0.0016, 0.1641), (524.7, 349.0, 0.004, 0.6716), (373.3, 709.1, -0.1655, 0.2853), (683.3, 709.1, 0.17, 0.2853), (363.7, 569.6, -0.1776, 0.4391), (691.7, 569.6, 0.1821, 0.4391)])
def elder_nape(P,raw,N,U,F,col,w,S,at):
    # her back hair would lie on the hood: it ends a little higher
    y=raw[:,1];k=np.clip((-.03-raw[:,2])/.08,0,1)*(np.hypot(raw[:,0],raw[:,2])>.10);hair=np.zeros(w.max()+1,bool);hair[w[F[(col[:,0]<222)&(col[:,0]-col[:,2]<76)]].ravel()]=1;k=k*hair[w];raw=raw.copy();raw[:,1]=y+k*np.maximum(.36-y,0)*.42;return raw,N,U,F,np.ones(len(F),bool),{}
lum=lambda c:c@np.array([.299,.587,.114])
A='/home/claude/ranke0802/moonforest/ArcherPreview/'
P={
 'herbalist':dict(tipdiff=17,least=1.594,lowgone=-9,net=20000,tile=(.10,.18,1.6),axis=(0,.075),collar=(1.555,.085,.035),iscloth=lambda c:(c[:,0]-c[:,2]<50)&(lum(c)>140),trim=[(lambda p:(p[:,2]>.06)&(p[:,0]<.13),1.556,.045)],tuck=(lambda p:(p[:,2]<=.06)&(p[:,0]<.072),1.592,[1.55,1.590,1.625,1.65],[.050,.054,.085,.3]),head='herbalist-tripo.glb',src=A+'public/assets/content/670617e944b46a2e6c7b1d511fe280526e2ccdfe8fca56738d1d315b9630a145.gltf',mat='herbalist-head',dump='herbalist',
  S=.347,at=(-.0073,1.673-.495*.347,.180-.311*.347),new=dict(eye=.495,chin=.165,mid=.021,front=.311),
  hair=lambda c:(c[...,0]<240)&(c[...,0]-c[...,2]>58)&(c[...,1]<c[...,0]*.835)&(c[...,1]>c[...,2]+18),
  draw=lambda c:(c[...,0]-c[...,2]>42)&(c[...,1]<c[...,0]*.86)&(lum(c)<205)&(lum(c)>45),
  keep=[(-.11,.565,.10,.04),(.15,.578,.135,.03),(-.11,.495,.10,.065),(.155,.495,.105,.065),(.02,.29,.09,.02),(.02,.39,.03,.03),(.02,.16,.05,.02)],
  other=lambda c:(c[...,0]-c[...,1]>28)&(c[...,2]>c[...,1]+4),tone=(226,185,141),hairtone=(226,185,141),keepdark=138,touch=jena.touch,shade=.05,trust=(.4,.0,.2,.0),ink=(140,94,58),
  reshape=jena.raw_as_it_is,browgap=.006,evenskin=True,blush=[(-.125,.405,.085,.045),(.17,.405,.085,.045)],mouth=(.29,.385),cap=lambda p:p[0]>.062 and p[1]>1.53,tookskin=lambda c:(c[...,2]>238)&(c[...,1]>204),fringe=[(.20,.42,.80),(.30,-1,9)],eyes=[(-.11,.495,.10,.065),(.155,.495,.105,.065)],fine=(2.4,1.25,.85),iris=[(-.107,.489,.046),(.151,.489,.046)],slim=([1.50,1.565,1.60],[.84,.88,1.]),neckaxis=(.02,0),neckwide=.25,neckcut=.045,bend=(1.50,1.585),
  kill=lambda t,m,Q,lo,hi:(lambda c:((lo>.5)|(np.hypot(m[:,0],m[:,2]-.08)<.075)&(m[:,1]>1.50)&(c[:,0]-c[:,2]>50))&~((m[:,1]<1.60)&(np.hypot(m[:,0],m[:,2]-.08)<.078)&(c[:,0]-c[:,2]<48)&(lum(c)>150))&~((m[:,0]>.045)&(Q[...,1].max(1)<1.635)&(m[:,2]<.06)&(c[:,2]<c[:,1]-8)&(c[:,0]<215)))(np.median(t,1))),
 'elder':dict(browskip=True,tipdiff=24,hairdraw=dict(shade=(.87,.835,.83),deep=(.71,.655,.65),stroke=(.72,.665,.66),light=(1.075,1.08,1.085)),least=1.546,axis=(0,.028),collar=(1.515,.085,.035),iscloth=lambda c:(lum(c)<125)&(c[:,0]-c[:,2]<40),trim=[(lambda p:p[:,2]>.0,1.540,.06)],tuck=(lambda p:p[:,2]<=.0,1.545,[1.50,1.535,1.57,1.60],[.046,.050,.078,.3]),head='elder-tripo.glb',src=A+'public/assets/content/d7d1702378fa7238fef73d7566bd27db2cb1631963618fdc7f71e7dcdf7b3015.gltf',mat='elder-head',dump='elder',
  S=.42,at=(0,1.621-.45*.42,.170-.361*.42),new=dict(eye=.45,chin=.165,mid=0,front=.30),
  hair=lambda c:(c[...,0]<222)&(c[...,0]-c[...,2]<76)&(lum(c)>60),
  draw=lambda c:(c[...,0]-c[...,2]>4)&(c[...,0]-c[...,2]<62)&(lum(c)<196)&(lum(c)>50),
  keep=[(-.10,.54,.09,.035),(.10,.54,.09,.035),(-.10,.45,.11,.06),(.10,.45,.11,.06),(0,.28,.11,.03),(0,.355,.04,.03),(0,.16,.06,.02)],other=None,still=[(0,.283,.095,.03)],tone=(192,178,170),ink=(104,94,92),skin=(1.03,1.075,1.10),touch=lambda P,pic,H,O:__import__('facelines').lines(pic,H,O,P.P['elder'],fine=.95,blush=1.1,groove=.38,marks=MARKS['elder']),reshape=elder_nape,shade=.07,trust=(.6,.1,.3,.1),keepdark=150,
  tookskin=lambda c:(c[...,2]-c[...,0]>82),fringe=[(.10,.30,.80),(.28,-1,9)],eyes=[(-.10,.45,.10,.05),(.10,.45,.10,.05)],iris=[(-.10,.447,.036),(.10,.447,.036)],fine=(2.4,1.25,.85),
  neckaxis=(0,.02),neckwide=.25,neckcut=.03,bend=(1.45,1.53),slim=([1.43,1.50,1.53],[.80,.88,1.]),
  kill=lambda t,m,Q,lo,hi:(lo>.5)|((m[:,1]>1.43)&(np.hypot(m[:,0],m[:,2])<.16)&(lum(np.median(t,1))>135)),chips=40),
 'halian':dict(browskip=True,hairdraw=DARK,axis=(0,0),head='halian-tripo.glb',src=A+'src/v03/models/halian.glb',mat='chief-son-head',dump='halian',
  S=.325,at=(0,1.66-.515*.325,.114-.373*.325),new=dict(eye=.515,chin=.185,mid=0,front=.33),
  hair=lambda c:(lum(c)<78),
  draw=lambda c:(lum(c)<112)&(c[...,0]-c[...,2]<45),
  keep=[(-.12,.575,.11,.042),(.12,.575,.11,.042),(-.12,.515,.11,.045),(.12,.515,.11,.045),(0,.31,.12,.03),(0,.385,.05,.03),(0,.22,.24,.06)],other=None,ink=(22,16,14),trust=(.8,.35,.6,.35),
  eyes=[(-.105,.515,.095,.036),(.107,.515,.095,.036)],iris=[(-.10,.512,.03),(.107,.512,.03)],fine=(2.4,1.25,.85),evenskin=True,mouth=(.31,.39),nothair=lambda p:(p[...,1]<.445)&(p[...,1]>.10)&(p[...,2]>-.02)&(np.hypot(p[...,0]/.19,(p[...,2]-.1)/.30)<1.06),fringe=[(.20,.52,.80)],ear=.045,tookskin=lambda c:(c[...,2]>150),
  skin=(.865,.955,1.10),touch=lambda P,pic,H,O:halian_skin(P,pic,H,O),neckaxis=(0,0),slim=([1.50,1.55,1.585],[.80,.84,1.]),shift=[.009,.009,0],neckcut=.015,bend=(1.515,1.57),chips=40,handskin=45,
  kill=lambda t,m,Q,lo,hi:(lambda c:(lo>.5)|(m[:,1]>1.49)&(np.hypot(m[:,0],m[:,2]+.005)<.075)&(c[:,0]-c[:,2]>48)&(c[:,0]>150)&((m[:,1]>1.532)|(m[:,2]<.0)))(np.median(t,1))),
}
def halian_skin(P,pic,H,O):
    # the generated face has the edge of its jaw painted on: the ink of the game draws that; and the neck goes over into the skin of his chest
    from base import cv2,part,samp,ss,LUM,ras
    from texmap import texmap
    from scipy.spatial import cKDTree
    C=P.P['halian'];h,Q,p,n=texmap(H,pic.shape[0]);c=pic.astype(float);l=c@LUM;hm=np.load(O+'-hairmask.npy');x,y,z=p[...,0],p[...,1],p[...,2]
    B=part('halian',0);F=B.F;q=B.P[F];t=np.concatenate([(q*np.array(b)[None,:,None]).sum(1) for b in((.34,.33,.33),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))]);u=np.concatenate([(B.U[F]*np.array(b)[None,:,None]).sum(1) for b in((.34,.33,.33),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))]);k=samp(B.tex,u).astype(float);on=(t[:,1]>1.47)&(t[:,1]<1.56)&(t[:,2]>-.02)&(np.hypot(t[:,0],t[:,2])<.075)&(k[:,2]>165)&(k[:,2]-k[:,0]>50);t,k=t[on],k[on];X=p*C['S']+np.array(C['at']);sel=h&(X[...,1]<1.575)&(n[...,1]<.9)&~hm&(l>120);d,i=cKDTree(t).query(X[sel],k=min(12,len(t)));g=1/(d+.004);col=(k[i]*g[...,None]).sum(1)/g.sum(1)[:,None];r=ss(1.572,1.535,X[sel][:,1])[:,None];print('neck R,G,B',np.median(c[sel],0)[::-1].round(),'-> chest',np.median(col,0)[::-1].round(),len(t));c[sel]=c[sel]*(1-r)+col*r;return c.clip(0,255).round().astype('u1')
