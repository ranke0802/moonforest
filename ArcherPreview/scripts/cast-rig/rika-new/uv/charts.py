# charts.py : the pieces a painting is cut into (triangles that hang together in the picture), read off a glb
import json,struct,io,numpy as np
from PIL import Image
def load(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);return j,bytearray(b[28+n:])
T={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'};N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(j,B,i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);d=np.dtype('<'+T[a['componentType']]);k=N[a['type']];st=v.get('byteStride',0) or d.itemsize*k
    if st==d.itemsize*k:return np.frombuffer(bytes(B[o:o+st*a['count']]),d).reshape(a['count'],k).copy()
    r=np.frombuffer(bytes(B[o:o+st*(a['count']-1)+d.itemsize*k]),'u1');idx=np.arange(a['count'])[:,None]*st+np.arange(d.itemsize*k)[None];return r[idx].copy().view(d).reshape(a['count'],k)
def picture(j,B,mat):
    t=j['textures'][j['materials'][mat]['pbrMetallicRoughness']['baseColorTexture']['index']];s=t.get('extensions',{}).get('EXT_texture_webp',{}).get('source',t.get('source'));v=j['bufferViews'][j['images'][s]['bufferView']];o=v.get('byteOffset',0);return np.array(Image.open(io.BytesIO(bytes(B[o:o+v['byteLength']]))).convert('RGB')),s
def pieces(uv,tri):
    # corners that share a place in the picture are one
    key=np.round(uv*65536).astype('i8');_,inv=np.unique(key[:,0]*(1<<20)+key[:,1],return_inverse=True);p=np.arange(inv.max()+1)
    def find(x):
        while p[x]!=x:p[x]=p[p[x]];x=p[x]
        return x
    for a,b,c in inv[tri]:
        ra,rb,rc=find(a),find(b),find(c);p[rb]=ra;p[find(rc)]=find(ra)
    root=np.array([find(x) for x in range(len(p))]);r=root[inv[tri[:,0]]];_,own=np.unique(r,return_inverse=True);return own
def fill(shape,uv,tri,own,ss=1):
    # which piece owns each dot of the picture (-1: none); a dot is owned where its middle lies in a triangle
    H,W=shape;M=np.full((H,W),-1,'i4');P=uv[tri]*[W,H]
    for t,(a,b,c) in enumerate(P):
        x0,y0=np.floor(np.minimum(np.minimum(a,b),c)-.5).astype(int);x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)+.5).astype(int);x0=max(x0,0);y0=max(y0,0);x1=min(x1,W-1);y1=min(y1,H-1)
        if x1<x0 or y1<y0:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-9:continue
        u=((b[0]-X)*(c[1]-Y)-(b[1]-Y)*(c[0]-X))/d;v=((c[0]-X)*(a[1]-Y)-(c[1]-Y)*(a[0]-X))/d;w=1-u-v;e=-1e-6;q=(u>=e)&(v>=e)&(w>=e);M[y0:y1+1,x0:x1+1][q]=own[t]
    return M
