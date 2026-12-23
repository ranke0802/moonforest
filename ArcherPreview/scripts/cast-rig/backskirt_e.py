# backskirt_e.py : the back of Elena's dress and cape, which the old model had painted with blots: each tier is smoothed along its folds (up and down),
# so the folds stay and the blots go; a brown smear on the cape's back takes the cape's colour. In and out: e-tex-body.png
import pickle,numpy as np,cv2
from j_touch import texels
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));LW=np.array([.114,.587,.299])
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];P=S['P'];pt=np.rint(S['part']).astype(int);T=cv2.imread('e-tex-body.png');pos,nor,prt=texels(S,T,(pt==1)&(P[:,2]<.03)&(P[:,1]>.30)&(P[:,1]<1.33));k=~np.isnan(pos[...,0]);p,n,c=pos[k].astype(float),nor[k].astype(float),T[k].astype(float);l=c@LW
r=np.hypot(p[:,0],p[:,2]);an=np.degrees(np.arctan2(p[:,0],-p[:,2]));out=(n[:,0]*p[:,0]+n[:,2]*p[:,2])/np.maximum(r,1e-6)>.1;cloth=(c[:,2]>c[:,1])&(c[:,1]>c[:,0]-4)&(l>150)&(c[:,2]-c[:,0]<62)
bk=ss(118,100,np.abs(an))
def tier(y0,y1,blur,only=None):
    # the tier laid flat: angle x height, blurred along the height, put back
    m=out&(p[:,1]>y0)&(p[:,1]<y1)&(np.abs(an)<120);w_,h_=960,max(8,int((y1-y0)*800));u=((an+120)/240*w_).astype(int).clip(0,w_-1);v=((y1-p[:,1])/(y1-y0)*h_).astype(int).clip(0,h_-1);g=m&cloth;A=np.zeros((h_,w_,3));N=np.zeros((h_,w_));np.add.at(A,(v[g],u[g]),c[g]);np.add.at(N,(v[g],u[g]),1);s=int(blur*800)|1
    A=cv2.GaussianBlur(A,(5,5),0);N=cv2.GaussianBlur(N,(5,5),0);sy=blur*800;a=cv2.GaussianBlur(A,(1,0) if 0 else (3,s*4+1 if (s*4+1)%2 else s*4+2),1,sigmaY=sy);b=cv2.GaussianBlur(N,(3,s*4+1),1,sigmaY=sy);F=a/np.maximum(b,1e-3)[...,None]
    base=F.mean(0).mean(0);F=base+(F-base)*1.3;q=F[v[m],u[m]];ed=ss(0,.022,p[m,1]-y0)*ss(0,.022,y1-p[m,1]);wt=(bk[m]*ed*np.where(l[m]>95,1,.6))[:,None];c[m]=c[m]*(1-wt)+q*wt;print('tier',y0,y1,m.sum(),base.round())
import sys
for y0,y1 in ((.878,1.034),(.462,.868),(.322,.436)):tier(y0,y1,.045)
vio=(c[:,0]>c[:,1]-3)&(c[:,2]-c[:,0]<40);md=np.median(c[vio&(p[:,1]>1.16)&(p[:,1]<1.24)&(l>130)],0);b=(p[:,1]>1.135)&(p[:,1]<1.255)&(p[:,2]<-.05)&(c[:,2]-c[:,0]>34)&(l<170);print('smear',b.sum(),md);g=np.zeros(T.shape[:2],'u1');g[k]=b;T[k]=c.clip(0,255).astype('u1');T[cv2.dilate(g,np.ones((7,7)))>0]=md.astype('u1');cv2.imwrite('e-tex-body.png',T)
