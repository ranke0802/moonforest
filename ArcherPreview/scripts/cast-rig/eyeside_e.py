# eyeside_e.py : seen from her left at 45 degrees the lock between Elena's eyes covered the far eye, which the painting shows whole (user 2026-12-23).
# The lock hung 2-3 cm before the brow; it lies on it now. And the face fell away too fast beside the eyes, so the far eye was a slit: it is
# rounder there. Only depth is worked, so the front view does not change. Once per mesh.
import pickle,numpy as np,cv2
from env_j import front
M=pickle.load(open('e-mesh.pkl','rb'));S=M['head'];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def paint(S):
    # the inner face of that lock was grey lining: the colour of the hair, so its thin end shows no fleck
    from j_touch import texels
    T=cv2.imread('e-tex-head.png');P=S['P'];q=np.rint(S['part'])==13;pos,nor,_=texels(S,T,q&(P[:,0]>-.05)&(P[:,0]<.03)&(P[:,1]>1.45)&(P[:,1]<1.575)&(P[:,2]>.06));k=~np.isnan(pos[...,0]);p,n,c=pos[k],nor[k],T[k].astype(float);l=c@np.array([.114,.587,.299]);b=(p[:,0]>-.036)&(p[:,0]<.018)&(p[:,1]<1.56)&(n[:,2]<.25)&(c[:,2]-c[:,0]<22)&(l<200)|(p[:,1]<1.4785)&(p[:,0]>-.004)&(p[:,0]<.014)&(l<188)&(c[:,2]-c[:,0]<26)|(np.hypot(p[:,0]+.028,p[:,1]-1.533)<.006)&(l<190)&(c[:,2]-c[:,0]<24);c[b]=[199,201,222];T[k]=c.astype('u1');cv2.imwrite('e-tex-head.png',T);print('lining',b.sum())
if S.get('eyeside'):paint(S);raise SystemExit('done before')
P,I=S['P'],S['i'];pt=np.rint(S['part']).astype(int);X0,Y1=-.13,1.71
def env(sel):
    E=front(P,I[sel]);ok=(E>.0).astype('f4');G=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s);return G(np.where(ok>0,E,0),2.)/np.maximum(G(ok,2.),1e-4),G(ok,2.)
at=lambda A,x,y:cv2.remap(A.astype('f4'),((x-X0)*1000-.5).astype('f4')[None],((Y1-y)*1000-.5).astype('f4')[None],cv2.INTER_LINEAR)[0]
f=pt==7;x,y,z=P.T;b4=P.copy()
# the face beside the eyes
ax=np.abs(x);bump=lambda x_,y_:.0085*ss(.016,.044,np.abs(x_))*ss(.074,.052,np.abs(x_))*ss(1.415,1.462,y_)*ss(1.535,1.492,y_)
dz=np.where(f&(z>.02),bump(x,y),0.);P[:,2]+=dz
# whatever lies close over it there keeps its distance
near=(pt==13)|(pt==11);P[near&(z>.03),2]+=(.0*z)[near&(z>.03)]
Es,ks=env(f[I[:,0]]);Eh,kh=env((pt[I[:,0]]==13)&(P[I].mean(1)[:,2]>.05))
for yy in(1.56,1.54,1.52,1.50,1.48):
    xs=np.array([-.045,-.03,-.02,-.01,0,.006]);print(yy,'skin',(at(Es,xs,np.full(6,yy))*1000).round(),'hair',(at(Eh,xs,np.full(6,yy))*1000).round())
m=(pt==13)&(P[:,2]>.05);xb=np.interp(y,[1.47,1.50,1.52,1.533,1.58],[-.022,-.030,-.0285,-.0275,-.0275]);wd=.0004+.28*np.maximum(0,y-1.534);w=m*ss(1.578,1.530,y)*ss(xb-wd,xb+wd,x)*np.where(y<1.553,(x<.017)*1.,ss(.022,.008,x))
sk,h=at(Es,x,y),at(Eh,x,y);want=sk+.0045+.004*ss(1.50,1.56,y);d=np.where(w>0,np.minimum(0,want-h)*w,0);inn=(w>.3)&(S['N'][:,2]<-.1);d=np.where(inn,d-.0016,d);P[:,2]+=d;print('lock nearer by',(-d.min()*1000).round(1),'mm, points',(d<-.001).sum(),'face forward',(dz.max()*1000).round(1))
# nothing of the face may stand through the hair that lies on it
hh=at(Eh,x,y);c=(pt==13)&(P[:,2]>.03)&(d>-.0005)&(np.abs(x)<.078)&(y>1.42)&(y<1.56);gap=np.where(c,at(Es,x,y)+.0022-P[:,2],0);gap=np.where(c&(at(ks,x,y)>.5)&(gap>0)&(gap<.012),gap,0);P[:,2]+=gap;print('hair lifted off the face',(gap>0).sum(),(gap.max()*1000).round(1))
S['rest']=S['rest']+(P-b4);S['eyeside']=1;pickle.dump(M,open('e-mesh.pkl','wb'));paint(S)
