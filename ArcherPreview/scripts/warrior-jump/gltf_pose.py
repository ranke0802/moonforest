# Minimal glTF reader + node forward kinematics for the warrior rig (clip conversion and checks).
import gzip
import json, numpy as np, os
from scipy.spatial.transform import Rotation as R

def read_pose_dump(path):
    opener = gzip.open if os.fspath(path).endswith('.gz') else open
    with opener(path, 'rt', encoding='utf-8') as source:
        return json.load(source)


CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class GLTF:
    def __init__(s,path):
        s.dir=os.path.dirname(path); s.g=json.load(open(path)); s._buf={}
        s.nodes=s.g['nodes']; s.names=[n.get('name','') for n in s.nodes]; s.idx={n:i for i,n in enumerate(s.names)}
        s.parent=[-1]*len(s.nodes)
        for i,n in enumerate(s.nodes):
            for c in n.get('children',[]): s.parent[c]=i
        s.order=[]; 
        def walk(i):
            s.order.append(i)
            for c in s.nodes[i].get('children',[]): walk(c)
        for r in s.g['scenes'][0]['nodes']: walk(r)
        s.rest={}
        for i,n in enumerate(s.nodes):
            s.rest[i]=(np.array(n.get('translation',[0,0,0]),float),np.array(n.get('rotation',[0,0,0,1]),float),np.array(n.get('scale',[1,1,1]),float))
    def buf(s,i):
        if i not in s._buf: s._buf[i]=open(os.path.join(s.dir,s.g['buffers'][i]['uri']),'rb').read()
        return s._buf[i]
    def acc(s,i):
        a=s.g['accessors'][i]; bv=s.g['bufferViews'][a['bufferView']]; b=s.buf(bv['buffer'])
        dt=CT[a['componentType']]; nc=NC[a['type']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0)
        stride=bv.get('byteStride',0); isz=np.dtype(dt).itemsize*nc
        if stride and stride!=isz:
            raw=np.frombuffer(b,np.uint8,count=stride*(a['count']-1)+isz,offset=off)
            arr=np.lib.stride_tricks.as_strided(raw,(a['count'],isz),(stride,1)).copy().view(dt).reshape(a['count'],nc)
        else:
            arr=np.frombuffer(b,dt,count=a['count']*nc,offset=off).reshape(a['count'],nc)
        arr=arr.astype(np.float64) if dt==np.float32 else arr
        if a.get('normalized'):
            arr=arr.astype(np.float64)/np.iinfo(dt).max
        return arr
    def anim(s,name):
        a=next(x for x in s.g['animations'] if x['name']==name); out={}
        for ch in a['channels']:
            sm=a['samplers'][ch['sampler']]; t=s.acc(sm['input'])[:,0]; v=s.acc(sm['output'])
            out[(ch['target']['node'],ch['target']['path'])]=(t,v)
        return out
def mat(t,q,sc):
    M=np.eye(4); M[:3,:3]=R.from_quat(q).as_matrix()*sc; M[:3,3]=t; return M
def sample(ch,time):
    t,v=ch
    if time<=t[0]: return v[0]
    if time>=t[-1]: return v[-1]
    k=np.searchsorted(t,time)-1; u=(time-t[k])/(t[k+1]-t[k])
    a,b=v[k],v[k+1]
    if v.shape[1]==4:
        if np.dot(a,b)<0: b=-b
        r=a*(1-u)+b*u; return r/np.linalg.norm(r)
    return a*(1-u)+b*u
def pose_from_anim(G,A,time):
    P={}
    for i in range(len(G.nodes)):
        t,q,sc=G.rest[i]
        if (i,'translation') in A: t=sample(A[(i,'translation')],time)
        if (i,'rotation') in A: q=sample(A[(i,'rotation')],time)
        if (i,'scale') in A: sc=sample(A[(i,'scale')],time)
        P[i]=(t,q,sc)
    return P
def world(G,P):
    W={}
    for i in G.order:
        L=mat(*P[i]); W[i]=L if G.parent[i]<0 else W[G.parent[i]]@L
    return W
