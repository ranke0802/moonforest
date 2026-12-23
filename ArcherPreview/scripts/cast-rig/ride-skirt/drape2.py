# drape.py TAG az dep out back [key=value ...] : lets the skirt fall and draws it
import numpy as np,struct,subprocess,sys,os
tag=sys.argv[1];az,dep,so,sb=map(float,sys.argv[2:6]);opt=dict(a.split('=') for a in sys.argv[6:]);O=lambda k,d:float(opt.get(k,d))
F=np.load('fine.npz');S=np.load(f'scene-{tag}.npz');Q=F['Q'].astype(float);wsk=np.zeros(len(Q));wsk[F['weld']]=F['wsk'];I=F['weld'][F['I']];I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])]
HB=np.array([.003,.957,.016])
def wr(f,a,t):a=np.ascontiguousarray(np.asarray(a),dtype=t).ravel();f.write(struct.pack('i',len(a)));f.write(a.tobytes())
import cage;from cage import C,M,net,ang,MID,lay
x0=(net-HB).reshape(-1,3);tri=cage.tris();dep_=np.linspace(0,1,M);act=wsk>0
pin=np.repeat(np.clip(1-(np.arange(M)-1)/O('pinrows',2.5),0,1),C)
side=np.sin(ang)**2;fwd=np.clip(np.cos(ang),0,1)**2;bk=np.clip(-np.cos(ang),0,1)**2
full=O('fside',1.7)*side+O('ffront',1.5)*fwd+O('fback',2.0)*bk;R=cage.R
hoop=1+(full[None]-1)*dep_[:,None]**O('pow',.7);rt=R*hoop;ea,eb,el=[],[],[]
idx=np.arange(M*C).reshape(M,C);st=(cage.TOP-cage.LOW)/(M-1)
def add(a,b,l,k,kc):a,b,l=np.broadcast_arrays(a,b,l);ea.append(a.ravel());eb.append(b.ravel());el.append(np.stack([l.ravel(),np.full(l.size,k),np.full(l.size,kc)],1))
arc=2*np.pi/C*(rt+np.roll(rt,-1,1))/2;dw=np.hypot(st,np.diff(R,axis=0));kb,cr=O('bend',.25),O('crush',.6)
add(idx,np.roll(idx,-1,1),arc,1,cr);add(idx[:-1],idx[1:],dw,1,cr)
dg=np.hypot((arc[:-1]+arc[1:])/2,dw);add(idx[:-1],np.roll(idx,-1,1)[1:],dg,.25,.15);add(np.roll(idx,-1,1)[:-1],idx[1:],dg,.25,.15)
for s_ in(2,4):
    kk=kb if s_==2 else kb*O('bend4',.35)
    add(idx,np.roll(idx,-s_,1),sum(np.roll(arc,-q,1) for q in range(s_)),kk*.2,kk);add(idx[:-s_],idx[s_:],sum(dw[q:M-s_+q] for q in range(s_)),kk*.2,kk)
ea,eb,el=np.concatenate(ea),np.concatenate(eb),np.concatenate(el)
# start: every thread swung out from the waist, in soft folds
fl=np.radians(O('front',50)*fwd+O('back',80)*bk+O('side',62)*side)[None]*np.clip(dep_[:,None]*6,0,1)
s_=np.concatenate([np.zeros((1,C)),np.cumsum(dw,0)]);dz=np.concatenate([np.zeros((1,C)),np.cumsum(dw*np.cos((fl[1:]+fl[:-1])/2),0)]);dr=np.concatenate([np.zeros((1,C)),np.cumsum(dw*np.sin((fl[1:]+fl[:-1])/2),0)])
rr=R[:1]+dr;dz=dz+O('wave',.012)*dep_[:,None]*np.sin(O('folds',13)*ang+.7*np.sin(ang*3))[None]
xs=(np.stack([MID[0]+rr*np.sin(ang),cage.TOP-dz,MID[1]+rr*np.cos(ang)],-1)-HB).reshape(-1,3)
# legs
L0=S['legs'][0];hipL,hipR=L0[0,0],L0[1,0];lt=np.linalg.norm(L0[0,1]-L0[0,0]);ls=np.linalg.norm(L0[0,2]-L0[0,1]);lf=.125
def leg(o,hip):
    a,d,s,b=np.radians([az,dep,so,sb]);k=hip+lt*np.array([o*np.sin(a)*np.cos(d),-np.sin(d),np.cos(a)*np.cos(d)]);f=k+ls*np.array([o*np.sin(s),-np.cos(s)*np.cos(b),-np.sin(b)*np.cos(s)]);t=f+lf*np.array([o*.35,-.45,.82]);return np.array([hip,k,f,t])
def stand(o,hip):k=hip+[.021*o,-.369,-.007];f=k+[.013*o,-.388,-.023];return np.array([hip,k,f,f+[0,-.06,.12]])
from drape2_caps import caps
A=caps([stand(1,hipL),stand(-1,hipR)]);END=[leg(1,hipL),leg(-1,hipR)] if az<900 else list(L0);B=caps(END)
par=[O('rise',2.6),O('settle',3.4),O('margin',.010),0,O('mu',.35),O('give',.03),O('damp',2.5),O('thick',.011),O('g',9.8),0,O('it',20),O('drop',.35),O('ahead',.3)]
with open(f'/tmp/{os.getpid()}d.bin','wb') as f:
    wr(f,par,'f4');wr(f,x0,'f4');wr(f,pin,'f4');wr(f,tri,'i4');wr(f,A if O('spread',1)<1 else B,'f4');wr(f,B,'f4');wr(f,xs,'f4');wr(f,ea,'i4');wr(f,eb,'i4');wr(f,el,'f4')
    for G in('H','J'):wr(f,[*S['o'],S['h'],*S['n']],'f4');wr(f,S[G],'f4')
subprocess.run(['./drape',f'/tmp/{os.getpid()}d.bin',f'/tmp/{os.getpid()}d.out'],check=True);x=np.fromfile(f'/tmp/{os.getpid()}d.out','f4').reshape(-1,3).astype(float)
X=x.reshape(M,C,3);np.savez(f'out-{tag}.npz',X=X,legs=np.array(END))
if O('smooth',1):
    pass
sv=wsk>0;full_=Q-HB;L=lay(X,Q[sv],net);full_[sv]=full_[sv]*(1-np.clip(wsk[sv]*4,0,1))[:,None]+L*np.clip(wsk[sv]*4,0,1)[:,None]
def capmesh(cs,k=14):
    P=[];T=[]
    for ax,ay,az_,r,bx,by,bz,q in cs:
        a,b=np.array([ax,ay,az_]),np.array([bx,by,bz]);d=b-a;l=np.linalg.norm(d);d=d/l if l>1e-6 else np.array([1.,0,0]);u=np.cross(d,[.3,.9,.1]);u/=np.linalg.norm(u);w=np.cross(d,u);n0=len(P)
        rows=[(a,r,-np.pi/2+e*np.pi/8) for e in range(5)]+[(b,q,e*np.pi/8) for e in range(5)]
        for c_,rr,e in rows:
            for i in range(k):g=2*np.pi*i/k;P.append(c_+d*rr*np.sin(e)+(u*np.cos(g)+w*np.sin(g))*rr*np.cos(e))
        for m in range(len(rows)-1):
            for i in range(k):j=(i+1)%k;p,q_=n0+m*k,n0+(m+1)*k;T+=[[p+i,p+j,q_+i],[p+j,q_+j,q_+i]]
    return np.array(P),np.array(T)
W=int(O('px',460))
def views(vs):return [e for a,p,cx,cy,cz,s in vs for e in(np.radians(a),np.radians(p),cx,cy,cz,s)]
vs=[(90,8,0,-.25,0,1.25),(135,14,0,-.25,-.05,1.25),(180,14,0,-.25,-.1,1.25),(225,14,0,-.25,-.05,1.25),(45,14,0,-.25,0,1.25),(0,14,0,-.25,0,1.25),(110,40,0,-.25,0,1.25),(300,20,0,-.25,0,1.25)]
def draw(out,show):
    with open(f'/tmp/{os.getpid()}r.bin','wb') as f:
        wr(f,[W,W,len(vs),4,*views(vs)],'f4')
        for col,P,T in show:wr(f,col,'f4');wr(f,P,'f4');wr(f,T,'i4')
    subprocess.run(['./ras',f'/tmp/{os.getpid()}r.bin',f'/tmp/{os.getpid()}r.ppm'],check=True);import cv2;cv2.imwrite(out,cv2.imread(f'/tmp/{os.getpid()}r.ppm'),[1,88])
up=np.unique(I[(~act[I]).any(1)]);U=I[(~act[I]).all(1)];m=(Q[U][:,:,1].min(1)>.93)
P,Tc=capmesh(B)
show=[([205,90,70],S['seat_h'],S['seat_ht']),([250,226,205],P,Tc),([245,236,228],full_,I[(wsk[I]>0).any(1)]),([190,170,200],Q-HB,U[m])]
if len(S['seat_j']):show.append(([95,90,80],S['seat_j'],S['seat_jt']))
draw(opt.get('png',f'view-{tag}.jpg'),show)
