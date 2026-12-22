from bakelib import *
from labj import *
AT=np.load('atlas_j.npz');S0=2048;old=tex.astype('f4');r=np.load('reg-jf.npz');im=cv2.imread('../tripo/sr/jp.png');sc,cx,cy=[float(r[k]) for k in('sc','cx','cy')];K=2;Rr=im.shape[1]/1024
px=np.c_[(cx+P[:,0]*sc)*K,(cy-P[:,1]*sc)*K,P[:,2]];_,_,Z=ras(px,I,1024*K,1024*K);Z[Z<-1e20]=-9
big=cv2.dilate(Z,np.ones((11,11)));near=((cv2.dilate(Z,np.ones((15,15)))-Z)>.012)|((Z-cv2.erode(Z,np.ones((15,15))))>.012);near=cv2.GaussianBlur(near.astype('f4'),(0,0),3);sil=cv2.distanceTransform((Z>-5).astype('u1'),cv2.DIST_L2,5)/K
fl=r['fl'].astype('f4');cc=cv2.GaussianBlur(r['cc'],(0,0),7);paper=cv2.erode((cv2.GaussianBlur(im,(0,0),1.5).min(2)>247).astype('u1'),np.ones((9,9)));paper=cv2.dilate(paper,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25))).astype('f4')
green=((col[:,1]>col[:,2]+17)&(col[:,0]-col[:,1]<13)).astype(float);green=np.clip(smooth(green,2),0,1);skinv=((col[:,0]>150)&(col[:,0]-col[:,2]>28)&(y>1.40)&(z>-.02)).astype(float);skinv=np.clip(smooth(skinv,1),0,1);hairv=((np.isin(comp,np.unique(comp[(y>1.50)])))&(skinv<.4)&(y>1.40)).astype(float)
def look(p,n,base=None,gr=None,sk=None,hr=None):
    X=cx+p[...,0]*sc;Y=cy-p[...,1]*sc;f=sample(fl,X,Y,cv2.INTER_LINEAR);z0=sample(Z,X*K,Y*K,cv2.INTER_NEAREST)[...,0];bg=sample(big,X*K,Y*K,cv2.INTER_NEAREST)[...,0];c=sample(im,(X+f[...,0])*Rr,(Y+f[...,1])*Rr)
    a=np.abs(p[...,0]);h=p[...,1];d=p[...,2];t=ss(.16,.50,n[...,2])*(d>z0-.010)*(1-ss(.014,.03,bg-d)*.999)
    e=sample(sil,X*K,Y*K,cv2.INTER_LINEAR)[...,0];t=t*np.where(n[...,2]>.6,ss(.4,1.6,e),ss(2,5,e))
    t=t*(sample(paper,(X+f[...,0])*Rr,(Y+f[...,1])*Rr,cv2.INTER_LINEAR)[...,0]*(e<9)<.3)
    t=t*ss(.885,.93,h)*(1-ss(.225,.245,a)*(1-ss(1.09,1.13,h)))                 # below the elbows and the hem he stands otherwise in the portrait
    t=t*(1-ss(.045,.07,p[...,0])*(1-ss(1.05,1.08,h)))                            # his hand on the sword's hilt
    if sk is not None:t=t*(1-ss(1.472,1.460,h)*ss(.088,.072,d)*(sk>.3))      # the shadow under his chin is hatched in the portrait: it would be a beard on the neck
    if gr is not None:q=cv2.GaussianBlur(c.reshape(-1,c.shape[1],3).astype('f4'),(0,0),1.2).reshape(c.shape);t=t*(1-(gr>.5)*(1-ss(4,14,q[...,1]-q[...,0]))*ss(120,160,q.max(-1)))
    if hr is not None:t=t*(1-(hr>.5)*ss(60,110,q[...,2]-base[...,2]))
    if base is not None:
        nb=sample(near,X*K,Y*K,cv2.INTER_LINEAR)[...,0];t=t*(1-nb*ss(70,150,np.abs(c-base).sum(-1))*(1 if sk is None else (sk<.5)))
    return c,t
nrm=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9);Nw=nrm(np.stack([np.bincount(w,N[:,k],m) for k in range(3)],1))
bl=cv2.GaussianBlur(old,(0,0),9);oldv=np.stack([np.bincount(w,sample(bl,U[:,0]*TS,U[:,1]*TS,cv2.INTER_LINEAR)[:,k],m)/cnt for k in range(3)],1);keep=im;im=cv2.GaussianBlur(im,(0,0),12);nv,tr=look(Q,Nw);im=keep
ok=(tr>.6);dl=np.where(ok[:,None],nv-oldv,0);print('covered',ok.mean().round(3))
# colour by colour: what the portrait made of this paint elsewhere
from scipy.spatial import cKDTree
kt=cKDTree(oldv[ok]);dd,ii=kt.query(oldv,k=60);ww=np.exp(-(dd/9)**2)+1e-4;ww*=1;g=(dl[ok][ii]*ww[...,None]).sum(1)/ww.sum(1,keepdims=True)
# and on one piece, what lies beside it
wt=ok*1.;h=np.where(ok[:,None],dl,g);q=np.where(ok,1.,.02)
for _ in range(60):
    num=A@(h*q[:,None])+dl*wt[:,None]*20+g*.6;den=A@q+wt*20+.6;h=num/den[:,None]
g=h;skin=(oldv[:,2]>165)&(oldv[:,2]-oldv[:,0]>25)&(y>1.4)
print('median move',np.median(g,0).round(1))
keep=im
for nm in('head','body'):
    im=cv2.GaussianBlur(keep,(0,0),{'head':1.15,'body':2.3}[nm])      # the sheet is coarser than the enlarged painting
    v,i,uv=AT[nm+'_v'],AT[nm+'_i'],AT[nm+'_uv'];idm,bc,_=ras(np.c_[uv*S0,np.zeros(len(uv))],i,S0,S0,1);on=idm>=0;p=interp(P[v],i,idm,bc);n=nrm(interp(N[v],i,idm,bc));u0=interp(U[v],i,idm,bc)*TS;dd=interp(g[w[v]],i,idm,bc)
    base=sample(old,u0[...,0],u0[...,1]);lowp=sample(cv2.GaussianBlur(old,(0,0),12),u0[...,0],u0[...,1],cv2.INTER_LINEAR);base=lowp+dd+(base-lowp)*1.6
    c,t=look(p,n,base,*[interp(a[w[v]][:,None],i,idm,bc)[...,0] for a in(green,skinv,hairv)]);k=np.clip(t,0,1)[...,None];c=c*k+base*(1-k);c[~on]=0;img=np.clip(c,0,255).astype('f4');mk=on.astype('f4')
    for _ in range(24):
        a=cv2.blur(img*mk[...,None],(3,3));b=cv2.blur(mk,(3,3));f=(mk<.5)&(b>1e-4);img[f]=a[f]/b[f][:,None];mk[f]=1
    img[mk<.5]=np.median(img[on],0);cv2.imwrite(f'tex-j-{nm}.png',img.clip(0,255).astype('u1'));print(nm,'covered',(k[...,0][on]>.5).mean().round(3))
