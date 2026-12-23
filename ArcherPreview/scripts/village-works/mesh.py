# mesh.py : what clean.py needs to edit a generated building: read a GLB, its loose parts, paint, lining quads, write a GLB.
import json,struct,numpy as np,cv2
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4};T={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
class Mesh:
    def __init__(s,path):
        d=open(path,'rb').read();n=struct.unpack('<I',d[12:16])[0];j=json.loads(d[20:20+n]);b=d[28+n:];P=[];M=[];U=[];F=[];o=0
        def acc(i):
            a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];return np.frombuffer(b,T[a['componentType']],a['count']*N[a['type']],v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,N[a['type']])
        for m in j['meshes']:
            for p in m['primitives']:
                A=p['attributes'];P.append(acc(A['POSITION']));M.append(acc(A['NORMAL']));U.append(acc(A['TEXCOORD_0']));F.append(acc(p['indices']).reshape(-1,3).astype('i8')+o);o+=len(P[-1])
        im=j['images'][0];v=j['bufferViews'][im['bufferView']]
        s.tex=cv2.imdecode(np.frombuffer(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']],'u1'),1)[:,:,::-1].copy()
        s.P,s.N,s.U,s.F=[np.concatenate(x).astype(t) for x,t in ((P,'f8'),(M,'f8'),(U,'f8'),(F,'i8'))];s.parts()
    def parts(s):
        _,w=np.unique(np.round(s.P,4),axis=0,return_inverse=True);w=w.ravel();f=w[s.F];e=np.concatenate([f[:,:2],f[:,1:]]);n=w.max()+1
        s.k,lab=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)),False);s.lab=lab[f[:,0]]
        c=s.P[s.F];s.lo=np.full((s.k,3),9.);s.hi=np.full((s.k,3),-9.);np.minimum.at(s.lo,s.lab,c.min(1));np.maximum.at(s.hi,s.lab,c.max(1))
    def normals(s):a=s.P[s.F];n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);return n/np.maximum(np.linalg.norm(n,axis=1),1e-12)[:,None]
    def area(s):a=s.P[s.F];return np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1)/2
    def drop(s,faces):s.F=s.F[~faces];s.lab=s.lab[~faces]
    def take(s,faces):
        o=object.__new__(Mesh);u,i=np.unique(s.F[faces],return_inverse=True);o.P,o.N,o.U,o.F,o.tex=s.P[u].copy(),s.N[u].copy(),s.U[u].copy(),i.reshape(-1,3),s.tex;o.parts();return o
    def quad(s,p,uv,both=True):
        # p: four corners in order; uv: four, or one point of the picture (a flat colour)
        p=np.asarray(p,'f8');uv=np.asarray(uv,'f8');uv=np.tile(uv,(4,1)) if uv.ndim==1 else uv if len(uv)==4 else uv[[0,1,2,0]];n=np.cross(p[1]-p[0],p[2]-p[0]);n/=np.linalg.norm(n)
        for q,m in ((((0,1,2),(0,2,3)),n),(((2,1,0),(3,2,0)),-n))[:2 if both else 1]:
            o=len(s.P);s.P=np.vstack([s.P,p]);s.N=np.vstack([s.N,np.tile(m,(4,1))]);s.U=np.vstack([s.U,uv]);s.F=np.vstack([s.F,np.array(q)+o]);s.lab=np.append(s.lab,[s.lab.max()+1]*2)
    def uvat(s,faces):
        # a patch of the picture inside the largest of these faces: four corners of a parallelogram, for quad()
        i=int((s.area()*faces).argmax());a,b,c=s.U[s.F[i]];m=(a+b+c)/3;q=np.array([a,(a+b)/2,(b+c)/2,(a+c)/2]);return m+(q-m)*.9
    def lining(s,faces,inset=.02,sink=.02,along=0,trim=(0,0,0,0)):
        # A plane under a roof slope of loose shingles: no sky through its joints (the game draws one side of every face). along: the axis of the
        # ridge; the slope's edge is read at both of its ends, since these ridges are not straight.
        a=s.P[s.F[faces]].reshape(-1,3);b=2-along;k=np.linalg.lstsq(np.c_[np.ones(len(a)),a[:,along],a[:,b]],a[:,1],rcond=None)[0];t=s.uvat(faces);lo,hi=a[:,along].min(),a[:,along].max();C=[]
        for e,m,u,v in ((lo,1,*trim[:2]),(hi,-1,*trim[2:])):
            q=a[abs(a[:,along]-e)<(hi-lo)*.12];x=e+m*inset
            for z in (q[:,b].min()+inset+u,q[:,b].max()-inset-v):p=[0,0,0];p[along],p[b],p[1]=x,z,k[0]+k[1]*x+k[2]*z-sink;C.append(p)
        s.quad([C[0],C[1],C[3],C[2]],t)
    def complete(s,i,b):
        # the missing half of a wall panel: face i mirrored over the edge opposite its corner b
        f=s.F[i];p,q,r=f[(b+1)%3],f[(b+2)%3],f[b];o=len(s.P);s.P=np.vstack([s.P,s.P[p]+s.P[q]-s.P[r]]);s.U=np.vstack([s.U,s.U[r]]);s.N=np.vstack([s.N,s.N[r]]);s.F=np.vstack([s.F,[q,p,o]]);s.lab=np.append(s.lab,s.lab[i])
    def twosided(s,faces):
        # leaves and cloth of one layer: their backs as faces of their own
        f=s.F[faces];u,i=np.unique(f,return_inverse=True);o=len(s.P);s.P=np.vstack([s.P,s.P[u]]);s.N=np.vstack([s.N,-s.N[u]]);s.U=np.vstack([s.U,s.U[u]]);s.F=np.vstack([s.F,i.reshape(-1,3)[:,::-1]+o]);s.lab=np.append(s.lab,s.lab[faces])
    def open_parts(s,most=400):
        # loose parts with a free edge (one layer), by the label of the part
        _,w=np.unique(np.round(s.P,4),axis=0,return_inverse=True);f=w.ravel()[s.F];e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1);_,i,c=np.unique(e,axis=0,return_inverse=True,return_counts=True);n=(c[i.ravel()]==1).reshape(3,-1).sum(0)
        return [k for k in np.unique(s.lab) if n[s.lab==k].sum()>2 and (s.lab==k).sum()<most]
    def raster(s,faces):
        # texels of these faces with the place in space each one shows
        H,W=s.tex.shape[:2];X=[];I=[]
        for f in s.F[faces]:
            u=s.U[f]*[W,H];lo=np.floor(u.min(0)).astype(int)-2;hi=np.ceil(u.max(0)).astype(int)+2;gx,gy=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1]));q=np.stack([gx.ravel()+.5,gy.ravel()+.5],1)
            A=np.array([u[1]-u[0],u[2]-u[0]]).T
            if abs(np.linalg.det(A))<1e-9:continue
            w=np.linalg.solve(A,(q-u[0]).T).T;b=np.stack([1-w.sum(1),w[:,0],w[:,1]],1);k=(b>-.06).all(1)&(q>0).all(1)&(q[:,0]<W)&(q[:,1]<H)
            X.append(b[k]@s.P[f]);I.append(q[k].astype(int))
        return np.concatenate(X),np.concatenate(I)
    def place(s,scale,origin):
        sc=np.broadcast_to(np.asarray(scale,'f8'),3);s.P=(s.P-origin)*sc;s.N=s.N/sc;s.N/=np.maximum(np.linalg.norm(s.N,axis=1),1e-9)[:,None];s.parts()
    def write(s,path):
        u,i=np.unique(s.F,return_inverse=True);P,M,U=s.P[u].astype('<f4'),s.N[u].astype('<f4'),s.U[u].astype('<f4');F=i.reshape(-1,3).astype('<u4');png=cv2.imencode('.png',s.tex[:,:,::-1])[1].tobytes();B=[x.tobytes() for x in (P,M,U,F)]+[png];o=0;V=[]
        for x in B:V.append({'buffer':0,'byteOffset':o,'byteLength':len(x)});o+=len(x)+(-len(x))%4
        j={'asset':{'version':'2.0','generator':'MoonForest village-works'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'TEXCOORD_0':2},'indices':3,'material':0}]}],'materials':[{'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1}}],'textures':[{'source':0}],'images':[{'bufferView':4,'mimeType':'image/png'}],'buffers':[{'byteLength':o}],'bufferViews':V,
         'accessors':[{'bufferView':0,'componentType':5126,'count':len(P),'type':'VEC3','min':P.min(0).tolist(),'max':P.max(0).tolist()},{'bufferView':1,'componentType':5126,'count':len(P),'type':'VEC3'},{'bufferView':2,'componentType':5126,'count':len(P),'type':'VEC2'},{'bufferView':3,'componentType':5125,'count':F.size,'type':'SCALAR'}]}
        h=json.dumps(j).encode();h+=b' '*((-len(h))%4);b=b''.join(x+b'\0'*((-len(x))%4) for x in B);open(path,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(h)+len(b))+struct.pack('<I4s',len(h),b'JSON')+h+struct.pack('<I4s',len(b),b'BIN\0')+b)
        print(path.split('/')[-1],len(F),'tris',P.min(0).round(2),P.max(0).round(2))
