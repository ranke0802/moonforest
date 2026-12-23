# ortho.py who mesh view(deg) x0 x1 y0 y1 out.png [parts] : the painted surface seen straight on, from the texture alone
import sys,pickle,numpy as np,cv2
who,sh,dg=sys.argv[1],sys.argv[2],float(sys.argv[3]);x0,x1,y0,y1=map(float,sys.argv[4:8]);out=sys.argv[8];parts=[int(a) for a in sys.argv[9].split(',')] if len(sys.argv)>9 else None
S=pickle.load(open(who+'-mesh.pkl','rb'))[sh];T=cv2.imread(f'{who}-tex-{sh}.png');H,W=T.shape[:2];P,uv,I=S['P'],S['uv'],S['i'];pt=np.rint(S['part']).astype(int)
if parts:I=I[np.isin(pt[I[:,0]],parts)]
t=np.radians(dg);u=P[:,0]*np.cos(t)-P[:,2]*np.sin(t);d=P[:,0]*np.sin(t)+P[:,2]*np.cos(t)
A=np.c_[u,P[:,1],d];k=900/max(x1-x0,y1-y0);w_,h_=int((x1-x0)*k),int((y1-y0)*k)
Z=np.full((h_,w_),-9.);C=np.full((h_,w_,3),240,'u1');rng=np.random.RandomState(0)
tr=A[I];ok=(tr[:,:,0].max(1)>x0)&(tr[:,:,0].min(1)<x1)&(tr[:,:,1].max(1)>y0)&(tr[:,:,1].min(1)<y1);I=I[ok];tr=tr[ok]
ar=np.linalg.norm(np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]),axis=1)/2;n=np.maximum((ar*k*k*4).astype(int),6);id_=np.repeat(np.arange(len(I)),n);r=rng.rand(len(id_),2);f=r.sum(1)>1;r[f]=1-r[f];b=np.c_[1-r.sum(1),r]
q=(tr[id_]*b[:,:,None]).sum(1);t2=(uv[I][id_]*b[:,:,None]).sum(1);c=T[np.clip((t2[:,1]*H).astype(int),0,H-1),np.clip((t2[:,0]*W).astype(int),0,W-1)]
x=((q[:,0]-x0)*k).astype(int);y=((y1-q[:,1])*k).astype(int);g=(x>=0)&(x<w_)&(y>=0)&(y<h_);x,y,z,c=x[g],y[g],q[g,2],c[g];o=np.argsort(z);C[y[o],x[o]]=c[o]
for gx in np.arange(np.ceil(x0*100)/100,x1,.01):cv2.putText(C,'%g'%round(gx*1000),(int((gx-x0)*k),12),0,.4,(0,0,0),1);C[14:20,min(int((gx-x0)*k),w_-1)]=0
for gy in np.arange(np.ceil(y0*100)/100,y1,.01):cv2.putText(C,'%g'%round(gy*1000),(0,int((y1-gy)*k)),0,.4,(0,0,0),1);C[min(int((y1-gy)*k),h_-1),0:8]=0
cv2.imwrite(out,C)
