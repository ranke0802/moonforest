# mount.py who out.glb : the painted head in place of the present one on the present body (skeleton, clips, body untouched).
import sys,os,json,struct,numpy as np,cv2;H=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,'/home/claude/wt/heads/ArcherPreview/scripts/cast-rig');_a=sys.argv;sys.argv=['x'];from facelayer import load;sys.argv=_a
from scipy.spatial import cKDTree
who,out=_a[1:3];BASE={'e':'/home/claude/work/head/e68v8.glb','j':'/home/claude/work/head/j45.glb'}[who];u=dict(e=1.,j=100.)[who];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
b=open(BASE,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=bytearray(b[28+n:]);O=load(BASE);names=[q.split(':')[-1] for q in O['names']];hd,nk=names.index('Head'),names.index('Neck')
D=np.load(f'{H}/plain/{who}'+os.environ.get('VAR','')+'-head.npz');P,N,U,F,L,old=[D[k] for k in('P','N','U','F','L','old')];kv=np.zeros(len(P),int);[kv.__setitem__(F[L==q].ravel(),q) for q in(0,1,2,3)]
J=np.zeros((len(P),4),int);W=np.zeros((len(P),4));J[:,0]=hd;W[:,0]=1
if False:  # the art's head to where this body carries it
    f=json.load(open(f'{H}/reg/{who}-fit.json'));P=(P-f['o'])*f['s']+f['t']
# neck: led down into the collar with the neck
skin=(kv==0)|(kv==2);y0,y1={'e':(1.378,1.402),'j':(1.412,1.450)}[who];w=1-ss(y0,y1,P[:,1]);low=skin&(w>0);J[low,1]=nk;W[low,1]=w[low];W[low,0]=1-w[low]
x=old>=0;J[x]=O['J'][old[x]];W[x]=O['W'][old[x]]
if who=='e':
    x=old>=0;J[x]=O['J'][old[x]];W[x]=O['W'][old[x]]
    # what hangs low follows as the present locks do, the beginning of the plait as the plait
    oi=np.arange(len(O['P']));loose=(oi>=4365);pl=(oi>=2652)&(oi<4365);Wd=np.zeros((len(O['P']),len(names)));np.add.at(Wd,(np.repeat(oi,4),O['J'].ravel().astype(int)),O['W'].ravel())
    for sel,src,a,c in((( kv==1)&~((P[:,0]<-.038)&(P[:,2]>-.03)&(P[:,1]<1.415)),loose,1.395,1.45),((kv==1)&(P[:,0]<-.038)&(P[:,2]>-.03)&(P[:,1]<1.415),pl,1.372,1.415)):
        i=np.flatnonzero(sel&(P[:,1]<c));d,q=cKDTree(O['P'][src]).query(P[i],k=6);g=1/(d+.002)**2;g/=g.sum(1,keepdims=True);m=(Wd[oi[src]][q]*g[...,None]).sum(1);h=ss(a,c,P[i,1])[:,None];m*=1-h;m[:,hd]+=h[:,0];o=np.argsort(-m,1)[:,:4];v=np.take_along_axis(m,o,1);v/=v.sum(1,keepdims=True);J[i]=o;W[i]=v
# the face is lit as one smooth egg: no form of the mesh shows in the shade
c=np.array({'e':(0,1.47,-.02),'j':(0,1.545,.010)}[who]);e=(P-c)*[1,.55,1];e/=np.linalg.norm(e,axis=1,keepdims=True);fa=skin&(np.hypot(P[:,0],P[:,2]+.01)<9);sm=float(os.environ.get('EGG','0'));N=N.copy();N[fa]=N[fa]*(1-sm)+e[fa]*sm;N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
def put(a,ct,ty,**k):
    while len(B)%4:B.append(0)
    j['bufferViews'].append({'buffer':0,'byteOffset':len(B),'byteLength':a.nbytes});B.extend(a.tobytes());j['accessors'].append(dict(bufferView=len(j['bufferViews'])-1,componentType=ct,count=len(a),type=ty,**k));return len(j['accessors'])-1
p=j['meshes'][0]['primitives'][0];X=(P/u).astype('<f4');p['attributes']={'POSITION':put(X,5126,'VEC3',min=X.min(0).tolist(),max=X.max(0).tolist()),'NORMAL':put(N.astype('<f4'),5126,'VEC3'),'TEXCOORD_0':put(U.astype('<f4'),5126,'VEC2'),'JOINTS_0':put(J.astype('u1'),5121,'VEC4'),'WEIGHTS_0':put(W.astype('<f4'),5126,'VEC4')};p['indices']=put(F.astype('<u4').ravel(),5125,'SCALAR')
t=j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index'];img=cv2.imencode('.png',cv2.imread(f'{H}/plain/{who}'+os.environ.get('VAR','')+'-'+os.environ.get('TEX','tex')+'.png'))[1].tobytes()
while len(B)%4:B.append(0)
j['bufferViews'].append({'buffer':0,'byteOffset':len(B),'byteLength':len(img)});B.extend(img);im=j['images'][j['textures'][t]['source']];im['bufferView']=len(j['bufferViews'])-1;im['mimeType']='image/png'
# body side: what the old head and plait used to hide was never painted. Collar and cloak take it from their other half, the stump of the neck the colour of the new neck
if who in 'ej':
    import ctypes;from scipy.ndimage import distance_transform_edt as edt;R_=ctypes.CDLL(H+'/tools/ras.so');pp=lambda a:a.ctypes.data_as(ctypes.c_void_p);bp=j['meshes'][0]['primitives'][1] if len(j['meshes'][0]['primitives'])>1 else j['meshes'][1]['primitives'][0]
    def rd(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];n_={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']];t_={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']];return np.frombuffer(bytes(B),t_,a['count']*n_,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n_).copy()
    bP,bU,bI=rd(bp['attributes']['POSITION']).astype('f4')*u,rd(bp['attributes']['TEXCOORD_0']),rd(bp['indices']).reshape(-1,3).astype('i4');bt=j['materials'][bp['material']]['pbrMetallicRoughness']['baseColorTexture']['index'];bim=j['images'][j['textures'][bt]['source']];bv=j['bufferViews'][bim['bufferView']];BT=cv2.imdecode(np.frombuffer(bytes(B),'u1',bv['byteLength'],bv.get('byteOffset',0)),1);n2=BT.shape[0];print('body picture',BT.shape)
    c_=bP[bI].mean(1);near=c_[:,1]>dict(e=1.27,j=1.36)[who];It=np.ascontiguousarray(bI[near],'i4');A_=np.ascontiguousarray(np.c_[bU*n2,np.zeros(len(bU))],'f4');Zt=np.full(n2*n2,-9e9,'f4');TI=np.full(n2*n2,-1,'i4');Bc=np.zeros((n2*n2,3),'f4');R_.ras(len(It),pp(It),pp(A_),n2,n2,pp(Zt),pp(TI),pp(Bc));mk=TI>=0;tr=It[TI[mk]];px=(bP[tr]*Bc[mk][:,:,None]).sum(1);fn=np.cross(bP[It[:,1]]-bP[It[:,0]],bP[It[:,2]]-bP[It[:,0]]);fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-12);nx=fn[TI[mk]];col=BT.reshape(-1,3)[mk].astype(float);np.savez(f'/tmp/heads/body-{who}.npz',px=px.astype('f4'),nx=nx.astype('f4'),col=col.astype('f4'))
    exec(open(H+f'/tools/body_{who}.py').read())
    bo=BT.reshape(-1,3).copy();bo[mk]=col.clip(0,255).round().astype('u1');bo=bo.reshape(n2,n2,3);ch=(np.abs(bo.astype(int)-BT).max(2)>0);d_,(iy,ix)=edt(~mk.reshape(n2,n2),return_indices=True);rim=(d_>0)&(d_<5)&ch[iy,ix];bo[rim]=bo[iy,ix][rim];img=cv2.imencode('.png',bo)[1].tobytes();print('body picture changed %.2f %%'%(100*ch.mean()))
    while len(B)%4:B.append(0)
    j['bufferViews'].append({'buffer':0,'byteOffset':len(B),'byteLength':len(img)});B.extend(img);bim['bufferView']=len(j['bufferViews'])-1;bim['mimeType']='image/png'
while len(B)%4:B.append(0)
j['buffers']=[{'byteLength':len(B)}];js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(B))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(B))+b'BIN\0'+bytes(B));print(out,'corners',len(P),'triangles',len(F))
