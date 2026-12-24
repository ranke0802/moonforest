# hview.py head.glb out.jpg [px=420] "yaw:pitch" ... : any head GLB seen straight on (no lens), textured, flat light; faces +Z, y up
import sys,json,struct,numpy as np,cv2,ctypes
L=ctypes.CDLL('/home/claude/work/head/c/orast.so');F=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def load(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=b[28+n:]
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];c={'VEC3':3,'VEC2':2,'SCALAR':1,'VEC4':4}[a['type']];t={5126:'f4',5125:'u4',5123:'u2',5121:'u1'}[a['componentType']]
        s=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride')
        if st and st!=c*np.dtype(t).itemsize:return np.lib.stride_tricks.as_strided(np.frombuffer(B,'u1',a['count']*st,s) ,(a['count'],st))[:,:c*np.dtype(t).itemsize].copy().view(t).reshape(-1,c)
        return np.frombuffer(B,t,a['count']*c,s).reshape(-1,c).copy()
    p=g['meshes'][0]['primitives'][0];A=p['attributes'];im=g['images'][0];v=g['bufferViews'][im['bufferView']];o=v.get('byteOffset',0)
    T=cv2.imdecode(np.frombuffer(B,'u1',v['byteLength'],o),1)
    return dict(P=acc(A['POSITION']),N=acc(A['NORMAL']) if 'NORMAL' in A else None,uv=acc(A['TEXCOORD_0']).astype('f4'),i=acc(p['indices']).reshape(-1,3).astype('i4'),T=T)
def draw(M,yaw,pitch=0,px=420,box=None,ss=2,bg=240,T=None):
    P=M['P'];t,p=np.radians(yaw),np.radians(pitch);x=P[:,0]*np.cos(t)+P[:,2]*np.sin(t);z=-P[:,0]*np.sin(t)+P[:,2]*np.cos(t);y=P[:,1]
    c=box or (0,(P[:,1].min()+P[:,1].max())/2,(P[:,1].max()-P[:,1].min())*1.12);y0=y-c[1];Y=y0*np.cos(p)-z*np.sin(p)+c[1];Z=y0*np.sin(p)+z*np.cos(p)
    w=px*ss;k=w/c[2];A=np.ascontiguousarray(np.c_[(x-c[0])*k+w/2,(c[1]-Y)*k+w/2,Z*1000],'f4');T=np.ascontiguousarray(M['T'] if T is None else T);zb=np.full(w*w,-9e9,'f4');C=np.full((w,w,3),bg,'u1');I=np.ascontiguousarray(M['i']);uv=np.ascontiguousarray(M['uv'])
    L.orast(len(I),F(I),F(A),F(uv),F(T),T.shape[1],T.shape[0],w,w,F(zb),F(C));return cv2.resize(C,(px,px),interpolation=cv2.INTER_AREA),zb.reshape(w,w)
if __name__=='__main__':
    M=load(sys.argv[1]);a=sys.argv[3:];px=420
    if a[0].startswith('px='):px=int(a.pop(0)[3:])
    ims=[]
    for s in a:
        y,p=(s.split(':')+['0'])[:2];im,_=draw(M,float(y),float(p),px);cv2.putText(im,s,(6,16),0,.5,(0,0,160),1);ims.append(im)
    n=min(len(ims),max(1,2000//px));cv2.imwrite(sys.argv[2],np.vstack([np.hstack(ims[i:i+n]+[np.full_like(ims[0],255)]*(n-len(ims[i:i+n]))) for i in range(0,len(ims),n)]),[1,90])
