from nm import *
def plot(Q,F,col,view,S=800,R=1.0,c=(0,0,0),lab=None):
    # orthographic painter by z-buffer on faces (flat colour)
    a=np.radians(view);d=np.array([np.sin(a),0,np.cos(a)]);r=np.array([np.cos(a),0,-np.sin(a)]);q=Q-np.array(c)
    X=(q@r/R*.5+.5)*S;Y=(-q[:,1]/R*.5+.5)*S;Z=q@d;im=np.full((S,S,3),230,np.uint8);T=F[np.argsort(Z[F].mean(1))]
    e1=np.c_[X,Y][T];n=(e1[:,1,0]-e1[:,0,0])*(e1[:,2,1]-e1[:,0,1])-(e1[:,1,1]-e1[:,0,1])*(e1[:,2,0]-e1[:,0,0])
    for t,k in zip(T,n):
        if k>0:continue
        cv2.fillConvexPoly(im,np.c_[X[t],Y[t]].astype(np.int32),[int(v) for v in col[t].mean(0)[::-1]])
    return im
