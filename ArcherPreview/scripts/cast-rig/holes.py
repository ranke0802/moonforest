# holes.py GLB clip:pace[:once][:moments] ... : where a leg or a boot of Elena shows as a patch in the skirt's outside, seen from 24 sides (12 round, level and from above),
# as an eye sees it: a patch of leg with the skirt's outer face all round it. Told in cm2. The moments are drawn from the clip evenly. EACH=1 tells every one.
import sys,os,json,struct,subprocess,ctypes,numpy as np,cv2
here=os.path.dirname(os.path.abspath(__file__));L=ctypes.CDLL(os.environ.get('ORAST','/home/claude/wt/model-work/head/c/orast.so'));F=lambda a:a.ctypes.data_as(ctypes.c_void_p);glb=sys.argv[1]
b=open(glb,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bb=b[28+n:];C_={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4};Ty={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4',5122:'<i2'}
def acc(i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(bb[o:o+a['count']*C_[a['type']]*np.dtype(Ty[a['componentType']]).itemsize],Ty[a['componentType']]).reshape(a['count'],-1)
nm=[j['nodes'][q]['name'].replace('mixamorig:','') for q in j['skins'][0]['joints']];off=j['accessors'][j['meshes'][0]['primitives'][0]['attributes']['POSITION']]['count'];tot=sum(j['accessors'][p['attributes']['POSITION']]['count'] for p in j['meshes'][0]['primitives'])
p=j['meshes'][0]['primitives'][1];A=p['attributes'];R,J,W,I=acc(A['POSITION']).astype(float),acc(A['JOINTS_0']),acc(A['WEIGHTS_0']),acc(p['indices']).reshape(-1,3).astype('i4');mn=J[np.arange(len(J)),W.argmax(1)];is_=lambda *k:np.array([any(s in q for s in k) for q in nm])
leg=(is_('UpLeg','Leg','Foot','Toe')[mn])&~((np.hypot(R[:,0],R[:,2])<.034)&(np.abs(R[:,1]-.6)<.002));sk=np.array([q.startswith(('cloth_sk','cloth_tie','cloth_bag','Hips')) for q in nm])[mn]
T=R[I];g=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-12;c=T.mean(1);r=np.hypot(c[:,0],c[:,2])+1e-9;outer=sk[I].all(1)&((g[:,0]*c[:,0]+g[:,2]*c[:,2])/r>.05)&(g[:,1]>-.5);legs=leg[I].all(1);print('leg faces',legs.sum(),'outer cloth',outer.sum())
len_={a['name']:max(float(acc(s['input']).max()) for s in a['samplers']) for a in j['animations']}
px=300;sp=2.0;k=px/sp;pal=np.zeros((4,64,3),'u1');pal[:,8:16]=60;pal[:,24:32]=120;pal[:,40:48]=200;U={'leg':12/64,'out':28/64,'in':44/64}
def holes(P):
    worst=0;at='';tl=0
    for el in(0,28):
        for yaw in range(0,360,30):
            t,e=np.radians(yaw),np.radians(el);X=P[:,0]*np.cos(t)+P[:,2]*np.sin(t);D=-P[:,0]*np.sin(t)+P[:,2]*np.cos(t);Y=P[:,1]-.75;Y,D=Y*np.cos(e)-D*np.sin(e),Y*np.sin(e)+D*np.cos(e);s=np.ascontiguousarray(np.c_[(X+sp/2)*k,(sp/2-Y)*k,D*1000],'f4');q=s[I];fr=((q[:,1,0]-q[:,0,0])*(q[:,2,1]-q[:,0,1])-(q[:,1,1]-q[:,0,1])*(q[:,2,0]-q[:,0,0]))<0;Z=np.full(px*px,-9e9,'f4');C=np.zeros((px,px,3),'u1')
            for m,u in((legs,'leg'),(~legs&outer&fr,'out'),(~legs&~(outer&fr),'in')):
                i=np.ascontiguousarray(I[m]);uv=np.full((len(P),2),[U[u],.5],'f4');L.orast(len(i),F(i),F(s),F(uv),F(pal),64,4,px,px,F(Z),F(C))
            c=C[...,0];m=((c>40)&(c<90)).astype('u1');nb,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8)
            for q in range(1,nb):
                a=st[q,4]
                if a<3:continue
                b_=lab==q;ring=(cv2.dilate(b_.astype('u1'),np.ones((5,5)))>0)&~b_&(m==0);sh=((c[ring]>100)&(c[ring]<150)).mean() if ring.any() else 0
                if sh>.93:
                    v=a/k/k*1e4;tl+=v
                    if v>worst:worst=v;at=f'{yaw}/{el}'
    return worst,at,tl
for a in sys.argv[2:]:
    q=a.split(':');clip=q[0];pace=q[1] if len(q)>1 and q[1] else '0';once=len(q)>2 and q[2]=='1';N=int(q[3]) if len(q)>3 else 16;D_=len_[clip];ts=[D_*(i/(N-1) if once else i/N) for i in range(N)];tmp=f'/tmp/holes-{os.getpid()}.bin';subprocess.run(['node',here+'/studio/body.mjs','pose',tmp,glb,*[f'{clip}:{t:.4f}:{pace}'+(':1' if once else '') for t in ts]],check=True,stdout=subprocess.DEVNULL);V=np.fromfile(tmp,'<f4').reshape(N,tot,3);os.unlink(tmp);o=[holes(v[off:off+len(R)].astype(float)) for v in V];bad=[(t,*x) for t,x in zip(ts,o) if x[0]>.4]
    print(clip.ljust(28),'patches at',len(bad),'of',N,'worst %.1f cm2'%max(x[0] for x in o),' '.join('%.2f:%.1f@%s'%(t,w,s) for t,w,s,_ in (bad if os.environ.get('EACH') else sorted(bad,key=lambda z:-z[1])[:4])))
