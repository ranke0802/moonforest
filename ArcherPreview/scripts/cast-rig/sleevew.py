# sleevew.py : who holds which part of Elena's sleeves, and her fingers (user 2026-12-23). Per arm: cloth_el, a joint at the elbow that turns half as far as
# the forearm, so the cloth keeps its breadth in the bend; cloth_svA/B, the sleeve below it, which may turn about the arm inside it; cloth_svC, its hanging
# side, which falls and trails (src/v03/sleeves.js moves these). hand_f1/f2/th: the four fingers together at the knuckles and in the middle, and the thumb;
# how far they close is written into the clips (CURL).
import numpy as np
import hand as H_
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));SIDES=(('Left','L',1.),('Right','R',-1.))
# degrees: knuckles, middle joints, thumb
CURL={'Running':(46,52,24),'Casual_Walk':(18,24,8),'Angry_Ground_Stomp_2':(40,46,20),'Stand_and_Chat':(8,10,3)}
def bones(BB,name,s):
    A,E,H=[np.array(BB[name.index(s+k)])[:3,3] for k in('Arm','ForeArm','Hand')];ua=(E-A)/np.linalg.norm(E-A);u=(H-E)/np.linalg.norm(H-E);b=np.array([0,0,-1.]);b-=b@u*u;return A,E,H,ua,u,b/np.linalg.norm(b)
def frame(sg):
    m=np.array([sg,1,1]);return H_.OUTW*m,H_.DOWN*m,H_.AC*m
def joints(BB,name):
    out=[];at=lambda p:(lambda M:(M.__setitem__((slice(0,3),3),p),M)[1])(np.eye(4))
    for s,l,sg in SIDES:
        A,E,H,ua,u,b=bones(BB,name,s);out+=[('cloth_el'+l,s+'Arm',at(E)),('cloth_sv%sA'%l,s+'ForeArm',at(E)),('cloth_sv%sB'%l,s+'ForeArm',at(E)),('cloth_sv%sC'%l,'cloth_sv%sB'%l,at(E+u*.17))]
        O,Dn,Ac=frame(sg);w=H_.W*np.array([sg,1,1]);loc=lambda x,y,z:w+(O*x+Dn*y+Ac*z)*.001;out+=[('hand_f1'+l,s+'Hand',at(loc(1.7,66,0))),('hand_f2'+l,'hand_f1'+l,at(loc(-4.6,99,0))),('hand_th'+l,s+'Hand',at(loc(-6.,30,20)))]
    return out
def weights(B,W,BB,name,first):
    ix={n:i for i,n in enumerate(name)};P=B['rest'];pt=np.rint(B['part']).astype(int)
    for s,l,sg in SIDES:
        A,E,H,ua,u,b=bones(BB,name,s);m=np.isin(pt,(2,8))&(P[:,0]*sg>0);p=P[m]-E;s_=np.where(p@(ua+u)<0,p@ua,p@u);up=1-ss(-.062,-.014,s_);low=ss(.014,.062,s_);el=1-up-low;R=ss(.045,.125,s_);e=(p-(p@u)[:,None]*u)@b;c=ss(-.012,.080,e)*ss(.05,.19,s_);w=np.zeros((m.sum(),W.shape[1]))
        w[:,ix[s+'Arm']]=up;w[:,ix['cloth_el'+l]]=el;w[:,ix['cloth_sv%sA'%l]]=low*(1-R);w[:,ix['cloth_sv%sB'%l]]=low*R*(1-c);w[:,ix['cloth_sv%sC'%l]]=low*R*c;W[m]=w;print('sleeve',l,m.sum(),'hanging side',(c>.5).sum(),'reach',s_.max().round(3),'depth',e.max().round(3))
        m=(pt==10)&(P[:,0]*sg>0);q=H_.local(P[m]*np.array([sg,1,1]));a,f,t=H_.parts(q);y=q[:,1];fd=np.stack([d for d,_ in f],1).min(1);thumb=(t[0]<fd)&(t[0]<a+2.)&(y>24);f1=ss(58,74,y)*~thumb;f2=ss(91,107,y)*~thumb;tw=ss(24,46,y)*thumb;w=W[m]*(1-np.maximum(f1,tw))[:,None];w[:,ix['hand_f1'+l]]=f1*(1-f2);w[:,ix['hand_f2'+l]]=f1*f2;w[:,ix['hand_th'+l]]=tw;W[m]=w
    return W
def quat(ax,deg):a=np.radians(deg)/2;ax=ax/np.linalg.norm(ax);return np.r_[ax*np.sin(a),np.cos(a)]
def curl(clip,l):
    # turns in the joints' own upright frames
    sg={'L':1.,'R':-1.}[l];O,Dn,Ac=frame(sg);k,m,t=CURL.get(clip,(0,0,0));toward=lambda d:np.cross(Dn,d);return {'hand_f1'+l:quat(toward(-O),k),'hand_f2'+l:quat(toward(-O),m),'hand_th'+l:quat(toward(-O*.75-Ac*.55),t)}
