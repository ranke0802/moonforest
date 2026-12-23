# tassetw.py : Joachim's leather skirt, pouches and all, on eight strips of two short joints (src/v03/skirt-legs.js, TASSET), so his thighs push it out
# instead of coming through it (user 2026-12-23: "옷은 옷대로"). What is leather and lies outside the thighs belongs to it; trousers and hands do not.
import numpy as np,cv2
from scipy.sparse import coo_matrix
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));K=8;TOP,MID,HEM=1.005,.885,.778;CZ=.008
def radii(P,shell):
    f=np.degrees(np.arctan2(P[:,0],P[:,2]-CZ))%360;r=np.hypot(P[:,0],P[:,2]-CZ);out=[]
    for y in(TOP,MID,HEM+.012):
        row=[]
        for i in range(K):
            d=np.abs((f-i*360/K+180)%360-180);k=shell&(np.abs(P[:,1]-y)<.030)&(d<20);row.append(np.percentile(r[k],70) if k.sum()>3 else np.nan)
        row=np.array(row);bad=np.isnan(row);row[bad]=np.interp(np.flatnonzero(bad),np.flatnonzero(~bad),row[~bad],period=K) if bad.any() else 0;out.append(row)
    return np.array(out)
def shell(B,W,name):
    ix={n:i for i,n in enumerate(name)};P=B['P'];T=cv2.imread('/home/claude/work/head/j-tex-body.png');n=T.shape[0];uv=np.clip((B['uv']*n).astype(int),2,n-3);c=np.stack([np.median([T[uv[:,1]+a,uv[:,0]+b] for a in(-2,0,2) for b in(-2,0,2)],0)],0)[0].astype(float)
    hand=sum(W[:,i] for n_,i in ix.items() if any(q in n_ for q in('Hand','ForeArm','Arm')))>.15;scarf=sum(W[:,i] for n_,i in ix.items() if n_.startswith('cloth_scarf'))>.2
    lea=(c[:,2]-c[:,0]>30);r=np.hypot(P[:,0],P[:,2]-CZ);return lea,hand|scarf,r
def belong(B,W,name):
    P,I=B['P'],B['i'];lea,off,r=shell(B,W,name);y=P[:,1];s=np.where(P[:,0]>0,1,-1);t=np.hypot(P[:,0]-s*.085,P[:,2]-.028)   # from the thigh's own axis
    one=lea&~off&(y>.779)&(y<1.03)&((t>.096)|(r>.165))&(r>.085);zero=~off&((y<.768)|(y>1.040)|(~lea)&(y<.96)&(t<.10));_,w=np.unique(np.round(P*2e4).astype(int),axis=0,return_inverse=True);w=w.ravel();n=w.max()+1;f=np.full(n,np.nan);f[w[one]]=1;f[w[zero]]=0
    E=np.vstack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);L=1/np.maximum(np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1),.002);a,b=w[E[:,0]],w[E[:,1]];A=coo_matrix((np.r_[L,L],(np.r_[a,b],np.r_[b,a])),shape=(n,n)).tocsr();d=np.maximum(np.asarray(A.sum(1)).ravel(),1e-9);fr=np.isnan(f);x=np.where(fr,.3,f)
    for _ in range(200):x=np.where(fr,(A@x)/d,x)
    for _ in range(2):x=.6*x+.4*(A@x)/d
    x=x[w];x[off]=0;x[y<.768]=0;print('tasset',one.sum(),'legs',zero.sum(),'between',((x>.05)&(x<.95)).sum());return x,one
def joints(B,W,name,US=100.):
    _,one=belong(B,W,name);R=radii(B['P'],one);print('radii',R.round(3).tolist());out=[]
    for i in range(K):
        f=i*2*np.pi/K;A=np.eye(4);A[:3,3]=np.array([np.sin(f)*R[0][i],TOP,CZ+np.cos(f)*R[0][i]])/US;C=np.eye(4);C[:3,3]=np.array([np.sin(f)*R[1][i],MID,CZ+np.cos(f)*R[1][i]])/US;out+=[('cloth_ts%dA'%i,'Hips',A),('cloth_ts%dB'%i,'cloth_ts%dA'%i,C)]
    return out
def weights(B,W,name,first):
    ix={n:i for i,n in enumerate(name)};be,_=belong(B,W[:,:first],name[:first]);m=be>.01;P=B['P'][m];y=P[:,1];f=np.degrees(np.arctan2(P[:,0],P[:,2]-CZ))%360;q=f/(360/K);i0=np.floor(q).astype(int)%K;t=ss(0,1,q-np.floor(q));wh=ss(.955,1.022,y);wl=ss(.920,.850,y);w=np.zeros((m.sum(),W.shape[1]));r=np.arange(m.sum())
    for i,k in((i0,1-t),((i0+1)%K,t)):w[r,first+2*i]+=k*(1-wh)*(1-wl);w[r,first+2*i+1]+=k*(1-wh)*wl
    w[:,ix['Hips']]+=wh;b=be[m][:,None];W[m]=w*b+W[m]*(1-b);return W
