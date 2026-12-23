import numpy as np,cv2,sys
D=np.load('e-capemap.npz');pos,nor=D['pos'],D['nor'];T=cv2.imread(sys.argv[1] if len(sys.argv)>1 else 'e-tex-body.png');ZC=-.005
Y0,Y1,DY=1.08,1.38,.0006;NA=1600;NY=int((Y1-Y0)/DY)
ok=~np.isnan(pos[...,0])&(pos[...,1]>Y0)&(pos[...,1]<Y1);vv,uu=np.where(ok);p=pos[ok];n=nor[ok];c=T[ok]
a=np.degrees(np.arctan2(p[:,0],p[:,2]-ZC));r=np.hypot(p[:,0],p[:,2]-ZC);ai=((a+180)/360*NA).astype(int)%NA;yi=((Y1-p[:,1])/DY).astype(int).clip(0,NY-1)
R=np.zeros((NY,NA),'f4');np.maximum.at(R,(yi,ai),r);Rm=cv2.dilate(R,np.ones((7,9)));out=(r>Rm[yi,ai]-.007)&((n[:,0]*p[:,0]+n[:,2]*(p[:,2]-ZC)+n[:,1]*.05)>0)
F=np.zeros((NY,NA,3),'f4');K=np.zeros((NY,NA),'f4')
np.add.at(F,(yi[out],ai[out]),c[out]);np.add.at(K,(yi[out],ai[out]),1)
F=np.where(K[...,None]>0,F/np.maximum(K,1)[...,None],0)
k=cv2.GaussianBlur((K>0).astype('f4'),(0,0),1.5);f=cv2.GaussianBlur(F.astype('f4'),(0,0),1.5)/np.maximum(k,1e-3)[...,None];F=np.where(K[...,None]>0,F,np.where(k[...,None]>.02,f,0))
im=F.clip(0,255).astype('u1')
for d in range(-180,180,20):cv2.putText(im,str(d),(int((d+180)/360*NA),10),0,.4,(0,255,255),1);im[:14,int((d+180)/360*NA)]=(0,255,255)
for y in np.arange(1.08,1.38,.02):cv2.putText(im,'%g'%round(y*1000),(0,int((Y1-y)/DY)),0,.35,(0,255,255),1);im[min(int((Y1-y)/DY),NY-1),::8]=(0,255,255)
cv2.imwrite('/tmp/flat.png',im)
