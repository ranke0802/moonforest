from jj import *
from texmap import texmap
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
H=load('joachim-head',tex='/home/claude/wt/out-heads/plain/j-tex.png');_,w=weld(H.P,2e-6);G=w[H.F];c=H.P[H.F].mean(1);col=np.median(tones(H),1)[:,::-1]
low=np.flatnonzero(c[:,1]<1.462);g=G[low];K=w.max()+1;e=np.concatenate([g[:,[0,1]],g[:,[1,2]]]);_,l=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(K,K)),False);tc=l[g[:,0]]
kind=np.zeros(len(H.F),int)
for k in np.unique(tc):
    t=low[tc==k];m=c[t].mean(0)
    if len(t)>60:print(k,len(t),c[t].min(0).round(3),c[t].max(0).round(3),np.median(col[t],0).round())
    if np.median(c[t][:,2])<-.055 and c[t][:,2].min()<-.075 and len(t)>300:kind[t]=2
    elif np.median(col[t],0)[0]<120 or len(t)<60:kind[t]=3
pony=kind==2
r,g_,b=col.T;violet=(kind==3)&(c[:,1]<1.45)|(abs(r-b)<25)&(r<110)&(c[:,1]<1.475)&~pony;H.F=H.F[~(violet|(c[:,1]<1.395)&~pony)];pony=pony[~(violet|(c[:,1]<1.395)&~pony)]
n=627;s=3;at=(-.010,1.5535,.022);BG=232;sk=np.array([154,184,236.])
def pic(y,light):
    k=n*s;im,who,_=view([H],y,0,.345,at,k,light=light,back=.75,ids=True);im=im.astype(float);R=rot(y);t=who[...,1];on=t>=0;t0=np.maximum(t,0)
    # where each pixel lies, height and depth
    yy=at[1]+(k/2-np.arange(k)-.5)*.345/k;Y=np.repeat(yy[:,None],k,1);z=H.P[H.F].mean(1)[t0][...,2];neck=on&~pony[t0]&(Y<1.447);lum=im@LUM
    hh=np.abs(im-sk*(im@LUM)[...,None]/(sk@LUM)).max(-1);dirty=neck&((lum<172)|(hh>13))&(z<(.045 if y!=180 else 9));nn=H.N[H.F].mean(1)[t0]@R.T;nn/=np.linalg.norm(nn,axis=-1,keepdims=True)+1e-9;sh=(1-light+light*np.clip(nn[...,2]*.8+nn[...,1]*.4+.1,0,1))[...,None]*sk;soft=cv2.GaussianBlur((neck&~dirty).astype('f4'),(0,0),25);fill=cv2.GaussianBlur(np.where((neck&~dirty)[...,None],im,0).astype('f4'),(0,0),25)/np.maximum(soft,1e-4)[...,None];m=np.clip(soft*8,0,1)[...,None];fl=fill*m+sk*(1-light*.2)*(1-m);im[dirty]=fl[dirty];bl=cv2.GaussianBlur(im.astype('f4'),(0,0),7);nk=cv2.erode(neck.astype('u1'),np.ones((25,25)))>0;ed=cv2.dilate(dirty.astype('u1'),np.ones((15,15)))>0;im[nk&ed]=bl[nk&ed]
    zc=H.P[H.F].mean(1)[...,2];line=np.full_like(z,1.4185 if y==0 else 1.422);im[neck&(Y<line)]=BG;im[~on]=BG;return cv2.resize(im.clip(0,255).astype('u1'),(n,n),interpolation=cv2.INTER_AREA)
for f,l_ in(('sheet-now.png',.38),('sheet-now-flat.png',0)):
    a=[pic(y,l_) for y in(0,90,180,-90)];cv2.imwrite(f,np.vstack([np.hstack(a[:2]),np.hstack(a[2:])]))
if len(sys.argv)>1:
    k=n*s;im,who,_=view([H],180,0,.345,at,k,light=0,ids=True);r_,c_=530*3,275*3;t=who[r_,c_,1];print(im[r_,c_],t,pony[t],H.P[H.F[t]],1.5535+(k/2-r_)*.345/k)
