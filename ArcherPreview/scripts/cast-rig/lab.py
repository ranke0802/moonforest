import numpy as np,cv2
from g import *
from scipy.sparse import coo_matrix,diags
d=np.load('../tripo/bake/e.npz');P=d['POSITION'];N=d['NORMAL'];U=d['TEXCOORD_0'];I=d['I'];J=d['JOINTS_0'].astype(int);W=d['WEIGHTS_0']
_,w=np.unique(np.round(P,5),axis=0,return_inverse=True);w=w.ravel();m=w.max()+1;Q=np.zeros((m,3));Q[w]=P;F=w[I];F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];E=np.r_[E,E[:,::-1]];A=coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(m,m)).tocsr();A.data[:]=1;D=np.asarray(A.sum(1)).ravel()
t=cv2.GaussianBlur(cv2.imread('../tripo/bake/e-tex.png')[:,:,::-1],(0,0),2).astype(float);uv=np.clip((U*2048).astype(int),0,2047);c0=t[uv[:,1],uv[:,0]]
col=np.zeros((m,3));cnt=np.bincount(w,minlength=m)
for k in range(3):col[:,k]=np.bincount(w,c0[:,k],m)/cnt
def smooth(f,n=1,mask=None):
    for _ in range(n):
        g=(A@f)/(D[:,None] if f.ndim>1 else D);f=.5*f+.5*g if mask is None else np.where(mask[:,None] if f.ndim>1 else mask,.5*f+.5*g,f)
    return f
def major(b,n=2):
    f=b.astype(float)
    for _ in range(n):f=(f+(A@f))/(1+D);f=(f>.5).astype(float)
    return f>.5
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
rb=col[:,0]-col[:,2];v=col.max(1);x,y,z=Q.T;ax=abs(x)
R=Rig('/home/claude/work/models-v2/src/elena-old.glb');WO=np.zeros((m,len(R.joints)));np.add.at(WO,(w[:,None].repeat(4,1),J),W);WO/=WO.sum(1,keepdims=True)
