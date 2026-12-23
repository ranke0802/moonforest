# capew.py : who holds which part of her cape. Four joints at the shoulders (src/v03/cape-arms.js turns them): the cloth before each arm and the cloth behind it.
import numpy as np
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
JOINTS=(('cloth_capeLF','LeftShoulder','LeftArm'),('cloth_capeLB','LeftShoulder','LeftArm'),('cloth_capeRF','RightShoulder','RightArm'),('cloth_capeRB','RightShoulder','RightArm'))
def violet(B,tex='e-tex-body.png'):
    # corners of the triangles that are painted as the cape
    import cv2;T=cv2.imread('/home/claude/work/head/'+tex).astype(float);I=B['i'];u=B['uv'][I].mean(1);n=T.shape[0];c=T[np.clip((u[:,1]*n).astype(int),0,n-1),np.clip((u[:,0]*n).astype(int),0,n-1)];q=B['P'][I].mean(1);r=np.hypot(q[:,0],q[:,2]);h=(c[:,0]>c[:,1]-3)&(c[:,2]-c[:,0]<40)&(q[:,1]>1.105)&((c.mean(1)>120)|(r>.125));v=np.zeros(len(B['P']),bool);v[I[h].ravel()]=1;return v&B['capeout'] if 'capeout' in B else v
def belong(B):
    # 1: the hanging cloth, 0: the body under it; between them it goes over smoothly along the mesh, so no triangle is torn when the cloth lifts
    from scipy.sparse import coo_matrix
    P,I=B['rest'],B['i'];v=violet(B);pt=np.rint(B['part'])==1;r=np.hypot(P[:,0],P[:,2]);side=(P[:,0]/np.maximum(r,1e-6))**2;_,w=np.unique(np.round(P*2e4).astype(int),axis=0,return_inverse=True);w=w.ravel();n=w.max()+1
    geo=pt&(P[:,2]<-.01)&(r>.094+.030*side)&(P[:,1]<1.215)&(P[:,1]>1.085);one=v&(r>.098+.042*side)|geo;zero=~v&(r<.088+.040*side)|(P[:,1]<1.098)&~(v&(r>.100))|(P[:,1]>1.350)|~pt;f=np.full(n,np.nan);f[w[zero&~geo]]=0;f[w[one]]=1
    E=np.vstack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);L=1/np.maximum(np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1),.002);a,b=w[E[:,0]],w[E[:,1]];A=coo_matrix((np.r_[L,L],(np.r_[a,b],np.r_[b,a])),shape=(n,n)).tocsr();d=np.maximum(np.asarray(A.sum(1)).ravel(),1e-9);fr=np.isnan(f);x=np.where(fr,.5,f)
    for _ in range(300):y=(A@x)/d;x=np.where(fr,y,x)
    # and a little softness over the seeds themselves
    for _ in range(6):x=.5*x+.5*(A@x)/d
    return x[w]
def cape(rest,part,W,name):
    ix={n:i for i,n in enumerate(name)};r=np.hypot(rest[:,0],rest[:,2]);return (np.rint(part)==1)&(rest[:,1]>1.07)&(rest[:,1]<1.345)&(r>.085)&((W[:,ix['cloth_cape']]>.02)|(W[:,ix['LeftArm']]+W[:,ix['RightArm']]>.02))
def weights(rest,part,W,name,fr=(10,72),bk=(28,54),h=(1.325,1.262,1.262,1.165),top=.60,low=.38,z0=.045,mesh=None):
    ix={n:i for i,n in enumerate(name)};n0=W.shape[1];wt=np.c_[W,np.zeros((len(W),4))];be=belong(mesh) if mesh is not None else None;cp=cape(rest,part,W,name) if be is None else (be>.004)&(np.rint(part)==1)
    for sg,k,nm in((1,n0,'LeftArm'),(-1,n0+2,'RightArm')):
        m=cp&(rest[:,0]*sg>.02);x=rest[m,0]*sg;z=rest[m,2]+.012;ang=np.degrees(np.arctan2(x,abs(z)));b=ss(.02,-.03,rest[m,2]);y=rest[m,1];fa=(ss(*fr,ang)*(1-b)+ss(*bk,ang)*b)*(top*ss(h[0],h[1],y)+low*ss(h[2],h[3],y));s=ss(-z0,z0,z)
        fa=fa if be is None else fa*be[m];w=wt[m].copy();w[:,ix[nm]]=0;w[:,n0:]=0;w[w.sum(1)<1e-4,ix['Spine2']]=1;w/=np.maximum(w.sum(1,keepdims=True),1e-6);w*=(1-fa)[:,None];w[:,k]=fa*s;w[:,k+1]=fa*(1-s);wt[m]=w
    if be is not None:
        # nor does the waist hold any of it: its back hem had half stayed with the belt while the rest swung
        g=cp&(rest[:,2]<-.01)&(np.hypot(rest[:,0],rest[:,2])>.094+.030*(rest[:,0]/np.maximum(np.hypot(rest[:,0],rest[:,2]),1e-6))**2)&(rest[:,1]<1.215)&(rest[:,1]>1.085)
        for b in('Hips','Spine','Spine1'):wt[g,ix['cloth_cape']]+=wt[g,ix[b]];wt[g,ix[b]]=0
    # nothing else of the fused body hangs on an arm: the sleeves are a part of their own
    o=np.isin(np.rint(part),(1,4,5,12,18))
    for sd in('Left','Right'):
        for b in('Arm','ForeArm','Hand'):k=ix[sd+b];wt[o,ix['Spine2']]+=wt[o,k];wt[o,k]=0
    return wt
