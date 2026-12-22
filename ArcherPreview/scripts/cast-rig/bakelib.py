import numpy as np,cv2,ctypes
L=ctypes.CDLL('/home/claude/work/rig/ras.so')
def ras(v,f,W,H,cons=0):
    v=np.ascontiguousarray(v,'f4');f=np.ascontiguousarray(f,'i4');i=np.empty(W*H,'i4');b=np.zeros((W*H,2),'f4');z=np.empty(W*H,'f4')
    p=lambda a:a.ctypes.data_as(ctypes.c_void_p);L.ras(p(v),p(f),len(f),W,H,p(i),p(b),p(z),cons);return i.reshape(H,W),b.reshape(H,W,2),z.reshape(H,W)
def interp(A,f,i,b):
    t=f[np.maximum(i,0)];u=b[...,0:1];w=b[...,1:2];return A[t[...,0]]*(1-u-w)+A[t[...,1]]*u+A[t[...,2]]*w
def sample(im,x,y,mode=cv2.INTER_CUBIC):
    s=x.shape;x=np.asarray(x,'f4').reshape(-1);y=np.asarray(y,'f4').reshape(-1);n=len(x);w=4096;p=(-n)%w;x=np.r_[x,np.zeros(p,'f4')].reshape(-1,w);y=np.r_[y,np.zeros(p,'f4')].reshape(-1,w)
    r=cv2.remap(im,x-.5,y-.5,mode,borderMode=cv2.BORDER_REPLICATE);c=r.shape[2] if r.ndim==3 else 1;return r.reshape(-1,c)[:n].reshape(*s,c)
