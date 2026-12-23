# braidw.py : who holds which part of Elena's plait and of the loose locks by her ears (user 2026-12-23). The plait is one cord of four links
# (src/v03/braid.js moves them); of the locks only what stands off the mass of the hair moves, so none comes away from it.
import numpy as np
from scipy.spatial import cKDTree
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
AT=np.array([[-.076,1.360,.069],[-.084,1.286,.098],[-.090,1.210,.129],[-.092,1.136,.144]])
LOCK=dict(cloth_lockL=(.080,1.475,-.015),cloth_lockR=(-.086,1.475,.028))
def joints(name):
    out=[]
    for i,p in enumerate(AT):M=np.eye(4);M[:3,3]=p;out.append(('cloth_br%d'%i,'Spine2' if i==0 else 'cloth_br%d'%(i-1),M))
    for n,p in LOCK.items():M=np.eye(4);M[:3,3]=p;out.append((n,'Head',M))
    return out
def weights(H,W,name,first):
    ix={n:i for i,n in enumerate(name)};P=H['rest'];pt=np.rint(H['part']).astype(int);m=pt==9;y=P[m,1];w=np.zeros((m.sum(),W.shape[1]));hb=ss(1.372,1.43,y);r=1-hb
    w[:,ix['Head']]=hb;left=ss(1.385,1.335,y);w[:,ix['Spine2']]=r*(1-left)
    # from link to link over the breadth of a lock, so the cord bends as one
    own=r*left;edge=[1-ss(AT[i][1]-.026,AT[i][1]+.026,y) for i in(1,2,3)];share=[1-edge[0],edge[0]*(1-edge[1]),edge[1]*(1-edge[2]),edge[2]]
    for i,k in enumerate(share):w[:,first+i]=own*k
    W[m]=w
    # locks: by how far they stand off the mass of the hair and the head, and how far down
    mass=cKDTree(P[(pt==13)|(pt==7)|(pt==15)]);m=np.flatnonzero(pt==11);d,_=mass.query(P[m]);q=P[m]
    for n,s in(('cloth_lockL',1),('cloth_lockR',-1)):
        a=ss(.010,.030,d)*ss(1.500,1.425,q[:,1])*(q[:,0]*s>.04)*(q[:,2]>-.10);k=a>0;j=m[k];W[j]*=(1-a[k])[:,None];W[j,ix[n]]+=a[k];print(n,k.sum(),'full',(a>.8).sum())
    # the ends of the bob on her left, a little
    m=np.flatnonzero((pt==13)&(P[:,0]>.05)&(P[:,1]<1.43));a=.55*ss(1.425,1.365,P[m,1])*ss(.05,.08,P[m,0]);W[m]*=(1-a)[:,None];W[m,ix['cloth_lockL']]+=a;print('bob',len(m));return W
