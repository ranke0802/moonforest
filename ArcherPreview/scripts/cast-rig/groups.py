# groups.py who x0 x1 y0 y1 out keys deg.. : the rig's groups in plain colours, shaded, seen straight on
import sys,pickle,numpy as np,cv2
who=sys.argv[1];x0,x1,y0,y1=map(float,sys.argv[2:6]);out=sys.argv[6];keys=sys.argv[7].split(',');D=pickle.load(open(who+'-rig.pkl','rb'));Q=D['rest'];col=dict(skull=(190,200,240),neck=(120,150,200),ear=(150,170,240),collar=(180,220,220),body=(200,190,180),braidm=(200,150,190),shell=(220,200,210),strand=(180,160,200),hair=(120,100,90),head=(90,110,160),tips=(70,60,120),clip=(90,110,160),cap=(0,120,0),panel=(60,120,60));ims=[]
for dg in map(float,sys.argv[8:]):
    t=np.radians(dg);k=700/(y1-y0);w,h=int((x1-x0)*k),700;Z=np.full(h*w,-9.);C=np.full((h*w,3),240.);rng=np.random.RandomState(0)
    A=np.c_[Q[:,0]*np.cos(t)-Q[:,2]*np.sin(t),Q[:,1],Q[:,0]*np.sin(t)+Q[:,2]*np.cos(t)]
    for key in keys:
        F=np.asarray(D['F'][key]).reshape(-1,3)
        if not len(F):continue
        tr=A[F];ok=(tr[:,:,0].max(1)>x0)&(tr[:,:,0].min(1)<x1)&(tr[:,:,1].max(1)>y0)&(tr[:,:,1].min(1)<y1);tr=tr[ok];n=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]);a=np.linalg.norm(n,axis=1);n/=np.maximum(a,1e-12)[:,None];m=np.maximum((a/2*k*k*3).astype(int),4);i=np.repeat(np.arange(len(tr)),m);r=rng.rand(len(i),2);f=r.sum(1)>1;r[f]=1-r[f];b=np.c_[1-r.sum(1),r][...,None];p=(tr[i]*b).sum(1);sh=.72+.28*np.clip(np.abs(n[i]@np.array([.4,.6,.7])),0,1)
        x=((p[:,0]-x0)*k).astype(int);y=((y1-p[:,1])*k).astype(int);g=(x>=0)&(x<w)&(y>=0)&(y<h);q=y[g]*w+x[g];z=p[g,2];c=np.array(col.get(key,(100,100,100)))*sh[g][:,None];o=np.argsort(z);q,z,c=q[o],z[o],c[o];l=np.r_[q[1:]!=q[:-1],True];
        zz=np.full(h*w,-9.);cc=np.zeros((h*w,3));zz[q]=z;cc[q]=c;u=zz>Z;Z[u]=zz[u];C[u]=cc[u]
    im=C.reshape(h,w,3).astype('u1').copy()
    for g in np.arange(np.ceil(x0*100)/100,x1,.01):cv2.putText(im,'%g'%round(g*1000),(int((g-x0)*k),10),0,.35,(0,0,0),1)
    for g in np.arange(np.ceil(y0*100)/100,y1,.01):cv2.putText(im,'%g'%round(g*1000),(0,int((y1-g)*k)),0,.35,(0,0,0),1);im[min(int((y1-g)*k),h-1),::6]=120
    ims.append(im)
cv2.imwrite(out,np.hstack(ims))
