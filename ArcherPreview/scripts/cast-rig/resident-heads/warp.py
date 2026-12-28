# warp.py NAME : the four drawings (NAME's: cast.py art) bent over the generated head: first by the outline of the whole, then by the edges of hair and skin. -> w/NAME-warped.npz, w/NAME-warped.jpg
from base import *
from cast import CAST
from scipy.optimize import minimize
from scipy.interpolate import RBFInterpolator
who=sys.argv[1];C=CAST[who];H=Head(C['head']);H.tex=cv2.resize(H.tex,(2048,2048),interpolation=cv2.INTER_AREA);N=1024;B=lambda im,s:cv2.GaussianBlur(im.astype('f4'),(0,0),s);yy,xx=np.mgrid[0:N,0:N].astype('f4');rows=[];sv={}
def cls(im,m):c=cv2.medianBlur(im,5).astype(float);sk=(c[...,2]-c[...,0]>C.get('skinsat',52))&(c@LUM>C.get('skinlum',118))&m;R=np.zeros((N,N,3),'u1');R[m]=(255,0,0);R[sk]=(0,0,255);return R
for k,y in(('front',0),('left',90),('back',180),('right',-90)):
    im=cv2.imread(HERE+'/%s-%s.png'%(C['art'],k));bg=np.median(im[:20,:20],(0,1));d=np.abs(im.astype(float)-bg).max(-1);m=(d>16).astype('u1');n,l,s,_=cv2.connectedComponentsWithStats(m);m=(l==1+s[1:,4].argmax()).astype('u1');ff=np.pad(m,1);cv2.floodFill(ff,None,(0,0),2);m=(ff[1:-1,1:-1]!=2).astype('u1')
    r=view([H],y,0,1.04,(0,.5,0),N,light=0,back=1.,ids=True);mdl=r[0];mm=(r[1][...,0]>=0).astype('u1');low=C.get('low',850)
    s0=(np.where(mm.any(0))[0].ptp() if hasattr(np.ndarray,'ptp') else np.ptp(np.where(mm.any(0))[0]))/np.ptp(np.where(m.any(0))[0]);top=np.where(m.any(1))[0][0]*s0;tm=np.where(mm.any(1))[0][0];cx=np.where(m.any(0))[0].mean()*s0;cm=np.where(mm.any(0))[0].mean();sc=im.shape[0]
    tr=lambda p:np.array([[p[0]*s0,0,cm-cx*p[0]+p[2]*100],[0,p[1]*s0,tm-top*p[1]+p[3]*100]],'f4');Bm,Bk=B(m,6),B(mm,6);f=lambda p:float(((cv2.warpAffine(Bm,tr(p),(N,N))-Bk)[:low]**2).mean());o=minimize(f,[1.,1.,0,0],method='Nelder-Mead',options=dict(maxiter=500));A=tr(o.x);w=cv2.warpAffine(im,A,(N,N),flags=cv2.INTER_AREA if s0<1 else cv2.INTER_CUBIC,borderValue=tuple(bg.tolist()));mw=cv2.warpAffine(m,A,(N,N));iou=(mw&mm)[:low].sum()/(mw|mm)[:low].sum()
    R=cls(w,mw>0);M=cls(mdl,mm>0);gx,gy=xx.copy(),yy.copy()
    if k in C.get('pins',{}):
        a=np.array(C['pins'][k],float);cor=np.array([[0,0],[1023,0],[0,1023],[1023,1023]],float);src=np.concatenate([a[:,0],cor]);dst=np.concatenate([a[:,1],cor]);g=np.mgrid[0:N:16,0:N:16][::-1].reshape(2,-1).T.astype(float);q=RBFInterpolator(src,dst-src,kernel='thin_plate_spline',smoothing=30)(g).reshape(64,64,2).astype('f4');gx+=cv2.resize(q[...,0],(N,N),interpolation=cv2.INTER_CUBIC);gy+=cv2.resize(q[...,1],(N,N),interpolation=cv2.INTER_CUBIC)
    fl=np.zeros((N,N,2),'f4')
    for s,win in((14,91),(8,61),(4,41),(2.5,31)):
        Rw=cv2.remap(R,gx+fl[...,0],gy+fl[...,1],cv2.INTER_LINEAR);one=lambda im:(B(im[...,0],s)*.45+B(im[...,2],s)*1.).clip(0,255).astype('u1')
        f=cv2.calcOpticalFlowFarneback(one(M),one(Rw),None,.5,4,win,4,7,1.5,cv2.OPTFLOW_FARNEBACK_GAUSSIAN);f=np.clip(cv2.GaussianBlur(f,(0,0),14 if s>9 else 9 if s>3 else 5),-30,30);fl=f+np.stack([cv2.remap(fl[...,i],xx+f[...,0],yy+f[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) for i in(0,1)],-1)
    gx+=fl[...,0];gy+=fl[...,1];o_=cv2.remap(w,gx,gy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);Rw=cv2.remap(R,gx,gy,cv2.INTER_NEAREST);a,b=Rw[...,0]>99,M[...,0]>99;print(k,'outline iou %.3f'%iou,'hair overlap %.3f'%((a&b).sum()/(a|b).sum()),flush=True);sv[k]=o_;sv[k+'_h']=a;sv[k+'_w']=w
    e=cv2.Canny(M,60,120)>0;q=o_.copy();q[e]=(255,60,0);rows.append(q)
np.savez_compressed(HERE+'/w/%s-warped.npz'%who,**sv);cv2.imwrite(HERE+'/w/%s-warped.jpg'%who,cv2.resize(np.concatenate([np.concatenate(rows[:2],1),np.concatenate(rows[2:],1)]),None,fx=.75,fy=.75,interpolation=cv2.INTER_AREA))
