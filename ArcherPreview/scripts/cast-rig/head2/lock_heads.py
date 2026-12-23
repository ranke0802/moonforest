# lock_heads.py : tests/fixtures/heads-approved.json from the approved files (gen/, read-only) and the shipped models. Run after same_face.py has compared the two.
import json,struct,hashlib,numpy as np
G='/home/claude/wt/out-heads';R='/home/claude/wt/heads/ArcherPreview'
def glb(f):b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];return json.loads(b[20:20+n]),b[28+n:]
def pos(f):
    j,B=glb(f);o=[]
    for m in j['meshes']:
        for p in m['primitives']:a=j['accessors'][p['attributes']['POSITION']];v=j['bufferViews'][a['bufferView']];assert 'byteStride' not in v or v['byteStride']==12;o.append(np.frombuffer(B,'<f4',a['count']*3,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3))
    return np.concatenate(o)
o={'about':"The heads the user approved (2026-12-24): corners of the face of the model as it was generated, on her and his body (metres), and the checksum of the head's picture as it is shipped. Written by scripts/cast-rig/head2/lock_heads.py after shipped and approved have been compared."}
for w,name,g,s,t,bx in(('e','apprentice-elena','e-final-shape',.31557,(-.0094,1.3246,.0091),(1.41,1.535,.06)),('j','joachim','j-2',.31755,(-.0071,1.3812,.0283),(1.44,1.60,.065))):
    P=pos(f'{G}/gen/{g}.glb')*s+np.array(t);f=P[(P[:,1]>bx[0])&(P[:,1]<bx[1])&(np.abs(P[:,0])<bx[2])&(P[:,2]>.03)];sub=f[np.linspace(0,len(f)-1,160).round().astype(int)]
    j,B=glb(f'{R}/src/v03/models/{name}-head2.glb');m=next(q for q in j['materials'] if 'head' in q['name']);v=j['bufferViews'][j['images'][j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['extensions']['KHR_texture_basisu']['source']]['bufferView']];pic=B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
    o[name]=dict(unit=dict(e=1,j=100)[w],approved=hashlib.sha256(open(f'{G}/gen/{g}.glb','rb').read()).hexdigest(),picture=hashlib.sha256(pic).hexdigest(),face=np.round(sub,6).ravel().tolist());print(name,len(f),'corners of the face')
json.dump(o,open(R+'/tests/fixtures/heads-approved.json','w'),separators=(',',':'))
