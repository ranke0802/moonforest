# face_e.py : Elena's nose and mouth as firmly drawn as in the painting (they had faded in the middle), and a stray line across the nose taken out
import pickle,numpy as np,cv2
from scipy.spatial import cKDTree
from j_touch import texels,ss,LW
M=pickle.load(open('e-mesh.pkl','rb'));S=M['head'];T=cv2.imread('e-tex-head.png');V=pickle.load(open('e-views.pkl','rb'))[0];sh=V['im'].clip(0,255).astype('f4');pt0=np.rint(S['part']).astype(int);pos,nor,prt=texels(S,T,(pt0==7)&(S['P'][:,2]>.03));ok=~np.isnan(pos[...,0]);p=pos[ok].astype(float);n=nor[ok];pt=prt[ok];old=T[ok].astype(float);L=old@LW;rb=old[:,2]-old[:,0];x,y=p[:,0],p[:,1];face=(pt==7)&(n[:,2]>.2)
def sheet(x,y):
    q=len(x);w=2048;h=-(-q//w);pd=lambda a:np.resize(a.astype('f4'),h*w).reshape(h,w);return cv2.remap(sh,pd((V['cx']+x*V['s'])*4),pd((V['cy']-y*V['s'])*4),cv2.INTER_LINEAR).reshape(-1,3)[:q].astype(float)
o=old.copy();good=np.flatnonzero(face&(np.abs(x)<.040)&(y>1.408)&(y<1.462)&(L>198)&(rb<62)&~((np.abs(x)<.02)&(np.abs(y-1.422)<.004))&~((np.abs(x)<.016)&(np.abs(y-1.452)<.0015)));good=good[np.random.RandomState(1).rand(len(good))<.08];kt=cKDTree(p[good])
for (x0,x1,y0,y1),f in(((-.019,.019,1.4165,1.4275),1.12),((-.0135,.0135,1.4335,1.4545),1.25)):
    m=face&(x>x0)&(x<x1)&(y>y0)&(y<y1);c=sheet(x[m]-.0030,y[m]);d,i=kt.query(p[m],k=50,workers=2);pl=old[good][i].mean(1);bl=sheet(x[m]-.0030,np.full(m.sum(),y0 if f<1.2 else y1));k=(ss(x0,x0+.0025,x)*ss(x1,x1-.0025,x)*ss(y0,y0+.0015,y)*ss(y1,y1-.0015,y))[m][:,None]
    ref=c-cv2.GaussianBlur(c.astype('f4')[None],(1,1),0)[0] if 0 else None
    # the drawing alone: how the painting differs from its own skin close by, put on this skin
    kc=cKDTree(np.c_[x[m],y[m]]);sk=np.median(c[c@LW>np.percentile(c@LW,55)],0);dv=(c-sk)*f;dl=np.abs(c@LW-sk@LW);on=ss(3,11,dl)[:,None];o[m]=o[m]*(1-k)+(pl*(1-on)+(sk*0+pl+dv)*on)*k
O=T.copy();O[ok]=o.clip(0,255).astype('u1');cv2.imwrite('e-tex-head.png',O);print('face',face.sum())
