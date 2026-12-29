import json,struct,numpy as np,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
import os;P=os.environ.get('BIRD','courier-bird.glb')   # the bird as it was before (git show 1fea8203:ArcherPreview/src/v03/models/village-pets/courier-bird.glb)
b=open(P,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bin_=b[20+n+8:]
def acc(i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];d={5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']];s=np.dtype(d).itemsize*c;st=v.get('byteStride',s)
    return np.stack([np.frombuffer(bin_,d,c,o+k*st) for k in range(a['count'])]) if st!=s else np.frombuffer(bin_,d,a['count']*c,o).reshape(-1,c)
p=j['meshes'][0]['primitives'][0];V=acc(p['attributes']['POSITION']);W=acc(p['attributes']['WEIGHTS_0']);J=acc(p['attributes']['JOINTS_0']);I=acc(p['indices']).reshape(-1,3)
names=[j['nodes'][i]['name'] for i in j['skins'][0]['joints']]
w=np.zeros((len(V),len(names)));
for k in range(4): np.add.at(w,(np.arange(len(V)),J[:,k]),W[:,k])
if __name__=='__main__':
    print(V.min(0),V.max(0));R,L=w[:,names.index('wing.R')],w[:,names.index('wing.L')]
    for nm,x in(('R',R),('L',L)):
        s=x>.5;print(nm,s.sum(),V[s].min(0).round(3),V[s].max(0).round(3),'partial',((x>.02)&(x<.98)).sum())
    fig,ax=plt.subplots(1,3,figsize=(24,9));c=np.stack([.3+.7*R,np.full(len(V),.35),.3+.7*L],1).clip(0,1)
    tri=V[I];nr=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-9
    from matplotlib.collections import PolyCollection
    for a,(u,v,d,s,t) in zip(ax,[(0,1,2,-1,'back'),(2,1,0,1,'left side'),(0,2,1,1,'top')]):
        dep=tri[:,:,d].mean(1)*s;o=np.argsort(dep);sh=(.55+.45*np.abs(nr[:,d]))[:,None];a.add_collection(PolyCollection(tri[o][:,:,[u,v]],facecolors=(c[I].mean(1)*sh)[o]));a.autoscale();a.set_aspect('equal');a.set_title(t)
    plt.tight_layout();plt.savefig('w.png',dpi=60)
