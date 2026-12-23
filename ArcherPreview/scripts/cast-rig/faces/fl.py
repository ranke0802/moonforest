# fl.py : a cast member's head without the game: load (plain2.mjs output), draw it from any side with its picture, find which texels the head has.
import json,struct,ctypes,numpy as np,cv2
W='/home/claude/faces/';L=ctypes.CDLL(W+'fras.so');cp=ctypes.c_void_p
C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16};T={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
class Glb:
    def __init__(s,f):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.b=bytearray(b[28+n:])
        p=s.j['meshes'][0]['primitives'][0];A=p['attributes'];s.pos=A['POSITION']
        s.P=s.acc(A['POSITION']).astype('f4').copy();s.N=s.acc(A['NORMAL']).astype('f4').copy();s.U=s.acc(A['TEXCOORD_0']).astype('f4').copy();s.J=s.acc(A['JOINTS_0']);s.W=s.acc(A['WEIGHTS_0']);s.F=s.acc(p['indices']).reshape(-1,3).astype('i4')
        m=s.j['materials'][p['material']]['pbrMetallicRoughness'];im=s.j['images'][s.j['textures'][m['baseColorTexture']['index']]['source']];v=s.j['bufferViews'][im['bufferView']];o=v.get('byteOffset',0);s.tex=cv2.imdecode(np.frombuffer(bytes(s.b[o:o+v['byteLength']]),'u1'),1)
        nm=[s.j['nodes'][i].get('name','') for i in s.j['skins'][0]['joints']];s.names=nm;h=[i for i,x in enumerate(nm) if x.endswith('Head') or 'HeadTop' in x or 'headfront' in x]
        s.head=(s.W*np.isin(s.J,h)).sum(1)
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);k=C[a['type']];t=np.dtype(T[a['componentType']]);st=v.get('byteStride',0) or k*t.itemsize
        if st==k*t.itemsize:return np.frombuffer(bytes(s.b[o:o+a['count']*st]),t).reshape(-1,k)
        return np.stack([np.frombuffer(bytes(s.b[o+q*st:o+q*st+k*t.itemsize]),t) for q in range(a['count'])])
def ras(P,F,w,h,cull=False):
    A=np.ascontiguousarray(P,'f4');I=np.ascontiguousarray(F,'i4');Z=np.full(w*h,-1e9,'f4');Q=np.full(w*h,-1,'i4');B=np.zeros((w*h,2),'f4');L.fras(len(I),I.ctypes.data_as(cp),A.ctypes.data_as(cp),w,h,Z.ctypes.data_as(cp),Q.ctypes.data_as(cp),B.ctypes.data_as(cp),int(cull));b=np.concatenate([B,1-B.sum(1,keepdims=True)],1);return Z.reshape(h,w),Q.reshape(h,w),b.reshape(h,w,3)
def at(A,F,Q,b):q=np.maximum(Q,0);f=F[q];return (A[f]*b[...,None]).sum(-2)
def turn(P,yaw,pitch=0):
    a,c=np.radians(yaw),np.radians(pitch);x=P[:,0]*np.cos(a)+P[:,2]*np.sin(a);z=-P[:,0]*np.sin(a)+P[:,2]*np.cos(a);y=P[:,1];return np.stack([x,y*np.cos(c)-z*np.sin(c),y*np.sin(c)+z*np.cos(c)],1)
def samp(tex,uv):n=tex.shape;return cv2.remap(tex,(uv[...,0]*n[1]-.5).astype('f4'),(uv[...,1]*n[0]-.5).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def view(M,yaw,span,cy,size=512,cx=0,shade=.22,P=None,N=None,tex=None,sheet=None,ss=2,pitch=0,bg=(196,190,186),raw=False,ink=True):
    # yaw as in the studio: the body turned by yaw about its axis
    P=M.P if P is None else P;N=M.N if N is None else N;w=size*ss;k=w/span;R=turn(P,yaw,pitch);n=turn(N,yaw,pitch);c0=turn(np.array([[0,cy,0.]]),0,pitch)[0,1]
    A=np.stack([(R[:,0]-cx)*k+w/2,(c0-R[:,1])*k+w/2,R[:,2]*k],1);Z,Q,b=ras(A,M.F,w,w);hit=Q>=0
    col=samp(M.tex if tex is None else tex,at(M.U,M.F,Q,b)).astype('f4')
    if sheet is not None:
        # sheet: (picture, uv per triangle corner or -1, which triangles)
        im,uv,on=sheet;m=hit&on[np.maximum(Q,0)];s=samp(im,(uv[np.maximum(Q,0)]*b[...,None]).sum(-2)).astype('f4');col[m]=s[m]
    if raw:return col,Z,Q,b
    nn=at(n,M.F,Q,b);nn/=np.linalg.norm(nn,axis=-1,keepdims=True)+1e-9;l=(nn*np.array([.35,.55,.76])).sum(-1);t=np.clip((l-.12)/.10,0,1);col*=(1-shade*(1-t))[...,None]
    if ink:
        z=np.where(hit,Z,-1e4);d=np.zeros_like(z);r=ss
        for dx,dy in((r,0),(-r,0),(0,r),(0,-r)):d=np.maximum(d,np.roll(z,(dy,dx),(0,1))-z)
        e=np.clip((d/k-.006)/.004,0,1);col=col*(1-e[...,None]*.8)
    col[~hit]=bg
    if ink:
        o=cv2.dilate(hit.astype('u1'),np.ones((2*ss+1,)*2,'u1'))>0;col[o&~hit]=(38,30,34)
    return cv2.resize(col.clip(0,255).astype('u1'),(size,size),interpolation=cv2.INTER_AREA)
def row(ims):return np.concatenate(ims,1)
def label(im,t):cv2.putText(im,t,(8,24),0,.7,(0,0,0),3);cv2.putText(im,t,(8,24),0,.7,(255,255,255),1);return im
