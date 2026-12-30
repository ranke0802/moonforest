# samehead.py key MODEL.glb                      : a word for this head (its form, skin and paint): the same for every model that wears it, whatever her body is
# samehead.py put MODEL.glb FINISHED.glb OUT.glb : MODEL with the head as finer.py has finished it in FINISHED (its points in the picture, and the picture), for a new body under the same head
import hashlib,json,struct,sys
import numpy as np
T={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}
def load(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];return json.loads(b[20:20+n]),bytearray(b[28+n:])
def view(j,B,i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];z=np.dtype(T[a['componentType']]).itemsize;return np.ndarray((a['count'],c),T[a['componentType']],B,v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride') or c*z,z))
def head(j):return next(p for p in j['meshes'][0]['primitives'] if 'head' in j['materials'][p['material']]['name'])
def picture(j,p):return j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
def png(j,B,p):
    v=j['bufferViews'][j['images'][picture(j,p)]['bufferView']];o=v.get('byteOffset',0);return bytes(B[o:o+v['byteLength']])
def form(j,B):# places, faces, and which joint (by name) has how much of each corner
    p=head(j);A=p['attributes'];names=np.array([j['nodes'][k]['name'] for k in j['skins'][0]['joints']]);W=view(j,B,A['WEIGHTS_0']);N=names[view(j,B,A['JOINTS_0'])].copy();N[np.asarray(W)<=0]='-';h=hashlib.sha256()
    for k in('POSITION','NORMAL'):h.update(view(j,B,A[k]).tobytes())
    h.update(np.asarray(view(j,B,p['indices'])).astype('u4').tobytes());h.update('|'.join(N.ravel()).encode());h.update(W.tobytes());return h
if sys.argv[1]=='key':
    j,B=load(sys.argv[2]);h=form(j,B);p=head(j);h.update(view(j,B,p['attributes']['TEXCOORD_0']).tobytes());h.update(png(j,B,p));print(h.hexdigest()[:12])
else:
    j,B=load(sys.argv[2]);k,C=load(sys.argv[3])
    if form(j,B).digest()!=form(k,C).digest():sys.exit('samehead.py: another head')
    p,q=head(j),head(k);U=view(k,C,q['attributes']['TEXCOORD_0']);a=j['accessors'][p['attributes']['TEXCOORD_0']];view(j,B,p['attributes']['TEXCOORD_0'])[:]=U
    if 'min' in a:a['min']=[float(x) for x in U.min(0)];a['max']=[float(x) for x in U.max(0)]
    n=png(k,C,q);B+=b'\0'*(-len(B)%4);j['bufferViews'].append(dict(buffer=0,byteOffset=len(B),byteLength=len(n)));j['images'][picture(j,p)]=dict(mimeType='image/png',bufferView=len(j['bufferViews'])-1);B+=n+b'\0'*(-len(n)%4);j['buffers'][0]['byteLength']=len(B)
    t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4);open(sys.argv[4],'wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(t)+len(B),len(t),0x4E4F534A)+t+struct.pack('<II',len(B),0x004E4942)+bytes(B));print('samehead.py: the finished head on',sys.argv[2].split('/')[-1])
