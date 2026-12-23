# waist_e.py : what Elena's braid hides in the painting, on her right side: belt and dress carried on round the waist from the strip beside it;
# a fleck on the dress, the strap's upper end, brown dots on the cape's edge. In and out: e-tex-body.png (from e-tex-body-raw.png by capemap/cape_clean)
import pickle,numpy as np,cv2
from j_touch import texels
M=pickle.load(open('e-mesh.pkl','rb'));S=dict(M['body']);T=cv2.imread('e-tex-body.png');V=pickle.load(open('e-views.pkl','rb'))[0];W=S['W'];P=S['P'];pt=np.rint(S['part']).astype(int);ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));LW=np.array([.114,.587,.299])
arm=W[:,12:48].sum(1);tor=W[:,:4].sum(1);S['N']=np.c_[tor,arm+W[:,58],S['N'][:,2]].astype('f4')
def sheet(x,y):X,Y=np.meshgrid(x,y);s=V['s'];return cv2.remap(V['im'].clip(0,255).astype('u1'),((V['cx']+X*s)*4).astype('f4'),((V['cy']-Y*s)*4).astype('f4'),cv2.INTER_LINEAR).astype(float)
yb=np.linspace(1.040,1.112,145);belt=np.median(sheet(np.linspace(-.043,-.034,20),yb),1);cl=np.median(sheet(np.linspace(-.046,-.039,20),yb),1);belt=cv2.GaussianBlur(belt[:,None],(1,5),0)[:,0];i0=np.searchsorted(yb,1.0745);cl[:i0]=cl[i0];top=cl[(yb>1.095)&(yb<1.106)].mean(0);cl=cv2.GaussianBlur(cl[:,None],(1,31),0)[:,0]
keep=(P[:,0]<.0)&(P[:,1]>1.03)&(P[:,1]<1.235);pos,nor,prt=texels(S,T,keep);k=~np.isnan(pos[...,0]);p=pos[k];n=nor[k];c=T[k].astype(float);lum=c@LW;x,y=p[:,0],p[:,1];body=(n[:,0]>.80)&(n[:,1]<.12)
pr=lambda t:np.stack([np.interp(y,yb,t[:,j]) for j in range(3)],1)
def put(m,col):
    global c;c=c*(1-m[:,None])+col*m[:,None]
wx=ss(-.050,-.056,x)*(x>-.16)
put(body*wx*(y<1.0690)*ss(1.0415,1.0435,y),pr(belt)*(1-.10*ss(.05,-.02,p[:,2])[:,None]))
put(body*wx*(y>=1.0690)*(y<1.125),pr(cl)*(1-.10*ss(1.078,1.0695,y)-.05*ss(.05,-.02,p[:,2]))[:,None])
put(1.*body*(x>-.031)*(x<-.0165)*(y>1.0712)*(y<1.082)*((lum<165)|(c[:,2]-c[:,0]>45)),np.tile(cl[i0+6],(len(x),1)))
b=(x>-.036)&(x<-.0238)&(y>1.210)&(y<1.2265)&(p[:,2]>.05);md=np.median(c[b&(lum>200)],0);fk=b&(lum<196);print('fleck',fk.sum(),md);fd=md
q=np.array([(-.0600,1.1885),(-.0535,1.1885),(-.0425,1.1690),(-.0425,1.1590),(-.0480,1.1640),(-.0560,1.1800)]);inside=np.array([cv2.pointPolygonTest((q*1000).astype('f4'),(float(a*1000),float(d*1000)),False)>=0 if -.061<a<-.042 and 1.158<d<1.19 else False for a,d in zip(x,y)]);br=(x>-.056)&(x<-.040)&(y>1.150)&(y<1.162)&(c[:,2]-c[:,0]>40)&(lum>95)&(lum<150)&(p[:,2]>.05);sc=np.median(c[br],0);m=inside&(lum>165)&(p[:,2]>.05);put(1.*m,sc);print('strap',m.sum(),sc)
b=(x>-.0695)&(x<-.0560)&(y>1.194)&(y<1.222)&(p[:,2]>.05);vio=(c[:,0]>c[:,1]);md=np.median(c[b&vio&(lum>150)],0);m=b&~vio&(lum<150);m=m|b&(lum<130);put(1.*m,md);print('dots',m.sum(),md)
m=(n[:,1]<.45)&(n[:,0]>.4)&(x<-.05)&(y>1.0692)&(y<1.098)&((lum<172)|(c[:,2]-c[:,0]>42));put(1.*m,pr(cl)*.97);print('brown',m.sum())
T[k]=c.clip(0,255).astype('u1');g=np.zeros(T.shape[:2],'u1');g[k]=fk;T[cv2.dilate(g,np.ones((9,9)))>0]=fd.astype('u1')
g=np.zeros(T.shape[:2],'u1');g[k]=inside;g=cv2.dilate(g,np.ones((5,5)))>0;l_=T.astype(float)@LW;T[g&(l_>165)]=sc.astype('u1');cv2.imwrite('e-tex-body.png',T)
