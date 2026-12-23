# skirtw.py : who holds which part of Elena's skirts. Eight strips round the hips, each of two joints, waist to knee and knee to hem
# (src/v03/skirt-legs.js turns them). All the tiers, the apron, the ribbons and the bag take the same field, so none goes through another.
import numpy as np
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));K=8;WAIST=.965;KNEE=.505
RP=lambda f:1/np.sqrt((np.sin(f)/.118)**2+(np.cos(f)/.098)**2)              # where a strip begins, from the middle
RK=[.212,.226,.243,.238,.214,.236,.240,.210]                                    # how far out it is at the knee: ahead, then round by her left
def joints(BB,name):
    # (name, parent, bind matrix)
    out=[]
    for i in range(K):
        f=i*2*np.pi/K;A=np.eye(4);A[:3,3]=[np.sin(f)*RP(f),WAIST,np.cos(f)*RP(f)];B=np.eye(4);B[:3,3]=[np.sin(f)*RK[i],KNEE,np.cos(f)*RK[i]];out+=[('cloth_sk%dA'%i,'Hips',A),('cloth_sk%dB'%i,'cloth_sk%dA'%i,B)]
    return out
def weights(B,W,name,first):
    ix={n:i for i,n in enumerate(name)};P=B['rest'];pt=np.rint(B['part']).astype(int);m=np.isin(pt,(1,24))&(P[:,1]>.235)&(P[:,1]<1.005);y=P[m,1];f=np.degrees(np.arctan2(P[m,0],P[m,2]))%360;q=f/(360/K);i0=np.floor(q).astype(int)%K;t=ss(0,1,q-np.floor(q));wh=ss(.905,1.0,y);wl=ss(.575,.440,y);w=np.zeros((m.sum(),W.shape[1]));r=np.arange(m.sum())
    for i,k in((i0,1-t),((i0+1)%K,t)):w[r,first+2*i]+=k*(1-wh)*(1-wl);w[r,first+2*i+1]+=k*(1-wh)*wl
    w[:,ix['Hips']]=wh;W[m]=w
    # the petticoat inside: its rim goes with the strips, its middle between the hips and both thighs
    m=pt==20;P_=P[m];f=np.degrees(np.arctan2(P_[:,0],P_[:,2]))%360;q=f/(360/K);i0=np.floor(q).astype(int)%K;t=ss(0,1,q-np.floor(q));c=ss(.05,.17,np.hypot(P_[:,0],P_[:,2]));w=np.zeros((m.sum(),W.shape[1]));r=np.arange(m.sum())
    for i,k in((i0,1-t),((i0+1)%K,t)):w[r,first+2*i]+=k*c
    s_=np.where(P_[:,0]>0,ix['LeftUpLeg'],ix['RightUpLeg']);w[r,s_]+=(1-c)*.6;w[r,ix['Hips']]+=(1-c)*.4;W[m]=w;m=pt==21;W[m]=0;W[m,ix['Hips']]=.4;W[m,ix['LeftUpLeg']]=.3;W[m,ix['RightUpLeg']]=.3
    m=np.ones(1);print('skirt',m.sum());return W
