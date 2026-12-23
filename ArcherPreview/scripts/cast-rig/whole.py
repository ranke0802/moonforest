# whole.py who view(0|1|2) x0 x1 y0 y1 out.jpg : the sheet beside the whole model (head and body), same millimetres
import sys,pickle,numpy as np,cv2
who,vi=sys.argv[1],int(sys.argv[2]);x0,x1,y0,y1=map(float,sys.argv[3:7]);v=pickle.load(open(who+'-views.pkl','rb'))[vi];s=v['s'] if 's' in v else {'e':540,'j':614}[who]
deg=float(sys.argv[8]) if len(sys.argv)>8 else v['deg'];M=pickle.load(open(who+'-mesh.pkl','rb'));k=900/max(x1-x0,y1-y0);w,h=int((x1-x0)*k),int((y1-y0)*k);C=np.full((h,w,3),240,'u1');Q=[]
rng=np.random.RandomState(0);t=np.radians(deg)
for sh in M:
    S=M[sh];T=cv2.imread(f'{who}-tex-{sh}.png')
    if T is None:print('no tex',sh);continue
    H,W=T.shape[:2];P,uv,I=S['P'],S['uv'],S['i'];A=np.c_[P[:,0]*np.cos(t)-P[:,2]*np.sin(t),P[:,1],P[:,0]*np.sin(t)+P[:,2]*np.cos(t)]
    tr=A[I];ok=(tr[:,:,0].max(1)>x0)&(tr[:,:,0].min(1)<x1)&(tr[:,:,1].max(1)>y0)&(tr[:,:,1].min(1)<y1);I=I[ok];tr=tr[ok]
    ar=np.linalg.norm(np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]),axis=1)/2;n=np.maximum((ar*k*k*4).astype(int),6);i=np.repeat(np.arange(len(I)),n);r=rng.rand(len(i),2);f=r.sum(1)>1;r[f]=1-r[f];b=np.c_[1-r.sum(1),r]
    q=(tr[i]*b[:,:,None]).sum(1);u=(uv[I][i]*b[:,:,None]).sum(1);Q.append((q,T[np.clip((u[:,1]*H).astype(int),0,H-1),np.clip((u[:,0]*W).astype(int),0,W-1)]))
q=np.concatenate([a for a,_ in Q]);c=np.concatenate([b for _,b in Q]);x=((q[:,0]-x0)*k).astype(int);y=((y1-q[:,1])*k).astype(int);g=(x>=0)&(x<w)&(y>=0)&(y<h);x,y,z,c=x[g],y[g],q[g,2],c[g];o=np.argsort(z);C[y[o],x[o]]=c[o]
X,Y=np.meshgrid(x0+np.arange(w)/k,y1-np.arange(h)/k);im=v['im'].clip(0,255).astype('u1');sh=cv2.remap(im,((v['cx']+X*s)*4).astype('f4'),((v['cy']-Y*s)*4).astype('f4'),cv2.INTER_LINEAR)
for gy in np.arange(np.ceil(y0*50)/50,y1,.02):
    for a in(sh,C):cv2.line(a,(0,int((y1-gy)*k)),(w,int((y1-gy)*k)),(200,120,0),1);cv2.putText(a,'%g'%round(gy*1000),(2,int((y1-gy)*k)-2),0,.45,(0,0,0),1)
for gx in np.arange(np.ceil(x0*50)/50,x1,.02):
    for a in(sh,C):cv2.line(a,(int((gx-x0)*k),0),(int((gx-x0)*k),h),(200,120,0),1)
cv2.imwrite(sys.argv[7],np.hstack([sh,C]),[1,88]);print(sorted(M),C.shape)
