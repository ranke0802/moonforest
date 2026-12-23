# wplot.py who x0 x1 y0 y1 out deg.. : how much each place goes with the arms (red) or the ribs (blue)
import sys,pickle,numpy as np,cv2
who=sys.argv[1];x0,x1,y0,y1=map(float,sys.argv[2:6]);D=pickle.load(open(who+'-rig.pkl','rb'));Q=D['rest'];W=D['W'];nm=D['name'];ar=W[:,[i for i,n in enumerate(nm) if 'Arm' in n or 'Hand' in n]].sum(1);sh=W[:,[i for i,n in enumerate(nm) if 'Shoulder' in n]].sum(1);F=np.asarray(D['F']['body']).reshape(-1,3);C=np.c_[220*(1-ar)*(1-sh)+30,200*sh+20,220*ar+20];ims=[]
for dg in map(float,sys.argv[7:]):
    t=np.radians(dg);k=800/(y1-y0);w,h=int((x1-x0)*k),800;A=np.c_[Q[:,0]*np.cos(t)-Q[:,2]*np.sin(t),Q[:,1],Q[:,0]*np.sin(t)+Q[:,2]*np.cos(t)];tr=A[F];ok=(tr[:,:,0].max(1)>x0)&(tr[:,:,0].min(1)<x1)&(tr[:,:,1].max(1)>y0)&(tr[:,:,1].min(1)<y1);tr=tr[ok];cc=C[F[ok]];n=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]);a=np.linalg.norm(n,axis=1);n/=np.maximum(a,1e-12)[:,None];m=np.maximum((a/2*k*k*3).astype(int),4);i=np.repeat(np.arange(len(tr)),m);rg=np.random.RandomState(0);r=rg.rand(len(i),2);f=r.sum(1)>1;r[f]=1-r[f];b=np.c_[1-r.sum(1),r][...,None];p=(tr[i]*b).sum(1);c=(cc[i]*b).sum(1)*(.6+.4*np.abs(n[i]@np.array([.4,.5,.75])))[:,None]
    x=((p[:,0]-x0)*k).astype(int);y=((y1-p[:,1])*k).astype(int);g=(x>=0)&(x<w)&(y>=0)&(y<h);o=np.argsort(p[g,2]);im=np.full((h,w,3),240,'u1');im[y[g][o],x[g][o]]=c[g][o]
    for g_ in np.arange(np.ceil(x0*50)/50,x1,.02):cv2.putText(im,'%g'%round(g_*1000),(int((g_-x0)*k),10),0,.35,(0,0,0),1)
    for g_ in np.arange(np.ceil(y0*50)/50,y1,.02):cv2.putText(im,'%g'%round(g_*1000),(0,int((y1-g_)*k)),0,.35,(0,0,0),1)
    ims.append(im)
cv2.imwrite(sys.argv[6],np.hstack(ims))
for s in('LeftArm','LeftForeArm','LeftShoulder'):
    print(s,[ (k,np.shape(D[k])) for k in D if k in('J','joints','pos')][:3])
