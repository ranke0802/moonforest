from base import *;import cv2
sys.path.insert(0,'/home/claude/fallen/rig');from kit import draw
from scipy.sparse import coo_matrix
b=B();l=np.load('comp.npy');P,I=b.P,b.i;T=np.fromfile('tex/apprentice-elena-head2-1.rgb','u1').reshape(1024,1024,3)[:,:,::-1].astype(float)
def weld(P):
    _,w=np.unique(np.round(P*2e4).astype(int),axis=0,return_inverse=True);return w.ravel()
def belong():
    ok=np.isin(l,(0,4,7,10,12,13,32));u=b.uv[I].mean(1)%1;c=T[(u[:,1]*1023).astype(int),(u[:,0]*1023).astype(int)];q=P[I].mean(1);r=np.hypot(q[:,0],q[:,2]+.014)
    h=(c[:,0]>c[:,1]-3)&(c[:,2]-c[:,0]<40)&(q[:,1]>1.105)&(q[:,1]<1.33)&((c.mean(1)>100)|(r>.125))&ok[I[:,0]]
    v=np.zeros(len(P),bool);v[I[h].ravel()]=1
    old=b.W[:,[b.ix[n] for n in('cloth_cape','cloth_capeLF','cloth_capeLB','cloth_capeRF','cloth_capeRB')]].sum(1)
    return v,old,ok
if __name__=='__main__':
    v,old,ok=belong();print(v.sum(),(old>.02).sum(),(v&(old>.02)).sum(),(v&(old<=.02)).sum(),(~v&(old>.02)).sum())
    m=(P[I][:,:,1]>1.02).all(1)&~np.isin(l[I[:,0]],(1,33,3,38,39))
    def col(x):return np.c_[60+0*x,60+60*x,60+190*x]
    R=[]
    for f in(old,v.astype(float)):
        R.append(np.hstack([draw([(P,I[m],None,col(f).astype('f4'))],yaw=y,cy=1.2,span=.55,px=420) for y in(0,-60,-90,-130,180)]))
    cv2.imwrite('be.jpg',np.vstack(R))
