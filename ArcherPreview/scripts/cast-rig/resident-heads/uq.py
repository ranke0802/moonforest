# uq.py NAME dir lam : a UASTC sheet smaller to download, the same on the GPU: where the picture hardly changes by it, a block (4 by 4 points) is replaced by one that is in the file already, so that zstd finds it again.
#  The face counts most (nothing but a flat place of skin is ever shared there), then the hair on the forehead, then the rest; what no triangle uses costs nothing. Levels: w/uq/N.px, N.bk of uq.mjs.
from base import *
import pickle
who,D,lam=sys.argv[1],sys.argv[2],float(sys.argv[3]);body='--body' in sys.argv;info=json.load(open(D+'/info.json'));p=pickle.load(open(HERE+'/w/%s-%s.pkl'%(who,'bodythin' if body else os.environ.get('HEADSTAGE','headthin')),'rb'))['parts']['body' if body else 'head'];T=info[0][0]
Q=ras(np.c_[p['U']*T,np.zeros(len(p['U']))],p['F'],T,T)[1];k=p['kind'];wt=np.where(k=='hands',3.,1.) if body else np.where(k=='face',12.,np.where(np.isin(k,['front hair','beard']),2.,1.));W=np.where(Q>=0,wt[np.maximum(Q,0)],0).astype('f4')
# (a step in the tone of a block shows on plain cloth and skin long before its grain does: the mean of each colour counts TONE times)
TONE=float(os.environ.get('TONE','2.2'))
@njit(fastmath=True)
def go(X,w,key,lam):
    # X: blocks, 48 numbers; order as in the file. lit: those that stand for themselves, in bins of their mean tone
    n=len(X);out=np.arange(n);bins=[[0][:0] for _ in range(256)];m=np.empty(n)
    for i in range(n):m[i]=key[i]
    last=-1;nl=0
    for i in range(n):
        best=lam*11.;who=-1;ww=w[i]
        if last>=0:
            s=0.
            for c in range(48):d=X[i,c]-X[last,c];s+=d*d
            if s*ww+lam*.4<best:best=s*ww+lam*.4;who=last
        b=int(m[i]);r=0
        while r<24:
            if 48*(max(r-1,0)*TONE)**2*ww+lam*3.2>=best:break
            for q in (b-r,b+r):
                if q<0 or q>255:continue
                for j in bins[q]:
                    s=0.;lim=(best-lam*3.2)/max(ww,1e-9)
                    for c in range(0,48):
                        d=X[i,c]-X[j,c];s+=d*d
                        if (c&7)==7 and s>lim:break
                    if s*ww+lam*3.2<best:best=s*ww+lam*3.2;who=j
            r+=1
        if who<0:bins[b].append(i);who=i;nl+=1
        out[i]=who;last=who
    return out,nl
import time
for l,(w,h,_,_) in enumerate(info):
    if w<16:break
    t=time.time();bk=np.fromfile(D+'/%d.bk'%l,'u1').reshape(-1,16);px=np.fromfile(D+'/%d.px'%l,'u1').reshape(h,w,4)[...,:3].astype('f4');X=px.reshape(h//4,4,w//4,4,3).transpose(0,2,1,3,4).reshape(-1,48);ww=cv2.dilate(W,np.ones((3,3))) if l==0 else cv2.resize(W,(w,h),interpolation=cv2.INTER_AREA);ww=ww.reshape(h//4,4,w//4,4).max((1,3)).ravel()+.02
    mu=X.reshape(-1,16,3).mean(1,keepdims=True);X2=((X.reshape(-1,16,3)-mu)+mu*TONE).reshape(-1,48).astype('f4');o,nl=go(X2,ww,X.mean(1).astype('f4'),lam);bk[o].tofile(D+'/%d.bk'%l);Y=X[o];e=((X-Y)**2).reshape(len(X),-1).mean(1);print(l,'blocks',len(X),'own',nl,'off (rms of 255): face %.2f hair %.2f'%(np.sqrt(e[ww>=12].mean()) if (ww>=12).any() else 0,np.sqrt(e[(ww<12)&(ww>=1)].mean())),'%.1fs'%(time.time()-t),flush=True)
