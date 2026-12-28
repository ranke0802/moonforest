# base.py : what every step reads: the body as it was dumped (npcfaces/d/NAME: p0 body, p1 old face), and a generated head (glb).
import sys,os,json,struct,io,numpy as np,cv2
HERE=os.path.dirname(os.path.abspath(__file__));DUMP='/home/claude/npcfaces/d/'
LUM=np.array([.114,.587,.299])                      # of B,G,R
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
class M_:pass
def info(who):return json.load(open(DUMP+who+'/info.json'))
def part(who,i):
    d=DUMP+who+'/p%d'%i;J=info(who)['parts'][i];r=lambda e,t,n:np.fromfile(d+'.'+e,t).reshape(-1,n);m=M_();m.P=r('pos','f4',3);m.N=r('nrm','f4',3);m.U=r('uv','f4',2);m.J=r('jnt','f4',4).astype(int);m.W=r('wgt','f4',4);m.F=r('idx','u4',3).astype('i4');m.names=[n if ':' in n else 'mixamorig:'+n for n in J['joints']];m.mat=J['material'];m.tex=cv2.imread(DUMP+who+'/'+J['tex'],1)
    assert m.F.max()<len(m.P) and m.J.max()<len(m.names) and abs(m.W.sum(1)-1).max()<.02;return m
CT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Head:
    # a plain glb (no compression): all its triangles under one, with the matrices of its nodes; tex: its base colour, BGR
    def __init__(s,f):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=j=json.loads(b[20:20+n]);s.b=b[28+n:];P,N,U,F=[],[],[],[];at=0
        def walk(i,M):
            nonlocal at
            q=j['nodes'][i];L=np.eye(4)
            if 'matrix' in q:L=np.array(q['matrix'],float).reshape(4,4).T
            else:
                x,y,z,w=q.get('rotation',[0,0,0,1]);R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);L[:3,:3]=R*np.array(q.get('scale',[1,1,1]));L[:3,3]=q.get('translation',[0,0,0])
            M=M@L
            if 'mesh' in q:
                for p in j['meshes'][q['mesh']]['primitives']:
                    A=p['attributes'];v=s.acc(A['POSITION']).astype(float);P.append(v@M[:3,:3].T+M[:3,3]);nn=s.acc(A['NORMAL']).astype(float)@np.linalg.inv(M[:3,:3]);N.append(nn/(np.linalg.norm(nn,axis=1,keepdims=True)+1e-12));U.append(s.acc(A['TEXCOORD_0']).astype(float));F.append(s.acc(p['indices']).reshape(-1,3).astype(int)+at);at+=len(v);s.mat=p.get('material',0)
            for c in q.get('children',[]):walk(c,M)
        for r in j['scenes'][j.get('scene',0)]['nodes']:walk(r,np.eye(4))
        s.P,s.N,s.U,s.F=(np.concatenate(a) for a in(P,N,U,F));t=j['textures'][j['materials'][s.mat]['pbrMetallicRoughness']['baseColorTexture']['index']];i=t.get('source',t.get('extensions',{}).get('EXT_texture_webp',{}).get('source'));v=j['bufferViews'][j['images'][i]['bufferView']];o=v.get('byteOffset',0)
        from PIL import Image;Image.MAX_IMAGE_PIXELS=None;s.tex=np.asarray(Image.open(io.BytesIO(s.b[o:o+v['byteLength']])).convert('RGB'))[...,::-1].copy()
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];assert 'EXT_meshopt_compression' not in v.get('extensions',{}),'compressed glb';t=np.dtype(CT[a['componentType']]);k=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride') or t.itemsize*k
        x=np.ndarray((a['count'],k),t,s.b,o,(st,t.itemsize)).copy();return x/np.iinfo(t).max if a.get('normalized') else x
from numba import njit
@njit(cache=True)
def _ras(A,F,w,h):
    Z=np.full((h,w),-1e18);Q=np.full((h,w),-1,np.int32);B=np.zeros((h,w,3),np.float32)
    for t in range(len(F)):
        a,b,c=A[F[t,0]],A[F[t,1]],A[F[t,2]];d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-12:continue
        x0=max(0,int(np.floor(min(a[0],b[0],c[0])-.5)));x1=min(w,int(np.ceil(max(a[0],b[0],c[0])+.5)));y0=max(0,int(np.floor(min(a[1],b[1],c[1])-.5)));y1=min(h,int(np.ceil(max(a[1],b[1],c[1])+.5)))
        for y in range(y0,y1):
            for x in range(x0,x1):
                u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/d;v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/d;s=1-u-v
                if u<-1e-5 or v<-1e-5 or s<-1e-5:continue
                z=u*a[2]+v*b[2]+s*c[2]
                if z>Z[y,x]:Z[y,x]=z;Q[y,x]=t;B[y,x,0]=u;B[y,x,1]=v;B[y,x,2]=s
    return Z,Q,B
ras=lambda A,F,w,h:_ras(np.asarray(A,float),np.asarray(F,np.int64),w,h)
def samp(T,uv):
    S,W=T.shape[:2];uv=np.asarray(uv,'f4');sh=uv.shape[:-1];q=uv.reshape(-1,2);out=[]
    for i in range(0,len(q),30000):r=q[i:i+30000][None];out.append(cv2.remap(T,r[...,0]*W-.5,r[...,1]*S-.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[0])
    return np.concatenate(out).reshape(*sh,-1)
def tones(m,F=None):
    F=m.F if F is None else F;b=[(1/3,1/3,1/3),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6),(.45,.45,.1),(.1,.45,.45),(.45,.1,.45)];return np.stack([samp(m.tex,(m.U[F]*np.array(w)[None,:,None]).sum(1)) for w in b],1).astype(float)
def rot(yaw,pitch=0):
    a,b=np.radians(yaw),np.radians(pitch);return np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]])@np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]])
def view(parts,yaw=0,pitch=0,span=.5,at=(0,1.55,0),n=700,light=.25,back=.45,ids=False):
    # orthographic; yaw: the camera goes round to her left (+) ; the inside of a surface is dark
    R=rot(yaw,pitch);k=n/span;im=np.full((n,n,3),205.);best=np.full((n,n),-1e17);who=np.full((n,n,2),-1)
    for i,m in enumerate(parts):
        X=(m.P-np.array(at))@R.T;Z,Q,B=ras(np.stack([X[:,0]*k+n/2,n/2-X[:,1]*k,X[:,2]*k],1),m.F,n,n);h=(Q>=0)&(Z>best);f=m.F[np.maximum(Q,0)];col=samp(m.tex,(m.U[f]*B[...,None]).sum(-2)).astype(float);g=np.cross(X[f[...,1]]-X[f[...,0]],X[f[...,2]]-X[f[...,0]]);nn=(m.N[f]*B[...,None]).sum(-2)@R.T;nn/=np.linalg.norm(nn,axis=-1,keepdims=True)+1e-9
        col*=(1-light+light*np.clip(nn[...,2]*.8+nn[...,1]*.4+.1,0,1))[...,None]*np.where(g[...,2]<0,back,1)[...,None];im[h]=col[h];best[h]=Z[h];who[h]=np.stack([np.full_like(Q,i),Q],-1)[h]
    im=im.clip(0,255).astype('u1');return (im,who,best) if ids else im
def lined(im,span,at,step=.05):
    n=im.shape[0];im=im.copy()
    for v in np.arange(-3,3,step):
        x,y=int((v-at[0])/span*n+n/2),int(n/2-(v-at[1])/span*n)
        if 0<=x<n:im[::3,x]=(255,90,0);cv2.putText(im,'%.2f'%v,(x+2,11),0,.36,(190,0,0),1)
        if 0<=y<n:im[y,::3]=(255,90,0);cv2.putText(im,'%.2f'%v,(2,y-2),0,.36,(190,0,0),1)
    return im
grid=lambda rows,f:cv2.imwrite(f,np.concatenate([np.concatenate(r,1) for r in rows]),[1,88])
def weld(P,u=1e-5):
    _,f,i=np.unique(np.round(np.asarray(P,float)/u).astype(np.int64),axis=0,return_index=True,return_inverse=True);return f,i.ravel()
