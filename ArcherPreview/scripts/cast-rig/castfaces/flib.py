# flib.py: the dumped cast models (tools/facedump.mjs) in the space of the Head joint, millimetres; a straight-on (or turned) picture of the face.
import json,numpy as np,cv2,os
D=os.environ.get('CAST_DUMP','/home/claude/work/faces2/d')+'/'
class Part:pass
def load(k):
    d=D+k+'/';I=json.load(open(d+'info.json'));out=[]
    for p in I['parts']:
        if p['head']<0 or not p['tex']:continue
        r=lambda e,n,t='f4':np.fromfile(d+p['id']+e,t).reshape(-1,n)
        q=Part();q.__dict__.update(p);q.P=r('.pos',3);q.N=r('.nrm',3);q.U=r('.uv',2);q.F=r('.idx',3,'u4').astype(int);J=r('.jnt',4);W=r('.wgt',4);q.hw=(W*(J==p['head'])).sum(1);q.J,q.W=J,W
        ib=np.array(p['ibm']).reshape(4,4).T;q.ib=ib;s=np.linalg.norm(ib[:3,0]);q.s=s
        q.H=(np.c_[q.P,np.ones(len(q.P))]@ib.T)[:,:3]      # head-joint space, model units
        n=q.N@np.linalg.inv(ib[:3,:3]);q.HN=n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9);q.img=cv2.imread(d+p['tex'],1);out.append(q)
    return out
def ras(A,F,w,h):
    # A: x,y,z in pixels, larger z nearer. gives z, triangle, barycentric
    Z=np.full((h,w),-np.inf);ID=np.full((h,w),-1,int);B=np.zeros((h,w,3),'f4');a=A[F];lo=a[:,:,:2].min(1);hi=a[:,:,:2].max(1)
    ok=(hi[:,0]>0)&(lo[:,0]<w)&(hi[:,1]>0)&(lo[:,1]<h)
    for t in np.flatnonzero(ok):
        p=a[t];x0,y0=np.maximum(np.floor(lo[t]-.5).astype(int),0);x1,y1=np.minimum(np.ceil(hi[t]+.5).astype(int),[w,h])
        if x1<=x0 or y1<=y0:continue
        gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
        if abs(d)<1e-12:continue
        u=((p[1,1]-p[2,1])*(gx-p[2,0])+(p[2,0]-p[1,0])*(gy-p[2,1]))/d;v=((p[2,1]-p[0,1])*(gx-p[2,0])+(p[0,0]-p[2,0])*(gy-p[2,1]))/d;s=1-u-v;e=-1e-5;m=(u>=e)&(v>=e)&(s>=e)
        z=u*p[0,2]+v*p[1,2]+s*p[2,2];S=(slice(y0,y1),slice(x0,x1));m&=z>Z[S]
        if m.any():Z[S]=np.where(m,z,Z[S]);ID[S][m]=t;B[S]=np.where(m[...,None],np.stack([u,v,s],-1),B[S])
    return Z,ID,B
def view(parts,c,span,n=900,yaw=0,pitch=0,mm=None,wire=False,back=True):
    # orthographic, round the point c (mm in head space)
    a,b=np.radians(yaw),np.radians(pitch);Ry=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]]);Rx=np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]]);R=Rx@Ry
    best=np.full((n,n),-np.inf);im=np.full((n,n,3),200,'u1');k=n/span
    for q in parts:
        X=(q.H*(mm or 1)-c)@R.T;A=np.stack([X[:,0]*k+n/2,n/2-X[:,1]*k,X[:,2]*k],1);Z,ID,B=ras(A,q.F,n,n);m=(ID>=0)&(Z>best);f=q.F[np.maximum(ID,0)];uv=(q.U[f]*B[...,None]).sum(-2);T=q.img;N=T.shape[0]
        col=cv2.remap(T,(uv[...,0]*N-.5).astype('f4'),(uv[...,1]*N-.5).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);im[m]=col[m];best[m]=Z[m]
        if wire:
            e=(cv2.morphologyEx(ID.astype('f4'),cv2.MORPH_GRADIENT,np.ones((2,2)))>0)&m;im[e]=(im[e]*.4+np.array([255,80,0])*.6).astype('u1')
    return im
def front(parts,x0,x1,y0,y1,k=10,zmin=None,mats=None,back=True,deep=None,turned=False,loose=False,under=None):
    # the skin seen from the front (model space, mm); of what lies one over another the surface at the back of the locks (nearest above zmin). -> picture, z, normals, (part,tri) ids
    w,h=int(round((x1-x0)*k)),int(round((y1-y0)*k));best=np.full((h,w),np.inf if back else -np.inf);im=np.zeros((h,w,3),'u1');nn=np.zeros((h,w,3),'f4');ids=np.full((h,w,2),-1,int)
    for pi,q in enumerate(parts):
        if mats and not any(m in (q.material or '') for m in mats):continue
        P=q.P*1000;F=q.F;a=P[F];n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);c=a.mean(1);keep=((n[:,2]>0)|turned&(np.abs(n[:,2])>.3*np.linalg.norm(n,axis=1)))&(loose|(q.hw[F].max(1)>.3))
        if zmin is not None:keep&=a[:,:,2].min(1)>zmin
        if deep is not None:keep&=~deep(c)
        idx=np.flatnonzero(keep)
        if not len(idx):continue
        A=np.stack([(P[:,0]-x0)*k,(y1-P[:,1])*k,P[:,2]*(-1 if back else 1)],1);Z,ID,B=ras(A,F[idx],w,h);z=np.where(ID>=0,-Z if back else Z,np.inf if back else -np.inf);m=(ID>=0)&((z<best) if back else (z>best))
        if under is not None:m&=z<under
        f=F[idx][np.maximum(ID,0)];uv=(q.U[f]*B[...,None]).sum(-2);N=q.img.shape[0];col=cv2.remap(q.img,(uv[...,0]*N-.5).astype('f4'),(uv[...,1]*N-.5).astype('f4'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);im[m]=col[m];best[m]=z[m];nn[m]=(q.N[f]*B[...,None]).sum(-2)[m];ids[m]=np.stack([np.full_like(ID,pi),idx[np.maximum(ID,0)] if len(idx) else ID],-1)[m]
    return im,best,nn,ids
def grid(im,x0,y1,k,step=5):
    im=im.copy();h,w=im.shape[:2]
    for g in np.arange(np.ceil((y1-h/k)/step)*step,y1,step):yy=min(int((y1-g)*k),h-1);im[yy,::4]=(255,120,0);cv2.putText(im,'%g'%g,(2,yy-2),0,.4,(200,0,0),1)
    for g in np.arange(np.ceil(x0/step)*step,x0+w/k,step):xx=int((g-x0)*k);im[::4,xx]=(255,120,0);cv2.putText(im,'%g'%g,(xx+2,12),0,.4,(200,0,0),1)
    return im
