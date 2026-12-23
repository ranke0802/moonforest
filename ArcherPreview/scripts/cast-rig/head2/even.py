# even.py : Elena's skin between the eyes and on the forehead brought to its own soft gradient (colour of low frequency only). Brows, folds of the lids, lashes, eyes and every hair wisp are left out.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));_d=os.path.dirname(os.path.abspath(__file__));import numpy as np,cv2;sys.argv=['x','e'];exec(open(_d+'/stains.py').read().split("g=T.astype('f4').mean(2)")[0].replace('os.path.abspath(__file__)','_d+"/x"'));from scipy.ndimage import gaussian_filter as gf,map_coordinates as mc
T0=cv2.imread(f'{G}/gen/e-final-texture.png') if not os.path.exists(f'{G}/plain/e-patched.png') else cv2.imread(f'{G}/plain/e-patched.png');cv2.imwrite(f'{G}/plain/e-patched.png',T0)
ys,xs=np.nonzero(skin);p=pos(ys,xs);fn=np.cross(P[Fi[:,1]]-P[Fi[:,0]],P[Fi[:,2]]-P[Fi[:,0]]);fz=fn[:,2]/np.maximum(np.linalg.norm(fn,axis=1),1e-12);k=(fz[I[ys,xs]]>.05)&(p[:,2]>.05)&(p[:,1]>1.425)&(p[:,1]<1.575)&(np.abs(p[:,0])<.05);ys,xs,p=ys[k],xs[k],p[k];c=T0[ys,xs].astype(float)
R_=.0002;W,Hh=501,751;gx=(p[:,0]+.05)/R_;gy=(1.575-p[:,1])/R_
zi=np.full((Hh,W),-9.);np.maximum.at(zi,(gy.astype(int).clip(0,Hh-1),gx.astype(int).clip(0,W-1)),p[:,2]);zi=cv2.dilate(zi,np.ones((9,9)));f=p[:,2]>zi[gy.astype(int).clip(0,Hh-1),gx.astype(int).clip(0,W-1)]-.004;ys,xs,p,c,gx,gy=[v[f] for v in(ys,xs,p,c,gx,gy)]
A_=np.zeros((Hh,W,3));n=np.zeros((Hh,W));j=(gy.round().astype(int).clip(0,Hh-1),gx.round().astype(int).clip(0,W-1));np.add.at(n,j,1);[np.add.at(A_[...,q],j,c[:,q]) for q in range(3)];has=n>0;im=A_/np.maximum(n,1)[...,None]
Y_,X_=np.mgrid[:Hh,:W];X_=X_*R_-.05;Y_=1.575-Y_*R_
el=lambda cx,cy,rx,ry:np.hypot((X_-cx)/rx,(Y_-cy)/ry)<1
small=el(-.0112,1.4775,.0028,.0028)|el(.000,1.4745,.004,.0015)|el(.0125,1.4632,.0035,.002)
stain=small|el(.006,1.481,.0085,.0095)|el(-.0175,1.489,.0085,.013)
def smooth(w,s):return np.stack([gf(im[...,q]*w,s) for q in range(3)],-1)/np.maximum(gf(w,s),1e-4)[...,None]
med=np.median(im[has&(np.abs(X_)<.02)&(Y_>1.44)&(Y_<1.46)],0);w=(has&(np.abs(im-med).max(2)<30))*1.;L_=smooth(w,45)
def feature(L_):
    d=(L_-im).mean(2);far=np.abs(im-L_).max(2);m=has&((d>9)|(far>24))&~small;k,l,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(m.astype('u1'),cv2.MORPH_OPEN,np.ones((2,2))),connectivity=8);keep=np.isin(l,[q for q in range(1,k) if st[q,4]>60]);return cv2.dilate(keep.astype('u1'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))>0
for _ in range(4):F_=feature(L_);w=has*(~F_)*(~stain)*np.clip(1-(np.abs(im-L_).max(2)/14)**2,0,1)**2;L_=smooth(w,28)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
half=np.interp(Y_[:,0],[1.455,1.462,1.475,1.486,1.497,1.506,1.52,1.56],[.004,.013,.020,.024,.026,.032,.040,.044])[:,None];win=(1-ss(half*.82,half,np.abs(X_-.001)))*ss(1.456,1.463,Y_)*(1-ss(1.553,1.566,Y_))
a=win*(1-np.clip(gf(F_*1.,4)*1.6,0,1));a[F_]=0
sm=lambda G_:mc(G_,[gy,gx],order=1,mode='nearest');al=sm(a)[:,None];Lp=np.stack([sm(L_[...,q]) for q in range(3)],-1)
new=c+(Lp-c)*al;out=T0.copy();out[ys,xs]=new.clip(0,255).round().astype('u1');ch=np.abs(out.astype(int)-T0).max(2)>2;from scipy.ndimage import distance_transform_edt as edt;d_,(iy,ix)=edt(~cov,return_indices=True);rim=(d_>0)&(d_<4)&ch[iy,ix];out[rim]=out[iy,ix][rim]  # rims of the islands
cv2.imwrite(f'{G}/plain/e-even.png',out);tot=np.abs(out.astype(int)-T).max(2)>2
print('evened %.2f %% of the skin, all changes %.2f %%, mean step %.1f of 255'%(100*(ch&skin).sum()/skin.sum(),100*(tot&skin).sum()/skin.sum(),np.abs(out.astype(int)-T0)[ch].mean()));cv2.imwrite(f'{G}/plain/e-even-diff.png',(tot*255).astype('u1'))
