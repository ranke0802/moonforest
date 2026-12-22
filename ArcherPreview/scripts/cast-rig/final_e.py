# final_e.py rig.pkl out.glb : new atlas (two sheets), new paint, new rig, the old clips
import sys,pickle,json,struct,numpy as np
from g import *
pk,out=sys.argv[1:3];r=Rig('/home/claude/work/models-v2/src/elena-old.glb');D=pickle.load(open(pk,'rb'));AT=np.load('atlas_e.npz');d=np.load('../tripo/bake/e.npz');j=r.g.j;w=D['w']
P=D.get('P',d['POSITION']);N=D.get('N',d['NORMAL'])
for a in j['animations']:a['channels']=[c for c in a['channels'] if c['target']['path']=='rotation' or c['target']['path']=='translation' and c['target']['node']==r.joints[r.ix['Hips']]]   # only the hips travel; bones keep their length
keep=set();
for a in j['animations']:
    for s in a['samplers']:keep|={s['input'],s['output']}
bin=bytearray();bv=[];ac=[];mp={}
def raw(b):
    while len(bin)%4:bin.append(0)
    bv.append({'buffer':0,'byteOffset':len(bin),'byteLength':len(b)});bin.extend(b);return len(bv)-1
def add(a,ct,ty,**k):
    ac.append(dict(bufferView=raw(a.tobytes()),componentType=ct,count=len(a),type=ty,**k));return len(ac)-1
for i in sorted(keep):
    o=j['accessors'][i];v=j['bufferViews'][o['bufferView']];b=r.g.b;z=np.dtype(T[o['componentType']]).itemsize*C[o['type']];s=v.get('byteStride') or z;q=v.get('byteOffset',0)+o.get('byteOffset',0)
    data=b''.join(b[q+k*s:q+k*s+z] for k in range(o['count']));n={k:x for k,x in o.items() if k not in('bufferView','byteOffset')};n['bufferView']=raw(data);ac.append(n);mp[i]=len(ac)-1
for a in j['animations']:
    for s in a['samplers']:s['input']=mp[s['input']];s['output']=mp[s['output']]
prims=[];mats=[];imgs=[];tex=[]
for k,nm in enumerate(('head','body')):
    v=AT[nm+'_v'];prims.append({'attributes':{'POSITION':add(P[v].astype('f4'),5126,'VEC3',min=P[v].min(0).tolist(),max=P[v].max(0).tolist()),'NORMAL':add(N[v].astype('f4'),5126,'VEC3'),'TEXCOORD_0':add(AT[nm+'_uv'].astype('f4'),5126,'VEC2'),
        'JOINTS_0':add(D['J'][w[v]].astype('u1'),5121,'VEC4'),'WEIGHTS_0':add(D['W'][w[v]].astype('f4'),5126,'VEC4')},'indices':add(AT[nm+'_i'].astype('u4').ravel(),5125,'SCALAR'),'material':k})
    imgs.append({'mimeType':'image/png','bufferView':raw(open(f'tex-e-{nm}.png','rb').read())});tex.append({'source':k,'sampler':0});mats.append({'name':'elena-'+nm,'doubleSided':True,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':1,'baseColorTexture':{'index':k}}})
j['skins'][0]['inverseBindMatrices']=add(np.array([np.linalg.inv(b).T for b in D['B']]).astype('f4'),5126,'MAT4')
for i in r.joints:
    if np.abs(D['loc'][i][0]-r.loc[i][0]).max()>1e-7:j['nodes'][i]['translation']=[float(a) for a in D['loc'][i][0]]
j['meshes']=[{'name':'elena','primitives':prims}];j['materials']=mats;j['images']=imgs;j['textures']=tex;j['samplers']=[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}];j['accessors']=ac;j['bufferViews']=bv
while len(bin)%4:bin.append(0)
j['buffers']=[{'byteLength':len(bin)}];j.pop('extensionsUsed',None);j.pop('extensionsRequired',None);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
open(out,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(bin))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(bin))+b'BIN\0'+bytes(bin));print(out,len(bin))
