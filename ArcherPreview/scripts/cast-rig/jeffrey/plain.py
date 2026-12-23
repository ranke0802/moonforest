# plain.py OUT.glb [noseside] [headonly] : the parts as a plain glb (png pictures, standing in the bind pose), for renders with the camera of out-heads/raw/r.py
from gh import *
import pickle,base64
out,side,only=sys.argv[1],sys.argv[2] if len(sys.argv)>2 else '-',len(sys.argv)>3
M=Glb('/home/claude/faces/r3/youth.glb');body,head=json.load(open('parts.json'));dec=lambda s,t,k:np.frombuffer(base64.b64decode(s),t).reshape(-1,k)
pr=[]
if not only:pr.append((dec(body['P'],'<f4',3),dec(body['N'],'<f4',3),dec(body['U'],'<f4',2),dec(body['F'],'<u2',1),0))
pr.append((dec(head['P'],'<f4',3),dec(head['N'],'<f4',3),dec(head['U'],'<f4',2),dec(head['F'],'<u2',1),1))
cv2.imwrite('b.png',M.tex);im=[open(f,'rb').read() for f in('b.png','sheet.png')];b=bytearray();V=[];A=[]
def view_(x,t=None):
    while len(b)%4:b.append(0)
    V.append(dict(buffer=0,byteOffset=len(b),byteLength=len(x),**({'target':t} if t else {})));b.extend(x);return len(V)-1
def acc_(x,ct,ty,t):x=np.ascontiguousarray(x);A.append(dict(bufferView=view_(x.tobytes(),t),componentType=ct,count=len(x),type=ty,**(dict(min=x.min(0).tolist(),max=x.max(0).tolist()) if ty=='VEC3' else {})));return len(A)-1
prims=[dict(attributes=dict(POSITION=acc_(p,5126,'VEC3',34962),NORMAL=acc_(n,5126,'VEC3',34962),TEXCOORD_0=acc_(u,5126,'VEC2',34962)),indices=acc_(f,5123,'SCALAR',34963),material=m) for p,n,u,f,m in pr]
imgs=[dict(bufferView=view_(x),mimeType='image/png') for x in im];mats=[dict(name=str(i),pbrMetallicRoughness=dict(baseColorTexture=dict(index=i),metallicFactor=0)) for i in(0,1)]
g=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],meshes=[dict(primitives=prims)],materials=mats,textures=[dict(source=0),dict(source=1)],images=imgs,accessors=A,bufferViews=V,buffers=[dict(byteLength=len(b))])
j=json.dumps(g).encode();j+=b' '*(-len(j)%4);b+=b'\0'*(-len(b)%4);open(out,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+bytes(b))
