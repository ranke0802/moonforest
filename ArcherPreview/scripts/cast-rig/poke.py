# poke.py BODY.glb MESH.pkl clip[:pace[:once[:n]]].. : what lies just in front of the cloth that ought to cover it, as an eye sees it, in cm2 (2026-12-23):
# her arm through the sleeve, the sleeve through the cape. A patch need not be surrounded (sleevecape.py asks that and misses the notch at a hem).
import sys,os,json,struct,subprocess,ctypes,pickle,numpy as np
here=os.path.dirname(os.path.abspath(__file__));TOOL=os.environ.get('BODYMJS',here+'/studio/body.mjs');L=ctypes.CDLL(os.environ.get('ORAST','/home/claude/work/head/c/orast.so'));F=lambda a:a.ctypes.data_as(ctypes.c_void_p);glb,mesh=sys.argv[1:3]
b=open(glb,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bb=b[28+n:];C_={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4};Ty={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4',5122:'<i2'}
def acc(i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(bb[o:o+a['count']*C_[a['type']]*np.dtype(Ty[a['componentType']]).itemsize],Ty[a['componentType']]).reshape(a['count'],-1)
pr=j['meshes'][0]['primitives'];off=acc(pr[0]['attributes']['POSITION']).shape[0];R=acc(pr[1]['attributes']['POSITION']).astype(float);I=acc(pr[1]['indices']).reshape(-1,3).astype('i4');tot=off+len(R)
S=pickle.load(open(mesh,'rb'))['body'];assert len(S['rest'])==len(R);d=np.linalg.norm(S['rest']-R,axis=1);assert np.median(d)<.002,'other mesh';pt=np.rint(S['part']).astype(int);J,Wt=acc(pr[1]['attributes']['JOINTS_0']),acc(pr[1]['attributes']['WEIGHTS_0']);nm=[j['nodes'][q]['name'].replace('mixamorig:','') for q in j['skins'][0]['joints']]
cape=np.array([q.startswith('cloth_cape') for q in nm])[J[np.arange(len(J)),Wt.argmax(1)]];fp=pt[I];sleeve=(fp==2).all(1);arm=np.isin(fp,(22,10)).all(1)&(R[I][:,:,1].min(1)>.86);cp=cape[I].all(1);T=R[I];g=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);c=T.mean(1);Nf=S['N'][I].mean(1);turn=(g*Nf).sum(1)<0
len_={a['name']:max(float(acc(s['input']).max()) for s in a['samplers']) for a in j['animations']};px=360;sp=2.0;k=px/sp;tex=np.full((4,4,3),200,'u1');uv=np.full((tot,2),.5,'f4')
def layer(I,s,front):
    q=s[I];fr=((q[:,1,0]-q[:,0,0])*(q[:,2,1]-q[:,0,1])-(q[:,1,1]-q[:,0,1])*(q[:,2,0]-q[:,0,0]))<0
    if front:I=np.ascontiguousarray(I[fr])
    Z=np.full(px*px,-9e9,'f4');C=np.zeros((px,px,3),'u1')
    if len(I):L.orast(len(I),F(I),F(s),F(uv),F(tex),4,4,px,px,F(Z),F(C))
    return Z
IA,IS,IC=[np.ascontiguousarray(I[m]) for m in(arm,sleeve,cp)]
def look(P):
    o=[]
    for yaw in range(0,360,30):
        t=np.radians(yaw);X=P[:,0]*np.cos(t)+P[:,2]*np.sin(t);D=-P[:,0]*np.sin(t)+P[:,2]*np.cos(t);s=np.ascontiguousarray(np.c_[(X+sp/2)*k,(sp/2-P[:,1]+1.)*k,D*1000],'f4');A,Sf,Sb,C=layer(IA,s,0),layer(IS,s,1),layer(IS,s,0),layer(IC,s,1);q=1e4/k/k
        o.append((((A>Sf+.3)&(A<Sf+25)&(A>=Sb-.01)&(Sf>-1e8)).sum()*q,((Sf>C+.3)&(Sf<C+30)&(C>-1e8)).sum()*q))
    return np.array(o)
for a in sys.argv[3:]:
    q=a.split(':');clip=q[0];pace=q[1] if len(q)>1 and q[1] else '0';once=len(q)>2 and q[2]=='1';N=int(q[3]) if len(q)>3 else 16;D_=len_[clip];ts=[D_*(i/(N-1) if once else i/N) for i in range(N)];tmp=f'/tmp/poke-{os.getpid()}.bin';subprocess.run(['node',TOOL,'pose',tmp,glb,*[f'{clip}:{t:.4f}:{pace}'+(':1' if once else '') for t in ts]],check=True,stdout=subprocess.DEVNULL);V=np.fromfile(tmp,'<f4').reshape(N,tot,3);os.unlink(tmp);O=np.array([look(v[off:].astype(float)) for v in V]);r=[]
    for w,l in((0,'arm>sleeve'),(1,'sleeve>cape')):
        x=O[...,w];i=np.unravel_index(x.argmax(),x.shape);r.append('%s mean %.2f worst %.1f cm2 (%.2f s, %d deg)'%(l,x.mean(),x.max(),ts[i[0]],i[1]*30))
    print(clip.ljust(22),' | '.join(r),flush=True)
