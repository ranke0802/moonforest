from lab import *
import pickle
import os
CAPE=[float(q) for q in os.environ.get('CAPE','1.19,.40,.20,.016').split(',')];APR=float(os.environ.get('APR','.36'))
ARMIN,FOREY,FOREZ,LEGIN=[float(q) for q in os.environ.get('IN','-6,0,-1,-1').split(',')]
ix=R.ix;nj=len(R.joints)
# ---------- 1. joints, both sides alike, where the body has them
new={'LeftShoulder':(.036,1.306,-.012),'LeftArm':(.128,1.302,-.018),'LeftForeArm':(.360,1.288,-.017),'LeftHand':(.588,1.274,-.012),
     'LeftUpLeg':(.074,.874,0),'LeftLeg':(.101,.505,-.007),'LeftFoot':(.120,.117,-.030),'LeftToeBase':(.132,.034,.072)}
pos={n:R.bind[i][:3,3].copy() for i,n in enumerate(R.name)}
hand0={s:pos[s+'Hand'].copy() for s in('Left','Right')}
for k,p in list(new.items()):
    pos[k]=np.array(p);pos[k.replace('Left','Right')]=np.array(p)*[-1,1,1]
for s in('Left','Right'):
    for n in R.name:
        if n.startswith(s+'Hand') and n!=s+'Hand':pos[n]=pos[n]+(pos[s+'Hand']-hand0[s])
# ---------- 1b. shoulders and arms made smaller (user, 2026-12-22): the painting's T pose measures wide once the arms hang
SH,ARM,HAND=.099,.955,.91
def small(p,k=1.0):
    p=np.array(p,float);one=p.ndim==1;p=np.atleast_2d(p);u=np.abs(p[:,0]);g=np.sign(p[:,0]);wr=.588
    v=np.where(u<.04,u,np.where(u<.128,.04+(u-.04)*(SH-.04)/(.128-.04),np.where(u<wr,SH+(u-.128)*ARM,SH+(wr-.128)*ARM+(u-wr)*HAND)))
    hd=ss(.575,.60,u);ar=ss(.16,.24,u)*(1-hd);r=1-(1-HAND)*hd-.07*ar;q=p.copy()
    q[:,0]=p[:,0]+(g*v-p[:,0])*k;q[:,1]=p[:,1]+((1.280+(p[:,1]-1.280)*r)-p[:,1])*k;q[:,2]=p[:,2]+((-.015+(p[:,2]+.015)*r)-p[:,2])*k;return q[0] if one else q
# longer legs, a shorter waist, the head a little larger: the height stays (user: the proportions pretty)
LEG,WAIST,HEAD=1.0,1.0,1.0
_y=np.linspace(-.05,1.75,3601);_s=LEG+(WAIST-LEG)*ss(.80,.93,_y)+(1-WAIST)*ss(1.24,1.34,_y);_Y=np.r_[0,np.cumsum((_s[1:]+_s[:-1])/2*np.diff(_y))];_Y-=np.interp(0,_y,_Y)
NECK=np.array([.003,1.372,-.012])
def tall(p,kh=0.0):
    p=np.array(p,float);one=p.ndim==1;p=np.atleast_2d(p);kh=np.broadcast_to(kh,(len(p),));q=p.copy();q[:,1]=np.interp(p[:,1],_y,_Y);n=NECK.copy();n[1]=np.interp(n[1],_y,_Y)
    q=q+(q-n)*((HEAD-1)*kh)[:,None];q=q*GL;return q[0] if one else q
closer=lambda yy:np.interp(yy,[.0,.15,.5,.9],[.012,.012,.006,.0])
slim=lambda yy:1-.0*(1-ss(.72,.98,yy))
GL=1.0;GL=1.65/tall([0,1.65,0],1.0)[1];print('overall',round(GL,4))
for n in list(pos):
    if any(t in n for t in('Shoulder','Arm','Hand')) or n in('Bone_035','Bone_034','Bone_031','Bone_030'):pos[n]=small(pos[n])
    if any(t in n for t in('UpLeg','Leg','Foot','Toe')):pos[n][0]-=np.sign(pos[n][0])*closer(pos[n][1])
    pos[n]=tall(pos[n],1.0 if n in('HeadTop_End','headfront','Bone_026','Bone_027','Bone_028','Bone_029') else 0.0)
chain={'LeftShoulder':'LeftArm','LeftArm':'LeftForeArm','LeftForeArm':'LeftHand','LeftUpLeg':'LeftLeg','LeftLeg':'LeftFoot','LeftFoot':'LeftToeBase'}
B=R.bind.copy()
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
for a,b in chain.items():
    for s in('Left','Right'):
        i=ix[a.replace('Left',s)];j=ix[b.replace('Left',s)];yv=R.bind[i][:3,1];B[i][:3,:3]=align(yv,pos[R.name[j]]-pos[R.name[i]])@R.bind[i][:3,:3]
def turn(v):
    t=np.linalg.norm(v)
    if t<1e-9:return np.eye(3)
    k=np.array(v)/t;K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
IN=dict(Arm=(0,0,ARMIN),ForeArm=(0,FOREY,FOREZ),UpLeg=(0,0,LEGIN))
for s,sg in(('Left',1),('Right',-1)):
    for n,o3 in IN.items():B[ix[s+n]][:3,:3]=turn(np.radians([o3[0],o3[1]*sg,o3[2]*sg]))@B[ix[s+n]][:3,:3]
for n,p in pos.items():B[ix[n]][:3,3]=p
# local translations that go with it (rotations of the clips stay)
loc=list(R.loc)
for i,n in enumerate(R.name):
    nd=R.joints[i];pa=R.par[nd]
    if pa in R.joints:
        q=R.joints.index(pa);t=np.linalg.inv(B[q])@np.r_[B[i][:3,3],1];sc=1
        moved=any(np.linalg.norm(pos[k]-R.bind[ix[k]][:3,3])>1e-6 for k in(n,R.name[q]))
        if moved:loc[nd]=(t[:3],loc[nd][1],loc[nd][2])
if os.environ.get('PROBE'):
    for c in R.clips.values():
        for k in [k for k in c if k[1]!='rotation' and k[0]!=R.joints[ix['Hips']]]:del c[k]
    for c,t in(('Idle_Stand',.3),('Casual_Walk',.25),('Stand_and_Chat',.4)):
        Wd=R.world(c,t,loc);print(c,{n:(Wd[ix[n]][:3,3]-Wd[ix['Hips']][:3,3]).round(3).tolist() for n in('LeftHand','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot')})
    raise SystemExit
# ---------- 2. regions
violet=major((rb<20)&(v<187)&(v>120),2);brown=major((rb>27)&(v<160),1);dark=v<120
violet=violet|(major((rb<24)&(v<150)&(y>1.03)&(y<1.345)&(ax>.05)&(ax<.45)&~brown,1))
bag=(x>.125)&(y>.735)&(y<.955)&((brown)|(v<175)|(ax>.19));bag=major(bag,3)&(x>.12)
g=np.hypot((ax-.119)/.05,(z+.02)/.055)
cap=(y>.36)&(y<.68)&(np.hypot(x/.19,(z+.005)/.128)<1.0)&(rb<34)&(v<205)   # the dark lining between dress and legs
legs=((y<.27)|((y<.47)&(g<1.05)))&~cap
skirt=(y<.985)&~bag&~legs
braid=(x>-.155)&(x<-.02)&(y<1.33)&(y>.95)&(z>.105)&~brown&(rb<27)&~violet;braid=major(braid,2)&(x<-.02)
np.savez('reg.npz',cap=cap,violet=violet,bag=bag,legs=legs,skirt=skirt,braid=braid)
print({k:int(a.sum()) for k,a in dict(cap=cap,violet=violet,bag=bag,legs=legs,skirt=skirt,braid=braid,dark=dark).items()})
# ---------- 3. weights
Wn=np.zeros((m,nj));i=lambda n:ix[n]
def put(mask,rows):
    Wn[mask]=0
    for n,val in rows:Wn[mask,i(n)]+=np.broadcast_to(val,(m,))[mask] if np.ndim(val) else val
# torso up the spine, by height
s1=ss(1.00,1.10,y);s2=ss(1.10,1.21,y);s3=ss(1.21,1.29,y);nk=ss(1.335,1.375,y);hd=ss(1.375,1.415,y)
hip=1-ss(.93,1.03,y);sp=ss(.93,1.03,y)*(1-s1);sp1=s1*(1-s2)*1.0;a2=s2
T=[('Hips',hip),('Spine',ss(.93,1.03,y)*(1-ss(1.03,1.12,y))),('Spine1',ss(1.03,1.12,y)*(1-ss(1.13,1.23,y))),('Spine2',ss(1.13,1.23,y)*(1-nk)),('Neck',nk*(1-hd)),('Head',hd)]
put(np.ones(m,bool),T)
# hair and everything the old rig already gave to the head
headOld=WO[:,[ix[n] for n in('Head','HeadTop_End','headfront','Bone_026','Bone_027','Bone_028','Bone_029')]].sum(1)
hair=(y>1.30)&(headOld>.35)&~violet;keep=smooth(hair.astype(float),2)*ss(1.27,1.36,y)
Wn=Wn*(1-keep[:,None]);Wn[:,i('Head')]+=keep
# arms: sleeve and cape
for s,sg in(('Left',1),('Right',-1)):
    u=x*sg;arm=(u>.05)&(y>1.0)&~hair
    a=ss(.085,.185,u);cape=violet&(y>1.05)&(u<.45);flap=np.maximum(ss(.03,.06,z)*.92,ss(-.03,-.07,z)*.45);a=np.where(cape,.94*ss(.06,.25,u)*(1-flap*(1-ss(.13,.25,u))),a)
    a=np.where((u<.15)&(y<1.2)&~cape,a*ss(.10,.15,u),a)         # the ribs under the arm stay with the body
    f=ss(.315,.405,u);h=ss(.560,.612,u);a=np.where(arm,a,0)
    hangs=ss(1.24,1.19,y)*(u>.42);h=np.where(((rgA:=col[:,0]-col[:,1])<=19.5)&(u<.60),0,h)*(1-hangs)                 # the sleeve's hanging mouth does not turn with the hand
    sh=.35*a*(1-a)
    Wn=Wn*(1-a[:,None]-sh[:,None]);Wn[:,i(s+'Shoulder')]+=sh;Wn[:,i(s+'Arm')]+=a*(1-f);Wn[:,i(s+'ForeArm')]+=a*f*(1-h)
    hw=np.array([WO[:,k] if n.startswith(s+'Hand') else np.zeros(m) for k,n in enumerate(R.name)]).T;tot=hw.sum(1,keepdims=True);hw=np.where(tot>.05,hw/np.maximum(tot,1e-6),np.eye(nj)[i(s+'Hand')]);Wn+=hw*(a*h)[:,None]
# braid: from the head down to the breast
b=smooth(braid.astype(float),1);b=np.where(braid,1,0);q=ss(1.18,1.38,y)
for k in np.where(braid)[0]:
    Wn[k]=0;Wn[k,i('Head')]=q[k]*.55;Wn[k,i('Spine2')]=(1-q[k]*.55)*ss(1.0,1.15,y[k]);Wn[k,i('Spine1')]=(1-q[k]*.55)*(1-ss(1.0,1.15,y[k]))
# legs in the boots
def leg(mask,lat):
    k=1-ss(.455,.555,y);t=1-ss(.80,.93,y)
    ft=1-ss(.085,.150,y);toe=ss(.050,.105,z)*(y<.09)
    for s,l in(('Left',lat),('Right',1-lat)):
        for n,val in(('UpLeg',t*(1-k)),('Leg',t*k*(1-ft)),('Foot',t*k*ft*(1-toe)),('ToeBase',t*k*ft*toe)):Wn[mask,i(s+n)]+=(val*l)[mask]
    Wn[mask,i('Hips')]+=(1-t)[mask]
Wn[legs]=0;leg(legs,ss(-.03,.03,x))
# skirt, both aprons, underskirt: one function of the place, whatever the layer
wide=.085+.125*ss(.85,.35,y);lat=ss(-1,1,x/wide);t=1-ss(.70,.945,y);knee=(1-ss(.40,.62,y))*.86
Wn[skirt]=0
for s,l in(('Left',lat),('Right',1-lat)):
    Wn[skirt,i(s+'UpLeg')]+=(t*(1-knee)*l)[skirt];Wn[skirt,i(s+'Leg')]+=(t*knee*l)[skirt]
Wn[skirt,i('Hips')]+=(1-t)[skirt]
up=ss(.955,1.03,y);  # belt into the waist
Wn[skirt]=Wn[skirt]
free=~(legs|bag|braid)
Wn=np.where(free[:,None],smooth(Wn,3,free&(y>.93)),Wn);cv=violet&(y>1.03);Wn=smooth(Wn,10,cv)
Wn[bag]=0;Wn[bag,i('Hips')]=1
near=(~bag)&((A@bag.astype(float))>0);
Wn/=Wn.sum(1,keepdims=True)
kk=np.where(ax>.15,ss(1.02,1.06,y),ss(1.15,1.25,y)*(1-ss(1.40,1.44,y)))*np.where(braid,0,1);kk=np.where(ax>.18,kk,kk*(1-keep));kk=smooth(kk,2);rg=col[:,0]-col[:,1];skin=major((rg>19.5)&(rb>33)&(ax>.50)&(y>1.0),2)|(ax>.60)
capeV=violet&(y>1.03);cm=np.clip(smooth(capeV.astype(float),2),0,1)*(ax<.45)*(y>1.03)
Q2=small(Q,kk)
sl=(ax>.30)&~skin&~capeV&(y>1.0);u=ax[sl];grow=.099+(u-.128)*np.interp(u,[.30,.42,.60],[.95,1.03,1.065]);Q2[sl,0]=np.sign(x[sl])*grow
# the cape: along the arm, off the arm, and its flaps down
u=ax;t=np.clip((u-.10)/.22,0,1);cx=np.where(u>.128,.099+(u-.128)*CAPE[0],np.abs(Q2[:,0]));Q2[:,0]=Q2[:,0]*(1-cm)+np.sign(x)*cx*cm
off=(y-1.285);Q2[:,1]+=cm*np.where(off>0,off*CAPE[1]*t,0);dn2=np.clip(1.275-y,0,1);Q2[:,1]-=cm*dn2*CAPE[2];Q2[:,2]+=cm*np.sign(z)*CAPE[3]*np.clip(dn2/.15,0,1)
ap=np.clip(smooth((violet&(y<.96)&~bag).astype(float),4)*1.15,0,1)*(y<.96);Q2[:,0]*=1-ap*APR*ss(.99,.60,y)*np.where(z>0,1,.25);Q2[legs,0]-=np.sign(x[legs])*closer(y[legs]);dn=~legs&(y<1.0);Q2[dn,0]*=slim(y[dn]);Q2[dn,2]*=slim(y[dn]);kh=np.clip(Wn[:,i('Head')],0,1);kh=smooth(np.where(y>1.44,1.0,kh),6)*ss(1.30,1.40,y);Q2=tall(Q2,kh);Q2[cap,0]*=.84;Q2[cap,2]=(Q2[cap,2]+.005)*.80-.005
# four per vertex
o=np.argsort(-Wn,1)[:,:4];V=np.take_along_axis(Wn,o,1);V[V<.004]=0;V/=V.sum(1,keepdims=True)
old=lambda n:R.bind[ix[n]][:3,3]
lo=np.linalg.norm(old('LeftUpLeg')-old('LeftLeg'))+np.linalg.norm(old('LeftLeg')-old('LeftFoot'));ln=np.linalg.norm(pos['LeftUpLeg']-pos['LeftLeg'])+np.linalg.norm(pos['LeftLeg']-pos['LeftFoot']);k=ln/lo
# where the hips stood over the ankle, the same share of the leg
offo=old('Hips')[1]-old('LeftUpLeg')[1]+old('LeftFoot')[1];offn=pos['Hips'][1]-pos['LeftUpLeg'][1]+pos['LeftFoot'][1]
print('leg',round(lo,3),'->',round(ln,3),'hips',round(old('Hips')[1],3),'->',round(pos['Hips'][1],3));HT=(k,offo,offn)
pickle.dump(dict(HT=HT,B=B,loc=loc,J=o,W=V,w=w,Q=Q,P=Q2[w]),open('e1.pkl','wb'))
