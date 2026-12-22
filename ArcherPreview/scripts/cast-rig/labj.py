import numpy as np,cv2
from g import *
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
d=np.load('../tripo/bake/j.npz');P=d['POSITION']*100;N=d['NORMAL'];U=d['TEXCOORD_0'];I=d['I'];J=d['JOINTS_0'].astype(int);W=d['WEIGHTS_0']
_,w=np.unique(np.round(P,5),axis=0,return_inverse=True);w=w.ravel();m=w.max()+1;Q=np.zeros((m,3));Q[w]=P;F=w[I];F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];E=np.r_[E,E[:,::-1]];A=coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(m,m)).tocsr();A.data[:]=1;D=np.maximum(np.asarray(A.sum(1)).ravel(),1)
nc,comp=connected_components(A)
tex=cv2.imread('../tripo/bake/jr-tex.png');TS=4096
t=cv2.GaussianBlur(tex[:,:,::-1],(0,0),4).astype(float);uv=np.clip((U*TS).astype(int),0,TS-1);c0=t[uv[:,1],uv[:,0]]
cnt=np.bincount(w,minlength=m);col=np.stack([np.bincount(w,c0[:,k],m)/cnt for k in range(3)],1)
def smooth(f,n=1,mask=None):
    for _ in range(n):
        g=(A@f)/(D[:,None] if f.ndim>1 else D);f=.5*f+.5*g if mask is None else np.where(mask[:,None] if f.ndim>1 else mask,.5*f+.5*g,f)
    return f
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
x,y,z=Q.T;ax=abs(x);R=Rig('/home/claude/work/models-v2/src/joachim-old.glb');WO=np.zeros((m,len(R.joints)));np.add.at(WO,(w[:,None].repeat(4,1),J),W);WO/=np.maximum(WO.sum(1,keepdims=True),1e-9)
