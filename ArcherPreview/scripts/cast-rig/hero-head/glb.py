import json,struct,numpy as np
import os;G=os.path.dirname(os.path.abspath(__file__))+'/../../../assets/models/violet-warrior-v3.glb'
d=open(G,'rb').read();n=struct.unpack('<I',d[12:16])[0];J=json.loads(d[20:20+n]);B=d[20+n+8:]
T={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8};N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];t=T[a['componentType']];c=N[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0)
    if st and st!=c*np.dtype(t).itemsize:
        r=np.stack([np.frombuffer(B,t,c,o+k*st) for k in range(a['count'])]);return r
    return np.frombuffer(B,t,a['count']*c,o).reshape(-1,c)
def mesh(name):
    m=next(m for m in J['meshes'] if m['name']==name);p=m['primitives'][0];return {k:acc(v) for k,v in p['attributes'].items()}|{'I':acc(p['indices']).reshape(-1,3).astype(np.int64)}
def image(name):
    im=next(i for i in J['images'] if i['name']==name);v=J['bufferViews'][im['bufferView']];return B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
