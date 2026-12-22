from bakelib import *
from lab import *
import sys
AT=np.load('atlas_e.npz');S0=2048;old=cv2.imread('../tripo/bake/e-tex.png').astype('f4')
views=[]
for side,sg in(('f',1),('b',-1)):
    r=np.load(f'reg-{side}.npz');im=cv2.imread(f'../tripo/sr/e{side}.png');sc=float(r['sc']);cx=float(r['cx']);cy=float(r['cy']);w0,h0=int(r['w']),int(r['h']);K=3
    px=np.c_[(cx+P[:,0]*sg*sc)*K,(cy-P[:,1]*sc)*K,P[:,2]*sg];_,_,z=ras(px,I,w0*K,h0*K);z[z<-1e20]=-9
    # distance to a step in depth: near one the painting may show the layer in front, or behind
    big=cv2.dilate(z,np.ones((9,9)));low=cv2.erode(z,np.ones((5,5)))
    sil=cv2.distanceTransform((z>-5).astype('u1'),cv2.DIST_L2,5)/K
    near=((cv2.dilate(z,np.ones((13,13)))-z)>.014)|((z-cv2.erode(z,np.ones((13,13))))>.014);near=cv2.GaussianBlur(near.astype('f4'),(0,0),2)
    # the paper round the figure, and the bright rim the enlarging leaves on it
    R=im.shape[1]/w0;q=cv2.GaussianBlur(im,(0,0),1.5);ff=np.zeros((im.shape[0]+2,im.shape[1]+2),'u1');q2=q.copy()
    for sx in range(4,im.shape[1]-4,60):
        for sy in(4,im.shape[0]-5):
            if ff[sy+1,sx+1]==0:cv2.floodFill(q2,ff,(sx,sy),0,(3,)*3,(3,)*3,4|(255<<8)|cv2.FLOODFILL_MASK_ONLY)
    paper=cv2.dilate((ff[1:-1,1:-1]>0).astype('u1'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)));print(side,'paper',paper.mean().round(3))
    views.append(dict(sg=sg,sc=sc,cx=cx,cy=cy,K=K,fl=r['fl'],im=im,z=z,big=big,low=low,sil=sil.astype('f4'),near=near,paper=paper.astype('f4'),R=im.shape[1]/w0,w=w0,h=h0))
def look(V,p,n,base=None):
    """colour and trust of one painting for points p with normals n"""
    X=V['cx']+p[...,0]*V['sg']*V['sc'];Y=V['cy']-p[...,1]*V['sc'];d=p[...,2]*V['sg']
    f=sample(V['fl'],X*2,Y*2,cv2.INTER_LINEAR);K=V['K'];z=sample(V['z'],X*K,Y*K,cv2.INTER_NEAREST)[...,0];big=sample(V['big'],X*K,Y*K,cv2.INTER_NEAREST)[...,0];low=sample(V['low'],X*K,Y*K,cv2.INTER_NEAREST)[...,0]
    c=sample(V['im'],(X+f[...,0])*V['R'],(Y+f[...,1])*V['R'])
    nz=n[...,2]*V['sg'];t=ss(.16,.50,nz)*(d>z-.010)*(1-ss(.014,.03,big-d)*.999)
    e=sample(V['sil'],X*K,Y*K,cv2.INTER_LINEAR)[...,0];t=t*np.where(nz>.6,ss(.3,1.1,e),ss(1.2,3.2,e))
    t=t*(sample(V['paper'],(X+f[...,0])*V['R'],(Y+f[...,1])*V['R'],cv2.INTER_LINEAR)[...,0]*(e<4.5)<.3)
    if base is not None:                          # beside a step in depth the painting must agree with what the place is
        nb=sample(V['near'],X*K,Y*K,cv2.INTER_LINEAR)[...,0];df=np.abs(c-base).sum(-1);t=t*(1-nb*ss(55,120,df))
    return c,t
nrm=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9)
# ---- what the uncovered places should look like: the old paint, moved to the painting's colours by what lies next to it
Nw=nrm(np.stack([np.bincount(w,N[:,k],m) for k in range(3)],1))
oldv=np.zeros((m,3));bl=cv2.GaussianBlur(old,(0,0),5);
for k in range(3):oldv[:,k]=np.bincount(w,sample(bl,U[:,0]*S0,U[:,1]*S0,cv2.INTER_LINEAR)[:,k],m)/cnt
newv=np.zeros((m,3));tr=np.zeros(m)
for V in views:
    V2=dict(V);V2['im']=cv2.GaussianBlur(V['im'],(0,0),9);c,t=look(V2,Q,Nw);newv+=c*t[:,None];tr+=t
ok=tr>.6;newv[ok]/=tr[ok][:,None];delta=np.where(ok[:,None],newv-oldv,0);wt=ok*1.0
# spread over the surface, only between places of like colour
E=np.array(A.nonzero()).T;sim=np.exp(-(np.abs(oldv[E[:,0]]-oldv[E[:,1]]).sum(1)/40)**2)+1e-3;B2=coo_matrix((sim,(E[:,0],E[:,1])),(m,m)).tocsr();rs=np.asarray(B2.sum(1)).ravel()
g=delta.copy();q=wt.copy()
for _ in range(400):
    num=B2@(g*q[:,None])+(delta*wt[:,None])*20;den=B2@q+wt*20;g=num/np.maximum(den,1e-9)[:,None];q=np.minimum(1,den/np.maximum(rs,1e-9))
print('covered vertices',ok.mean().round(3),'median move',np.median(g,0).round(1))
# the lining between dress and legs: dark, never bright
np.save('delta_e.npy',g);sheets={}
full=[V['im'] for V in views]
for nm in('head','body'):
    for V,q in zip(views,full):V['im']=cv2.GaussianBlur(q,(0,0),1.0) if nm=='body' else q      # the sheet is coarser than the enlarged painting
    v,i,uv=AT[nm+'_v'],AT[nm+'_i'],AT[nm+'_uv'];ts=np.c_[uv*S0,np.zeros(len(uv))];idm,bc,_=ras(ts,i,S0,S0,1);on=idm>=0
    p=interp(P[v],i,idm,bc);n=nrm(interp(N[v],i,idm,bc));u0=interp(U[v],i,idm,bc)*S0;dl=interp(g[w[v]],i,idm,bc)
    base=sample(old,u0[...,0],u0[...,1]);lowp=sample(cv2.GaussianBlur(old,(0,0),6),u0[...,0],u0[...,1],cv2.INTER_LINEAR);base=lowp+dl+(base-lowp)*1.45
    # the dress behind the aprons was never painted: it is cream like the rest, now that the aprons are narrower
    rgm=np.load('reg.npz');it=lambda a:interp(a.astype(float)[w[v]][:,None],i,idm,bc)[...,0]
    lum=base.mean(-1);outw=n[...,0]*p[...,0]+n[...,2]*(p[...,2]+.005);dk=(1-ss(140,176,lum))*ss(.16,.20,p[...,1])*(1-ss(.92,.95,p[...,1]))*(outw>0)*(it(rgm['bag'])<.2)*(it(rgm['cap'])<.3)*(it(rgm['legs'])<.3)*((it(rgm['violet'])<.35)+(it(rgm['violet'])>=.35)*(1-ss(116,136,lum)))
    cream=np.array([190,204,220.])*(.90+.10*np.clip(lum/150,0,1))[...,None];base=base*(1-dk[...,None])+cream*dk[...,None]
    acc=np.zeros(p.shape);tt=np.zeros(p.shape[:2])
    for V in views:
        c,t=look(V,p,n,base);acc+=c*t[...,None];tt+=t
    k=np.clip(tt,0,1)[...,None];c=acc/np.maximum(tt,1e-6)[...,None]*k+base*(1-k);c[~on]=0
    # fill the gutters
    im=np.clip(c,0,255).astype('f4');mk=on.astype('f4')
    for _ in range(24):
        a=cv2.blur(im*mk[...,None],(3,3));b=cv2.blur(mk,(3,3));f=(mk<.5)&(b>1e-4);im[f]=a[f]/b[f][:,None];mk[f]=1
    im[mk<.5]=np.median(im[on],0);cv2.imwrite(f'tex-e-{nm}.png',im.clip(0,255).astype('u1'));print(nm,'covered by the paintings',(k[...,0][on]>.5).mean().round(3));cv2.imwrite(f'cov-{nm}.png',(k[...,0]*255).astype('u1'))
