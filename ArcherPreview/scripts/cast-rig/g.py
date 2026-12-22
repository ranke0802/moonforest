import json,struct,numpy as np,io
T={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'};C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.b=b[20+n+8:]
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];t=T[a['componentType']];c=C[a['type']];z=np.dtype(t).itemsize*c
        o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride') or z
        if st==z:r=np.frombuffer(s.b,t,a['count']*c,o).reshape(-1,c)
        else:r=np.lib.stride_tricks.as_strided(np.frombuffer(s.b,'u1',offset=o)[:1],(a['count'],z),(st,1)).copy().view(t).reshape(-1,c)
        r=r.astype('f8')
        return r/{'i1':127,'u1':255,'i2':32767,'u2':65535}[t] if a.get('normalized') else r
def qm(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def trs(t,r,sc):
    M=np.eye(4);M[:3,:3]=qm(r)*np.array(sc);M[:3,3]=t;return M
class Rig:
    def __init__(s,f):
        g=s.g=G(f);j=g.j;s.nodes=j['nodes'];N=len(s.nodes);s.par=[-1]*N
        for i,n in enumerate(s.nodes):
            for c in n.get('children',[]):s.par[c]=i
        s.loc=[(np.array(n.get('translation',[0,0,0]),float),np.array(n.get('rotation',[0,0,0,1]),float),np.array(n.get('scale',[1,1,1]),float)) for n in s.nodes]
        sk=j['skins'][0];s.joints=sk['joints'];s.ibm=g.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        s.name=[s.nodes[i]['name'].replace('mixamorig:','') for i in s.joints];s.ix={n:i for i,n in enumerate(s.name)}
        s.clips={}
        for a in j.get('animations',[]):
            ch={}
            for c in a['channels']:
                sm=a['samplers'][c['sampler']];ch[(c['target']['node'],c['target']['path'])]=(g.acc(sm['input'])[:,0],g.acc(sm['output']))
            s.clips[a['name']]=ch
        s.bind=np.array([np.linalg.inv(m) for m in s.ibm])
    def world(s,clip=None,t=0,loc=None):
        L=list(loc or s.loc)
        if clip:
            ch=s.clips[clip];
            for (n,p),(ti,o) in ch.items():
                tt=ti[0]+(ti[-1]-ti[0])*t;k=np.searchsorted(ti,tt);k0=max(0,k-1);k1=min(len(ti)-1,k);f=0 if k1==k0 else (tt-ti[k0])/(ti[k1]-ti[k0]);a,b=o[k0],o[k1]
                if p=='rotation' and a@b<0:b=-b
                v=a+(b-a)*f
                if p=='rotation':v=v/np.linalg.norm(v)
                l=list(L[n]);l[{'translation':0,'rotation':1,'scale':2}[p]]=v;L[n]=tuple(l)
        W=[None]*len(L)
        def w(i):
            if W[i] is None:W[i]=trs(*L[i]) if s.par[i]<0 else w(s.par[i])@trs(*L[i])
            return W[i]
        return np.array([w(i) for i in s.joints])
def lbs(P,J,W,S):
    H=np.c_[P,np.ones(len(P))];M=np.einsum('vk,vkij->vij',W,S[J]);return np.einsum('vij,vj->vi',M,H)[:,:3]
