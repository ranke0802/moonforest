# glbout.py in.glb pn.npz out.glb [tex.png] : a generated head with other corners/normals (and paint), all else as it is
import sys,json,struct,numpy as np
def write(src,out,P=None,N=None,U=None,I=None,tex=None):
    b=open(src,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=bytearray(b[28+n:]);p=g['meshes'][0]['primitives'][0]
    def put(a,ct,ty,**k):
        while len(B)%4:B.append(0)
        g['bufferViews'].append({'buffer':0,'byteOffset':len(B),'byteLength':a.nbytes});B.extend(a.tobytes());g['accessors'].append(dict(bufferView=len(g['bufferViews'])-1,componentType=ct,count=len(a),type=ty,**k));return len(g['accessors'])-1
    if P is not None:X=np.asarray(P,'<f4');p['attributes']['POSITION']=put(X,5126,'VEC3',min=X.min(0).tolist(),max=X.max(0).tolist())
    if N is not None:p['attributes']['NORMAL']=put(np.asarray(N,'<f4'),5126,'VEC3')
    if U is not None:p['attributes']['TEXCOORD_0']=put(np.asarray(U,'<f4'),5126,'VEC2')
    if I is not None:p['indices']=put(np.asarray(I,'<u4').ravel(),5125,'SCALAR');p.pop('extensions',None);g['extensionsUsed']=[e for e in g.get('extensionsUsed',[]) if e!='FB_ngon_encoding']
    if tex:
        d=open(tex,'rb').read()
        while len(B)%4:B.append(0)
        g['bufferViews'].append({'buffer':0,'byteOffset':len(B),'byteLength':len(d)});B.extend(d);g['images'][0].update(bufferView=len(g['bufferViews'])-1,mimeType='image/png' if tex.endswith('png') else 'image/jpeg')
    while len(B)%4:B.append(0)
    g['buffers']=[{'byteLength':len(B)}];j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(B))+struct.pack('<I',len(j))+b'JSON'+j+struct.pack('<I',len(B))+b'BIN\0'+bytes(B))
if __name__=='__main__':d=np.load(sys.argv[2]);write(sys.argv[1],sys.argv[3],d['P'],d['N'],tex=sys.argv[4] if len(sys.argv)>4 else None)
