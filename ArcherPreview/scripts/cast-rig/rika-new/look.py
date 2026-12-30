# look.py : her head straight out of the model as it is bound (rika.glb, unpacked): paint, depth and direction seen from any side, without perspective. MODEL: the file. Everything here is in metres of the model.
import os,json,struct,ctypes,subprocess,tempfile
import numpy as np,cv2
HERE=os.path.dirname(os.path.abspath(__file__));MODEL=os.environ.get('MODEL','/home/claude/rika-new/rika.glb')
def _lib():
    src=os.path.join(HERE,'ras.c');so=os.path.join(tempfile.gettempdir(),'rika-ras-%d.so'%int(os.path.getmtime(src)))
    if not os.path.exists(so):subprocess.check_call(['gcc','-O3','-shared','-fPIC','-o',so+'.new',src,'-lm']);os.replace(so+'.new',so)
    return ctypes.CDLL(so)
L=_lib();ptr=lambda a:a.ctypes.data_as(ctypes.c_void_p)
KIND={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'};WIDE={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Model:
    # parts: name -> dict(P,N,U,J,W,F,T paint bgr); joints; ib: joint -> inverse of where it is bound (4x4, for columns)
    def __init__(s,path=MODEL):
        b=open(path,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=b[28+n:]
        def view(i):v=g['bufferViews'][i];return B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
        def acc(i):a=g['accessors'][i];k=WIDE[a['type']];return np.frombuffer(view(a['bufferView']),KIND[a['componentType']],a['count']*k,a.get('byteOffset',0)).reshape(-1,k)
        s.parts={}
        for p in g['meshes'][0]['primitives']:
            m=g['materials'][p['material']];im=g['images'][g['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']];a=p['attributes'];s.parts[m['name'].replace('_','-')]=dict(P=acc(a['POSITION']).astype(float),N=acc(a['NORMAL']).astype(float),U=acc(a['TEXCOORD_0']).astype(float),J=acc(a['JOINTS_0']).astype(int),W=acc(a['WEIGHTS_0']).astype(float),F=acc(p['indices']).astype('i4').reshape(-1,3),T=cv2.imdecode(np.frombuffer(view(im['bufferView']),'u1'),1))
        k=g['skins'][0];s.joints=[g['nodes'][j]['name'] for j in k['joints']];s.ib={n:m.reshape(4,4).T for n,m in zip(s.joints,acc(k['inverseBindMatrices']).astype(float))};s.head=s.parts['rika-head'];s.body=s.parts['rika-body']
def finer_paint(m,path):
    # the 4096 picture that the model's own 2048 one was reduced from, in its place: for whoever draws on from it. Only if it is really the same.
    big=cv2.imread(path) if path and os.path.exists(path) else None
    if big is None:return False
    small=cv2.resize(big,(m.head['T'].shape[1],m.head['T'].shape[0]),interpolation=cv2.INTER_AREA);d=cv2.absdiff(small,m.head['T']);same=np.bincount(d.ravel(),minlength=256)[7:].sum()<=.005*d.size
    if same:m.head['T']=big
    return bool(same)
def cam(yaw=0,pitch=0):
    a,b=np.radians(yaw),np.radians(pitch);Y=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]]);X=np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]]);return X@Y   # rows: right, up, toward the eye
def draw(part,R,mid,span,w,h=None,keep=None,most=None):
    # span: metres across the picture; most: nothing nearer to the eye than this is seen (a picture of depths). -> paint, depth (nan: nothing), triangle, weights
    h=h or w;k=w/span;X=(part['P']-np.asarray(mid))@R.T;A=np.ascontiguousarray(np.c_[X[:,0]*k+w/2,h/2-X[:,1]*k,X[:,2]],'f4');F=part['F'] if keep is None else part['F'][keep];I=np.ascontiguousarray(F,'i4');Z=np.full(w*h,-9e9,'f4');ID=np.full(w*h,-1,'i4');B=np.zeros((w*h,3),'f4');most=None if most is None else np.ascontiguousarray(most,'f4');L.peel(len(I),ptr(I),ptr(A),w,h,None if most is None else ptr(most),ptr(Z),ptr(ID),ptr(B))
    on=ID>=0;im=np.full((w*h,3),240,'u1');uv=(part['U'][I[ID[on]]]*B[on][:,:,None]).sum(1);T=part['T'];n=T.shape[0];c=np.concatenate([cv2.remap(T,(uv[q:q+30000,0]*n-.5).astype('f4').reshape(-1,1),(uv[q:q+30000,1]*n-.5).astype('f4').reshape(-1,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(-1,3) for q in range(0,len(uv),30000)]) if on.any() else np.zeros((0,3),'u1');im[on]=c
    return im.reshape(h,w,3),np.where(on,Z,np.nan).reshape(h,w),(ID if keep is None else np.where(on,np.flatnonzero(keep)[np.maximum(ID,0)] if keep.dtype==bool else ID,-1)).reshape(h,w),B.reshape(h,w,3)
def shot(m,yaw,pitch,mid,span,w,h=None,ss=2,parts=('rika-body','rika-head')):
    # both parts, softened: for looking at
    h=h or w;R=cam(yaw,pitch);im=np.full((h*ss,w*ss,3),240,'u1');zz=np.full((h*ss,w*ss),-np.inf)
    for n in parts:c,z,_,_=draw(m.parts[n],R,mid,span,w*ss,h*ss);q=np.where(np.isfinite(z),z,-np.inf);o=q>zz;im[o]=c[o];zz[o]=q[o]
    return cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)
