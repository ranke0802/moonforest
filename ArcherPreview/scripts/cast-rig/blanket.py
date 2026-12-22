# watch-blanket.glb: the wool blanket on the watchtower's boards (drawn in code: a grid with soft folds and a painted weave)
import numpy as np,cv2,json,struct,sys
rng=np.random.RandomState(7);NX,NZ=30,20;W,D=2.04,1.84
u=np.linspace(0,1,NX+1);v=np.linspace(0,1,NZ+1);U,V=np.meshgrid(u,v)
def noise(shape,cells,seed):
    r=np.random.RandomState(seed).rand(cells[0]+1,cells[1]+1).astype('f4');return cv2.resize(r,(shape[1],shape[0]),interpolation=cv2.INTER_CUBIC)
X=(U-.5)*W;Z=(V-.5)*D
# the hem is not straight, the corners lie a little in
X+=.022*np.sin(V*7.1+.6)*(abs(U-.5)*2)**3-.05*np.sign(U-.5)*((abs(U-.5)*2)**6)*((abs(V-.5)*2)**4);Z+=.026*np.sin(U*8.3+1.1)*(abs(V-.5)*2)**3-.05*np.sign(V-.5)*((abs(V-.5)*2)**6)*((abs(U-.5)*2)**4)
fold=lambda a,b,c,w:np.exp(-((U*np.cos(a)+V*np.sin(a)-b)/w)**2)*c
Y=.004+.010*noise(U.shape,(4,6),3)+fold(.35,.95,.013,.035)+fold(-.5,.28,.012,.03)+fold(1.2,.62,.009,.03)
edge=np.minimum(np.minimum(U,1-U)*W,np.minimum(V,1-V)*D);Y*=np.clip(edge/.05,0,1)**.5;Y=np.maximum(Y,.002)
P=np.c_[X.ravel(),Y.ravel(),Z.ravel()];uv=np.c_[U.ravel(),V.ravel()]
q=lambda i,j:i*(NX+1)+j;F=[]
for i in range(NZ):
    for j in range(NX):a,b,c,d=q(i,j),q(i,j+1),q(i+1,j),q(i+1,j+1);F+=[[a,c,b],[b,c,d]]
F=np.array(F)
n=np.zeros_like(P);fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);[np.add.at(n,F[:,k],fn) for k in range(3)];n/=np.linalg.norm(n,axis=1,keepdims=True);assert n[:,1].min()>0
# paint
H,Wd=720,800;y,x=np.mgrid[0:H,0:Wd].astype('f4');xx=x/Wd;yy=y/H
base=np.array([92,94,82],'f4');im=np.ones((H,Wd,3),'f4')*base            # RGB: dull green-grey wool
im*=(1+.10*(noise((H,Wd),(5,7),1)-.5)+.09*(noise((H,Wd),(14,60),2)-.5)+.07*(noise((H,Wd),(70,10),4)-.5))[...,None]
def band(c,w,col,k=1.):
    global im
    e=.0035*np.sin(yy*21+c*9)+.002*np.sin(yy*57);m=np.clip((w/2-abs(xx-c-e))/.004,0,1)[...,None]*k;im=im*(1-m)+np.array(col,'f4')*(.93+.14*noise((H,Wd),(40,6),int(c*100)))[...,None]*m
for c in(.13,.87):band(c,.050,(150,138,110));band(c-.045,.010,(60,58,54));band(c+.045,.010,(60,58,54));band(c,.012,(98,70,74))
band(.20,.007,(62,62,56));band(.80,.007,(62,62,56))
# folds: a soft shade on one side, a light on the other, the way the figures are painted
fy=cv2.resize(Y.astype('f4'),(Wd,H),interpolation=cv2.INTER_CUBIC);gx=cv2.GaussianBlur(cv2.Sobel(fy,cv2.CV_32F,1,0),(0,0),9);gy=cv2.GaussianBlur(cv2.Sobel(fy,cv2.CV_32F,0,1),(0,0),9);l=np.clip((gx+gy*.7)*330,-1,1);im*=(1-.20*np.clip(l,0,1)+.10*np.clip(-l,0,1))[...,None]
ink=np.clip(1-np.minimum(np.minimum(x,Wd-x),np.minimum(y,H-y))/7,0,1)[...,None];im=im*(1-ink*.55)+np.array([44,34,32],'f4')*ink*.55
st=((np.abs(np.minimum(np.minimum(x,Wd-x),np.minimum(y,H-y))-15)<1.6)&(((x+y)//11)%2<1))[...,None];im=np.where(st,im*.6+np.array([168,150,118])*.4,im)
rgb=im.clip(0,255).astype('u1');ok,png=cv2.imencode('.jpg',rgb[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,88]);cv2.imwrite('blanket.png',rgb[...,::-1])
bin_=bytearray();bv=[];ac=[]
def raw(b,t=None):
    while len(bin_)%4:bin_.append(0)
    bv.append({'buffer':0,'byteOffset':len(bin_),'byteLength':len(b),**({'target':t} if t else {})});bin_.extend(b);return len(bv)-1
def add(a,ct,ty,t,**k):ac.append(dict(bufferView=raw(a.tobytes(),t),componentType=ct,count=len(a),type=ty,**k));return len(ac)-1
Pf=P.astype('f4');at={'POSITION':add(Pf,5126,'VEC3',34962,min=Pf.min(0).tolist(),max=Pf.max(0).tolist()),'NORMAL':add(n.astype('f4'),5126,'VEC3',34962),'TEXCOORD_0':add(uv.astype('f4'),5126,'VEC2',34962)};ix=add(F.astype('u2').ravel(),5123,'SCALAR',34963);im_=raw(png.tobytes())
while len(bin_)%4:bin_.append(0)
j=dict(asset={'version':'2.0','generator':'blanket.py'},scene=0,scenes=[{'nodes':[0]}],nodes=[{'mesh':0,'name':'watch-blanket'}],meshes=[{'name':'watch-blanket','primitives':[{'attributes':at,'indices':ix,'material':0}]}],materials=[{'name':'watch-blanket','doubleSided':True,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':1,'baseColorTexture':{'index':0}}}],textures=[{'source':0,'sampler':0}],samplers=[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}],images=[{'mimeType':'image/jpeg','bufferView':im_}],accessors=ac,bufferViews=bv,buffers=[{'byteLength':len(bin_)}])
js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4);out=sys.argv[1];open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(bin_))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(bin_))+b'BIN\0'+bytes(bin_));print(out,len(F),'tris',28+len(js)+len(bin_))
