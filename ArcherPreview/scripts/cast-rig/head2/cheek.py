# cheek.py [strength=1] : e-2 with the round cheeks of e-1. Only one smooth field is added (outwards from the head's own axis); no triangle goes, nothing is smoothed.
# Zero at eyes, nose, mouth, hairline, ear and chin. Hair lying on the cheek goes along. -> plain/e-2-cheek.npz (P,N)
import sys,os,numpy as np,cv2;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from radial import *;from scipy.ndimage import gaussian_filter as gf,distance_transform_edt as edt,map_coordinates as mc,median_filter as mf
k_=float(sys.argv[1]) if len(sys.argv)>1 else 1.;ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
A,B=heads();sa,sb=skin(A)>32,skin(B)>19;S=np.load(f'{G}/plain/e-skin.npy') if os.path.exists(f'{G}/plain/e-skin.npy') else sb
ra=rmap(A['P']+np.array([.0015,.0125,.010]),A['i'][sa]);rb=rmap(B['P'],B['i'][S]);yy,xx=np.mgrid[:Hh,:W];y=Y[1]-yy/Hh*(Y[1]-Y[0]);th=TH[0]+xx/W*(TH[1]-TH[0]);at=np.abs(th)
d=(ra-rb)-.0050;grad=np.hypot(*np.gradient(np.nan_to_num(rb,nan=9.)));bad=~np.isfinite(d)|(grad>.012)|(d<-.02)|(d>.05);bad=cv2.dilate(bad.astype('u1'),np.ones((9,9)))>0;bad|=(at>62)|(y>.47)
# where a strand or its painted trace lies on one cheek, the other cheek knows
d=np.where(bad,np.nan,d);m=d[:,::-1];d=np.where(np.isfinite(d)&np.isfinite(m),(d+m)/2,np.where(np.isfinite(d),d,m));w=np.isfinite(d);d0=np.nan_to_num(d);d=gf(d0,14)/np.maximum(gf(w*1.,14),.02);d=np.maximum(d,0)*np.clip(gf(w*1.,14)*3,0,1)
# the window: eye socket above, nose wing and mouth corner inwards, ear outwards, jaw line below (it falls from the ear to the chin)
inn=ss(7,18,at) ;up=1-ss(.405,.462,y);out=1-ss(44,64,at);jaw=np.interp(at,[0,20,30,40,50,60],[.235,.245,.262,.285,.310,.345]);low=ss(-.014,.026,y-jaw);D=gf(d*inn*up*out*low,10)*k_
print('largest shift mm',round(D.max()*315.57,2),'at angle',at.flat[D.argmax()],'height',round(y.flat[D.argmax()],3))
P=B['P'].astype(float);x,z=P[:,0]-AX[0],P[:,2]-AX[1];r=np.hypot(x,z);t=np.degrees(np.arctan2(x,z));q=[(Y[1]-P[:,1])/(Y[1]-Y[0])*Hh,(t-TH[0])/(TH[1]-TH[0])*W];s_=np.where(np.isfinite(rb),rb,np.nan);nb=edt(~np.isfinite(s_),return_distances=False,return_indices=True);s_=mf(s_[tuple(nb)],9);h=r-mc(s_,q,order=1,mode='nearest');dd=mc(D,q,order=1,mode='constant');f=np.where(h>=0,1-ss(.02,.16,h),1-ss(.03,.08,-h))
mv=dd*f;P2=P.copy();P2[:,0]+=x/np.maximum(r,1e-6)*mv;P2[:,2]+=z/np.maximum(r,1e-6)*mv
_,wl=np.unique(np.round(P,6),axis=0,return_inverse=True);wl=wl.ravel();I=wl[B['i']]
def vn(p):
    q=np.zeros((wl.max()+1,3));q[wl]=p;fn=np.cross(q[I[:,1]]-q[I[:,0]],q[I[:,2]]-q[I[:,0]]);o=np.zeros_like(q);[np.add.at(o,I[:,k],fn) for k in range(3)];return (o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12))[wl]
N=B['N']+vn(P2)-vn(P);N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);np.savez(f'{G}/plain/e-2-cheek.npz',P=P2,N=N);print('corners moved >0.3mm',int((mv*315>.3).sum()),'of',len(P))
if __name__=='__main__':
    from hview import draw;R=[]
    A2=dict(A);sh=dict(P=(P2).astype('f4'),i=B['i'],uv=B['uv'],T=B['T'])
    for n,M,c in(('A',A,(0,0)),('B',B,(0,0)),('B+A cheeks',sh,(0,0))):
        row=[]
        for yaw in(0,45,-45,90,-90):
            im=draw(M,yaw,0,560,box=((np.sin(np.radians(yaw))*.10),.42,.66),ss=2)[0];cv2.putText(im,f'{n} {yaw}',(6,18),0,.55,(0,0,160),1);row.append(im)
        R.append(np.hstack(row))
    cv2.imwrite('/tmp/heads/cheek.jpg',np.vstack(R),[1,90])
