# capew.py : who holds which part of her cape. Four joints at the shoulders (src/v03/cape-arms.js turns them): the cloth before each arm and the cloth behind it.
import numpy as np
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
JOINTS=(('cloth_capeLF','LeftShoulder','LeftArm'),('cloth_capeLB','LeftShoulder','LeftArm'),('cloth_capeRF','RightShoulder','RightArm'),('cloth_capeRB','RightShoulder','RightArm'))
def cape(rest,part,W,name):
    ix={n:i for i,n in enumerate(name)};r=np.hypot(rest[:,0],rest[:,2]);return (np.rint(part)==1)&(rest[:,1]>1.07)&(rest[:,1]<1.345)&(r>.085)&((W[:,ix['cloth_cape']]>.02)|(W[:,ix['LeftArm']]+W[:,ix['RightArm']]>.02))
def weights(rest,part,W,name,fr=(24,52),bk=(28,54),h=(1.325,1.262,1.262,1.165),top=.60,low=.38,z0=.045):
    ix={n:i for i,n in enumerate(name)};n0=W.shape[1];wt=np.c_[W,np.zeros((len(W),4))];cp=cape(rest,part,W,name)
    for sg,k,nm in((1,n0,'LeftArm'),(-1,n0+2,'RightArm')):
        m=cp&(rest[:,0]*sg>.02);x=rest[m,0]*sg;z=rest[m,2]+.012;ang=np.degrees(np.arctan2(x,abs(z)));b=ss(.02,-.03,rest[m,2]);y=rest[m,1];fa=(ss(*fr,ang)*(1-b)+ss(*bk,ang)*b)*(top*ss(h[0],h[1],y)+low*ss(h[2],h[3],y));s=ss(-z0,z0,z)
        w=wt[m].copy();w[:,ix[nm]]=0;w[:,n0:]=0;w/=np.maximum(w.sum(1,keepdims=True),1e-6);w*=(1-fa)[:,None];w[:,k]=fa*s;w[:,k+1]=fa*(1-s);wt[m]=w
    return wt
