# face_j.py : Joachim's eyes, brows, nose and mouth laid on again straight from the front painting. They had come from two views at once and broke at
# every seam of the mesh. The eye the painting shows whole (his right) serves for both sides. White and torn specks at the temples go.
import pickle,numpy as np,cv2
from scipy.spatial import cKDTree
from j_touch import texels,ss,LW
M=pickle.load(open('j-mesh.pkl','rb'));S=M['head'];T=cv2.imread('j-tex-head.png');V=pickle.load(open('j-views.pkl','rb'))[0];sh=V['im'].clip(0,255).astype('f4');pos,nor,prt=texels(S,T,(S['P'][:,2]>-.09)&(S['P'][:,1]>1.36)&(S['P'][:,1]<1.62));ok=~np.isnan(pos[...,0]);p=pos[ok].astype(float);n=nor[ok];pt=prt[ok];old=T[ok].astype(float)
z=np.load('j-skinhair.npz');ks,kh=cKDTree(z['s']),cKDTree(z['h']);ds,dh=ks.query(p,distance_upper_bound=.02,workers=2)[0],kh.query(p,distance_upper_bound=.02,workers=2)[0];L=old@LW;rb=old[:,2]-old[:,0]
face=np.isin(pt,[0,7])&(ds<dh+.0006)&(ds<.004);print('face texels',face.sum())
def sheet(x,y):
    q=len(x);w=2048;h=-(-q//w);pd=lambda a:np.resize(a.astype('f4'),h*w).reshape(h,w);return cv2.remap(sh,pd((V['cx']+x*V['s'])*4),pd((V['cy']-y*V['s'])*4),cv2.INTER_LINEAR).reshape(-1,3)[:q].astype(float)
# plain skin round the eyes and temples, from the cheeks and the forehead
x,y=p[:,0],p[:,1];good=np.flatnonzero(face&(L>165)&(L<205)&(rb>38)&(rb<82)&(p[:,2]>.0)&~((np.abs(x)<.060)&(y>1.512)&(y<1.552))&(y>1.455));good=good[np.random.RandomState(1).rand(len(good))<.05]
box=face&(np.abs(x)<.083)&(y>1.478)&(y<1.553);d,i=cKDTree(p[good]).query(p[box],k=80,workers=2);w=1/(d+.004)**2;skin=np.zeros_like(old);skin[box]=(old[good][i]*w[...,None]).sum(1)/w.sum(1)[:,None]
kb=ss(.082,.072,np.abs(x))*np.where(p[:,2]>.045,ss(1.478,1.488,y),ss(1.499,1.506,y))*ss(1.553,1.549,y)*box*np.where(np.abs(x)<.024,ss(1.500,1.512,y),1.);o=old*(1-kb[:,None])+skin*kb[:,None]
# the eye and brow
xs=np.where(x>-.002,-.004-x,x);c=sheet(xs,y);inb=face&(n[:,2]>.0)&(p[:,2]>.045);ax=xs
k=ss(-.0560,-.0530,ax)*ss(-.0040,-.0085,ax)*ss(1.5130,1.5165,y)*ss(1.5480,1.5455,y);strand=ss(-.0428,-.0444,ax)*ss(1.5318,1.5328,y);tip=ss(-.0455,-.0470,ax)*ss(1.5245,1.5230,y);k=k*(1-strand)*(1-tip)*inb
# only what is drawn, not the painting's own shade of the skin
sk=o@LW;lc=c@LW;rc=c[:,2]-c[:,0];drawn=np.clip(np.maximum(ss(8,34,np.abs(lc-184)),ss(78,96,rc)),0,1);drawn=np.maximum(drawn,.35);k=k*drawn;o=o*(1-k[:,None])+c*k[:,None]
# nose and mouth
for (x0,x1,y0,y1),dy in(((-.030,.026,1.462,1.4775),.0030),((-.013,.011,1.478,1.503),.0)):
    c=sheet(x-.0008,y-dy);k=ss(x0,x0+.003,x)*ss(x1,x1-.003,x)*ss(y0,y0+.002,y)*ss(y1,y1-.002,y)*inb;lc=c@LW;b=np.flatnonzero(face&(np.abs(x)<.045)&(y>1.45)&(y<1.51)&(L>172)&(rb<70));b=b[np.random.RandomState(2).rand(len(b))<.05];m=k>0
    dd,ii=cKDTree(p[b]).query(p[m],k=60,workers=2);pl=np.median(old[b][ii],1);kk=k[m][:,None];dr=np.clip(ss(4,16,np.abs(lc[m]-pl@LW)),0,1)[:,None];o[m]=o[m]*(1-kk)+(pl*(1-dr)+c[m]*dr)*kk
# faint edges left on the cheeks beside the mouth
ch=face&(np.abs(x)>.021)&(np.abs(x)<.060)&(y>1.446)&(y<1.479)&(p[:,2]>.045)&(L>166);dd,ii=cKDTree(p[good]).query(p[ch],k=80,workers=2);kk=(ss(.021,.026,np.abs(x))*ss(1.446,1.451,y)*ss(1.479,1.474,y))[ch][:,None];o[ch]=o[ch]*(1-kk)+old[good][ii].mean(1)*kk
# specks in the hair at the temples
hs=~face&(np.isin(pt,[14,16])|(pt==0)&(dh<ds-.0015))&(y>1.485)&(y<1.60)&((np.abs(x)>.052)|(y<1.556)&(np.abs(x)>.03))&((L>125)|((rb>62)&(L>96)));hb=np.flatnonzero(~face&(L>66)&(L<100)&(rb>22)&(rb<48)&(y>1.48));hb=hb[np.random.RandomState(3).rand(len(hb))<.05];dd,ii=cKDTree(p[hb]).query(p[hs],k=40,workers=2);o[hs]=np.median(old[hb][ii],1);print('specks',hs.sum())
# below the neck the generated skin runs out in a torn skirt over the scarf: in shade there, as the painting has it
lim=.0470+np.maximum(0,1.434-y)*.55;kn=ss(0,.0022,np.abs(x+.0005)-lim)*(pt==0)*ss(1.4500,1.4460,y)*(p[:,2]<.0565)*(L>105);dark=np.array([54,56,66.]);o=o*(1-kn[:,None])+dark*kn[:,None];print('skirt',(kn>.5).sum())
O=T.copy();O[ok]=o.clip(0,255).astype('u1');cv2.imwrite('j-tex-head.png',O)
