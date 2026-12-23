# graft_head.py BASE.glb DONOR.glb OUT.glb : the head (first primitive) of another build of Elena on this body. Only for looking at both; the bones the
# head uses must be the same ones, by name and by bind pose.
import sys,json,struct,numpy as np
def rd(f):b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];return json.loads(b[20:20+n]),bytearray(b[28+n:])
C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16};T={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
def acc(j,b,i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(bytes(b[o:o+a['count']*C[a['type']]*np.dtype(T[a['componentType']]).itemsize]),T[a['componentType']]).reshape(a['count'],C[a['type']])
j,b=rd(sys.argv[1]);dj,db=rd(sys.argv[2]);p,q=j['meshes'][0]['primitives'][0],dj['meshes'][0]['primitives'][0]
names=lambda J:[J['nodes'][i]['name'] for i in J['skins'][0]['joints']];A,B=names(j),names(dj);ia,ib=acc(j,b,j['skins'][0]['inverseBindMatrices']),acc(dj,db,dj['skins'][0]['inverseBindMatrices'])
J=acc(dj,db,q['attributes']['JOINTS_0']);W=acc(dj,db,q['attributes']['WEIGHTS_0']);used=np.unique(J[W>0]);bad=[B[k] for k in used if B[k] not in A or np.abs(ia[A.index(B[k])]-ib[k]).max()>1e-4];print('bones used',len(used),'different',bad)
if bad:raise SystemExit(1)
mp=np.array([A.index(n) if n in A else 0 for n in B]);new={'JOINTS_0':mp[J].astype('u1')}
def put(a,ct,ty,**k):
    while len(b)%4:b.append(0)
    j['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':a.nbytes});b.extend(a.tobytes());j['accessors'].append(dict(bufferView=len(j['bufferViews'])-1,componentType=ct,count=len(a),type=ty,**k));return len(j['accessors'])-1
P=acc(dj,db,q['attributes']['POSITION']);assert np.isfinite(P).all()
p['attributes']={'POSITION':put(P,5126,'VEC3',min=P.min(0).tolist(),max=P.max(0).tolist()),'NORMAL':put(acc(dj,db,q['attributes']['NORMAL']),5126,'VEC3'),'TEXCOORD_0':put(acc(dj,db,q['attributes']['TEXCOORD_0']),5126,'VEC2'),'JOINTS_0':put(new['JOINTS_0'],5121,'VEC4'),'WEIGHTS_0':put(W,5126,'VEC4')};p['indices']=put(acc(dj,db,q['indices']).astype('<u4').ravel(),5125,'SCALAR')
v=dj['bufferViews'][dj['images'][0]['bufferView']];img=bytes(db[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]);assert img[:8]==b'\x89PNG\r\n\x1a\n'
while len(b)%4:b.append(0)
j['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':len(img)});b.extend(img);j['images'][0]['bufferView']=len(j['bufferViews'])-1
while len(b)%4:b.append(0)
j['buffers']=[{'byteLength':len(b)}];js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open(sys.argv[3],'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(b))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(b))+b'BIN\0'+bytes(b));print('head',len(P),'corners',j['accessors'][p['indices']]['count']//3,'triangles')
