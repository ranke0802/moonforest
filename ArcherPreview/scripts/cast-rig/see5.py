# see5.py GLB out.jpg [px=520] clip:time:pace:yaw:span:y[:x[:el]] ... : the model as the game poses it (studio/body.mjs: clips, cloth, sleeves), drawn plain, without a
# browser: about a second a picture. No toon and no ink; for those studio/st.mjs. COLS=4. HIDE=bones (regex) leaves out what hangs on them. BACK=1: seen from inside grey.
import sys,os,re,json,struct,subprocess,ctypes,numpy as np,cv2
here=os.path.dirname(os.path.abspath(__file__));SO=os.environ.get('ORAST','/home/claude/wt/model-work/head/c/orast.so');L=ctypes.CDLL(SO);F=lambda a:a.ctypes.data_as(ctypes.c_void_p)
glb,out=sys.argv[1:3];A=sys.argv[3:];px=520
if A[0].startswith('px='):px=int(A.pop(0)[3:])
b=open(glb,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bb=b[28+n:];C_={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4};Ty={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
def acc(i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(bb[o:o+a['count']*C_[a['type']]*np.dtype(Ty[a['componentType']]).itemsize],Ty[a['componentType']]).reshape(a['count'],-1)
PR=[]
for k,p in enumerate(j['meshes'][0]['primitives']):
    v=j['bufferViews'][j['images'][j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']];T=cv2.imdecode(np.frombuffer(bb[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']],'u1'),1);T=np.ascontiguousarray(T);I=acc(p['indices']).reshape(-1,3).astype('i4')
    if os.environ.get('HIDE'):
        nm=[j['nodes'][q]['name'].replace('mixamorig:','') for q in j['skins'][0]['joints']];J,W=acc(p['attributes']['JOINTS_0']),acc(p['attributes']['WEIGHTS_0']);mn=J[np.arange(len(J)),W.argmax(1)];h=np.array([bool(re.search(os.environ['HIDE'],q)) for q in nm]);I=I[~h[mn[I]].any(1)]
    PR.append((np.ascontiguousarray(I),np.ascontiguousarray(acc(p['attributes']['TEXCOORD_0']).astype('f4')),T,j['accessors'][p['attributes']['POSITION']]['count']))
poses=[];[poses.append(q) for q in [':'.join(a.split(':')[:3]) for a in A] if q not in poses];tmp=f'/tmp/see5-{os.getpid()}.bin';subprocess.run(['node',here+'/studio/body.mjs','pose',tmp,glb,*[q+(':1' if os.environ.get('ONCE') else '') for q in poses]],check=True,stdout=subprocess.DEVNULL);V=np.fromfile(tmp,'<f4').reshape(len(poses),-1,3);os.unlink(tmp);ims=[]
for a in A:
    q=a.split(':');P=V[poses.index(':'.join(q[:3]))].astype(float);yaw,sp,cy=map(float,q[3:6]);cx=float(q[6]) if len(q)>6 and q[6] else 0;el=np.radians(float(q[7])) if len(q)>7 else 0;t=np.radians(yaw);k=px/sp*2;w=h=px*2;Z=np.full(w*h,-9e9,'f4');C=np.full((h,w,3),240,'u1')
    X=P[:,0]*np.cos(t)+P[:,2]*np.sin(t);D=-P[:,0]*np.sin(t)+P[:,2]*np.cos(t);Y=P[:,1]-cy;Y,D=Y*np.cos(el)-D*np.sin(el),Y*np.sin(el)+D*np.cos(el);S=np.ascontiguousarray(np.c_[(X-cx+sp/2)*k,(sp/2-Y)*k,D*1000],'f4');o=0
    for I,uv,T,m in PR:
        s=np.ascontiguousarray(S[o:o+m]);o+=m
        if os.environ.get('BACK'):
            e=s[I];f=(e[:,1,0]-e[:,0,0])*(e[:,2,1]-e[:,0,1])-(e[:,1,1]-e[:,0,1])*(e[:,2,0]-e[:,0,0]);G=np.ascontiguousarray(I[f>0]);g=np.zeros((4,4,3),'u1');g[:]=(60,60,230);L.orast(len(G),F(G),F(s),F(uv),F(g),4,4,w,h,F(Z),F(C));I=np.ascontiguousarray(I[f<=0])
        L.orast(len(I),F(I),F(s),F(uv),F(T),T.shape[1],T.shape[0],w,h,F(Z),F(C))
    c=cv2.resize(C,(px,px),interpolation=cv2.INTER_AREA);cv2.putText(c,a,(6,16),0,.42,(0,0,160),1,cv2.LINE_AA);ims.append(c)
c=min(int(os.environ.get('COLS','4')),len(ims));cv2.imwrite(out,np.vstack([np.hstack(ims[i:i+c]+[np.full_like(ims[0],255)]*(c-len(ims[i:i+c]))) for i in range(0,len(ims),c)]),[1,90])
