# The skirt as an even net of threads (C columns round, M rows down), and how every corner of the model's skirt lies on it.
import numpy as np
F=np.load('fine.npz');P=F['P'].astype(float);I=F['I'];wsk=F['wsk'];HB=np.array([.003,.957,.016]);C,M=128,31;TOP,LOW=.945,.292;MID=np.array([-.0032,-.0161])
Q=F['Q'].astype(float);wq=np.zeros(len(Q));wq[F['weld']]=wsk;W=F['weld'][I]
def outer():
    # the outermost radius of the cloth along each thread (a fan of rays through the triangles)
    t=Q[W[(wq[W]>0).all(1)]].copy();t[:,:,0]-=MID[0];t[:,:,2]-=MID[1];ys=np.linspace(TOP,LOW,M);R=np.full((M,C),np.nan)
    from cloth import comps
    act=wq>0;T=W[act[W].all(1)];c=comps(T,len(Q));ids,cnt=np.unique(c[np.unique(T)],return_counts=True);main=ids[cnt.argmax()];t=t[c[T[:,0]]==main]
    for k in range(C):
        a=2*np.pi*k/C;d=np.array([np.sin(a),0,np.cos(a)]);s=t@np.array([np.cos(a),0,-np.sin(a)]);f=t@d;g=(s.min(1)<=0)&(s.max(1)>=0)&(f.max(1)>0);tt=t[g];ss=s[g];ff=f[g]
        for m,y in enumerate(ys):
            yy=tt[:,:,1]-y;h=(yy.min(1)<=0)&(yy.max(1)>=0)
            if not h.any():continue
            A,B,D=[np.stack([ss[h][:,i],yy[h][:,i]],1) for i in range(3)];det=(B[:,0]-A[:,0])*(D[:,1]-A[:,1])-(B[:,1]-A[:,1])*(D[:,0]-A[:,0]);ok=np.abs(det)>1e-12;det=np.where(ok,det,1)
            u=((-A[:,0])*(D[:,1]-A[:,1])-(-A[:,1])*(D[:,0]-A[:,0]))/det;v=((B[:,0]-A[:,0])*(-A[:,1])-(B[:,1]-A[:,1])*(-A[:,0]))/det;q=ok&(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)
            if q.any():r=ff[h][:,0]+u*(ff[h][:,1]-ff[h][:,0])+v*(ff[h][:,2]-ff[h][:,0]);R[m,k]=r[q].max()
    for m in range(M):
        b=np.isnan(R[m]);R[m,b]=np.interp(np.where(b)[0],np.where(~b)[0],R[m][~b],period=C) if not b.all() else R[m-1]
    # an even sheet: the folds of the model ride on it
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(R,(1.2,3.0),mode=('nearest','wrap')),ys
R,ys=outer();ang=2*np.pi*np.arange(C)/C
net=np.stack([MID[0]+R*np.sin(ang),np.repeat(ys[:,None],C,1),MID[1]+R*np.cos(ang)],-1)
def tris():
    t=[]
    for m in range(M-1):
        for k in range(C):j=(k+1)%C;a,b,c,d=m*C+k,m*C+j,(m+1)*C+k,(m+1)*C+j;t+=[[a,c,b],[b,c,d]] if (m+k)%2 else [[a,c,d],[a,d,b]]
    return np.array(t)
def lay(X,pts,rest=net):
    """pts of the hanging skirt taken to the net X (M,C,3): along its threads, with their own distance from it"""
    a=np.arctan2(pts[:,0]-MID[0],pts[:,2]-MID[1])/(2*np.pi)*C%C;v=np.clip((TOP-pts[:,1])/(TOP-LOW)*(M-1),0,M-1-1e-6);over=(TOP-pts[:,1])/(TOP-LOW)*(M-1)-v
    k=np.floor(a).astype(int)%C;j=(k+1)%C;m=np.floor(v).astype(int);fu=(a-np.floor(a))[:,None];fv=(v-m)[:,None]
    def at(N):return (N[m,k]*(1-fu)+N[m,j]*fu)*(1-fv)+(N[m+1,k]*(1-fu)+N[m+1,j]*fu)*fv
    def nor(N):
        du=np.roll(N,-1,1)-np.roll(N,1,1);dv=np.gradient(N,axis=0);n=np.cross(dv,du);return n/np.maximum(1e-9,np.linalg.norm(n,axis=2,keepdims=True)),dv/np.maximum(1e-9,np.linalg.norm(dv,axis=2,keepdims=True))
    r=np.hypot(pts[:,0]-MID[0],pts[:,2]-MID[1]);R0=np.hypot(at(rest)[:,0]-MID[0],at(rest)[:,2]-MID[1]);n,d=nor(X);step=(TOP-LOW)/(M-1)
    N_=at(n);N_/=np.linalg.norm(N_,axis=1,keepdims=True);return at(X)+N_*(r-R0)[:,None]+at(d)*(over*step)[:,None]
if __name__=='__main__':print(np.round(R[::6,::16],3));e=lay(net,Q[wq>.5])-Q[wq>.5];print('laid on the hanging net, off by at most (mm)',np.abs(e).max()*1000,np.percentile(np.linalg.norm(e,axis=1)*1000,[50,95]))
