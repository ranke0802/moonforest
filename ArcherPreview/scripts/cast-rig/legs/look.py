# look.py model.glb out.jpg clip t,t,t yaw,yaw : a rigged cast model as it is, one clip
import sys,json,struct,numpy as np,cv2
from scipy.spatial.transform import Rotation as Rn
p,out,clip,ts,yaws=sys.argv[1:6]
b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];S=json.loads(b[20:20+n]);B=b[28+n:]
T={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8,5122:np.int16,5120:np.int8};K={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=S['accessors'][i];v=S['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);k=K[a['type']];d=T[a['componentType']];w=k*np.dtype(d).itemsize;s=v.get('byteStride',w)
    raw=np.frombuffer(B,np.uint8,s*(a['count']-1)+w,o);x=raw[(np.arange(a['count'])[:,None]*s+np.arange(w))].copy().view(d).reshape(a['count'],k).astype(float)
    if a.get('normalized'):x=np.maximum(x/{np.uint8:255,np.uint16:65535,np.int16:32767,np.int8:127}[d],-1)
    return x
N=S['nodes'];par={c:i for i,x in enumerate(N) for c in x.get('children',[])}
A=next(a for a in S['animations'] if a['name']==clip);ch={}
for c in A['channels']:s=A['samplers'][c['sampler']];ch[c['target']['node'],c['target']['path']]=(acc(s['input'])[:,0],acc(s['output']))
end=max(k[-1] for k,_ in ch.values());pr=S['meshes'][0]['primitives'][0];P=acc(pr['attributes']['POSITION']);J=acc(pr['attributes']['JOINTS_0']).astype(int);W=acc(pr['attributes']['WEIGHTS_0']);W/=W.sum(1,keepdims=True);F=acc(pr['indices']).astype(int).reshape(-1,3)
sk=S['skins'][0];IB=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
def val(i,path,t,d):
    if (i,path) in ch:
        k,v=ch[i,path];f=np.clip(np.searchsorted(k,t),0,len(k)-1);g=max(f-1,0);u=0 if f==g or k[f]==k[g] else (t-k[g])/(k[f]-k[g]);x=v[g]*(1-u)+v[f]*u*(np.sign(v[g]@v[f]) if path=='rotation' else 1);return x/np.linalg.norm(x) if path=='rotation' else x
    return np.array(N[i].get(path,d),float)
def world(t):
    G={}
    def g(i):
        if i not in G:
            m=np.eye(4)
            if 'matrix' in N[i]:m=np.array(N[i]['matrix'],float).reshape(4,4).T
            else:m[:3,:3]=Rn.from_quat(val(i,'rotation',t,[0,0,0,1])).as_matrix()*val(i,'scale',t,[1,1,1]);m[:3,3]=val(i,'translation',t,[0,0,0])
            G[i]=g(par[i])@m if i in par else m
        return G[i]
    return np.array([g(j) for j in sk['joints']])
nm=[N[j]['name'].replace('mixamorig:','') for j in sk['joints']]
def skin(t):
    X=world(t)@IB;return np.einsum('nk,nkij,nj->ni',W,X[J],np.c_[P,np.ones(len(P))])[:,:3]
lab=np.array([[70,70,200],[200,120,60],[60,190,90],[60,200,220],[190,80,190],[150,150,150]],float)
cls=np.array([0 if 'LeftUpLeg' in x else 1 if 'LeftLeg' in x else 2 if 'LeftFoot' in x or 'LeftToe' in x else 3 if 'RightUpLeg' in x or 'RightLeg' in x else 4 if 'RightFoot' in x or 'RightToe' in x else 5 for x in nm]);vc=np.einsum('nk,nkc->nc',W,lab[cls][J])
def shot(X,yaw,Z=560):
    H=1.95;c,s=np.cos(yaw),np.sin(yaw);q=X@np.array([[c,0,-s],[0,1,0],[s,0,c]]);sc=Z*.92/H;x=Z*.33+q[:,0]*sc;y=Z*.97-q[:,1]*sc;im=np.full((Z,int(Z*.66),3),225,np.uint8);tr=np.stack([x,y],1)[F];nn=np.cross(q[F[:,1]]-q[F[:,0]],q[F[:,2]]-q[F[:,0]]);l=np.array([.4,.6,.7])/1.005;lit=.45+.55*np.clip(nn@l/np.maximum(np.linalg.norm(nn,axis=1),1e-12),0,1);col=vc[F].mean(1)*lit[:,None]
    for k in np.argsort(q[F][:,:,2].mean(1)):
        if nn[k,2]>0:cv2.fillConvexPoly(im,np.round(tr[k]*8).astype(np.int32),col[k].tolist(),cv2.LINE_8,3)
    return im
if __name__=='__main__':
    im=np.concatenate([np.concatenate([shot(skin(float(t)*end),float(y)) for t in ts.split(',')],1) for y in yaws.split(',')]);cv2.imwrite(out,im,[1,88])
