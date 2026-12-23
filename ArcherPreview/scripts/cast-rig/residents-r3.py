# residents-r3.py : the sheet villagers' third rig revision (2026-12-24, both approved by the user).
#  legs   (merchant, youth, farmer, herbalist, elder-woman, vigilante): the auto-rig had given the shins to the thigh and hip bones; bone heat on the
#         model's own skeleton (legs/relegs.py) gives them back: whole legs for the men, only what is under the hem for the women (farmer: under .46 .60 .155 .19; herbalist: under .36 .46 .08 .10 hem;
#         elder-woman: under .20 .30 .085 .11 hem). Only corners below the hips change; the r2 heads stay as they are.
#  faces  (merchant, farmer, the blacksmith of resident2, the foster father): drawn anew on a sheet of their own (faces/people.py).
# Reads what those tools left (WEIGHTS/w-ROLE.npz, FACES/NAME-new.pkl, MODELS/NAME.glb for the KTX2 pictures); writes content files, the r3 manifests,
# src/v03/resident-face-models.js and src/v03/seated-instructor-asset.js. Clips, bones, triangles and the other pictures are the files that were there.
import json,struct,hashlib,pickle,copy,sys
from pathlib import Path
import numpy as np
WEIGHTS,FACES,MODELS=(Path(a) for a in(sys.argv[1:4] or('/home/claude/faces/legs','/home/claude/faces','/home/claude/wt/out-faces/models')))
ROOT=Path(__file__).resolve().parents[2];A=ROOT/'public/assets';C=A/'content'
K={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16};T={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
def put(b,ext):n=hashlib.sha256(b).hexdigest()+ext;(C/n).write_bytes(b);return n
def raw(g,v,o,n,k,t):
    v=g['bufferViews'][v];d=(C/g['buffers'][v['buffer']]['uri']).read_bytes();o+=v.get('byteOffset',0);t=np.dtype(t);w=k*t.itemsize;s=v.get('byteStride') or w
    return np.frombuffer(d,'u1')[o+np.arange(n)[:,None]*s+np.arange(w)].copy().view(t).reshape(n,k)
def acc(g,i):
    a=g['accessors'][i];k,t=K[a['type']],T[a['componentType']];x=raw(g,a['bufferView'],a.get('byteOffset',0),a['count'],k,t);s=a.get('sparse')
    if s:x[raw(g,s['indices']['bufferView'],s['indices'].get('byteOffset',0),s['count'],1,T[s['indices']['componentType']])[:,0]]=raw(g,s['values']['bufferView'],s['values'].get('byteOffset',0),s['count'],k,t)
    return x
def legs(role,J,W):
    # corners the legs' heat does not reach keep their very bytes
    z=np.load(WEIGHTS/f'w-{role}.npz');m=z['k']>0;J,W=J.copy(),W.copy();assert len(z['k'])==len(J);J[m]=z['J'][m];W[m]=z['W'][m];return J,W,m
def tidy(g):
    # only what is still named stays, in its old order
    use=set()
    for m in g['meshes']:
        for p in m['primitives']:use|={p['indices'],*p['attributes'].values()}
    for a in g['animations']:
        for s in a['samplers']:use|={s['input'],s['output']}
    use|={s['inverseBindMatrices'] for s in g['skins']};acs=sorted(use);am={o:n for n,o in enumerate(acs)};g['accessors']=[g['accessors'][i] for i in acs]
    for m in g['meshes']:
        for p in m['primitives']:p['indices']=am[p['indices']];p['attributes']={k:am[v] for k,v in p['attributes'].items()}
    for a in g['animations']:
        for s in a['samplers']:s['input'],s['output']=am[s['input']],am[s['output']]
    for s in g['skins']:s['inverseBindMatrices']=am[s['inverseBindMatrices']]
    def views(f):
        for a in g['accessors']:
            f(a)
            if 'sparse' in a:f(a['sparse']['indices']);f(a['sparse']['values'])
        for i in g['images']:
            if 'bufferView' in i:f(i)
    vs=set();views(lambda o:vs.add(o['bufferView']));vs=sorted(vs);vm={o:n for n,o in enumerate(vs)};views(lambda o:o.__setitem__('bufferView',vm[o['bufferView']]));g['bufferViews']=[g['bufferViews'][i] for i in vs]
    bs=sorted({v['buffer'] for v in g['bufferViews']});bm={o:n for n,o in enumerate(bs)}
    for v in g['bufferViews']:v['buffer']=bm[v['buffer']]
    g['buffers']=[g['buffers'][i] for i in bs];return g
class Bin:
    def __init__(s,g):s.g,s.b,s.i=g,bytearray(),len(g['buffers']);g['buffers'].append({})
    def view(s,x,target=None):
        while len(s.b)%4:s.b.append(0)
        s.g['bufferViews'].append({'buffer':s.i,'byteOffset':len(s.b),'byteLength':x.nbytes,**({'target':target} if target else {})});s.b+=x.tobytes();return len(s.g['bufferViews'])-1
    def add(s,x,like,target=34962,box=False):
        a={'bufferView':s.view(np.ascontiguousarray(x),target),'componentType':like['componentType'],'count':len(x),'type':like['type']}
        if like.get('normalized'):a['normalized']=True
        if box:a['min'],a['max']=x.min(0).tolist(),x.max(0).tolist()
        s.g['accessors'].append(a);return len(s.g['accessors'])-1
    def done(s):s.g['buffers'][s.i]={'uri':put(bytes(s.b),'.bin'),'byteLength':len(s.b)}
def picture(name,i):
    # the pictures of the approved model file, as they are
    b=(MODELS/f'{name}.glb').read_bytes();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);b=b[28+n:];prims=j['meshes'][0]['primitives'];t=j['materials'][prims[i]['material']]['pbrMetallicRoughness']['baseColorTexture']['index'];t=j['textures'][t];im=j['images'][t['extensions']['KHR_texture_basisu']['source'] if 'extensions' in t else t['source']];v=j['bufferViews'][im['bufferView']];o=v.get('byteOffset',0);assert im['mimeType']=='image/ktx2';return b[o:o+v['byteLength']]
def face(g,name,J=None,W=None,body=False):
    # the first mesh in two parts: the body as it was, and the face's triangles on their own sheet
    d=pickle.loads((FACES/f'{name}-new.pkl').read_bytes());p=g['meshes'][0]['primitives'][0];at=p['attributes'];like={k:g['accessors'][i] for k,i in at.items()};V={k:acc(g,i) for k,i in at.items()};F=acc(g,p['indices'])[:,0].reshape(-1,3).astype(int);on=d['on'];assert len(on)==len(F) and len(d['P'])==len(V['POSITION'])
    V['POSITION']=d['P'].astype('<f4');V['NORMAL']=d['N'].astype('<f4')
    if J is not None:V['JOINTS_0'],V['WEIGHTS_0']=J,W
    used=np.unique(F[~on]);to=np.full(len(d['P']),-1);to[used]=np.arange(len(used));c=F[on].ravel();u=d['cuv'][on].reshape(-1,2).astype('<f4');_,first,inv=np.unique(np.concatenate([c[:,None],np.round(u*1e6)],1),axis=0,return_index=True,return_inverse=True)
    B=Bin(g);il=g['accessors'][p['indices']];it=T[il['componentType']]
    def part(ix,vs,uv=None):return {'attributes':{k:B.add(np.ascontiguousarray((uv if k=='TEXCOORD_0' and uv is not None else V[k][vs])),like[k],box=k=='POSITION') for k in at},'indices':B.add(ix.reshape(-1,1).astype(it),il,34963),'mode':p.get('mode',4)}
    b=part(to[F[~on]],used);f=part(inv.ravel(),c[first],u[first]);B.done();b['material']=p['material'];m=copy.deepcopy(g['materials'][p['material']]);m['name']=m.get('name','body')+'-face'
    g['images'].append({'uri':put(picture(name,1),'.ktx2'),'mimeType':'image/ktx2'});t={k:v for k,v in g['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']].items() if k=='sampler'};t['extensions']={'KHR_texture_basisu':{'source':len(g['images'])-1}};g['textures'].append(t);m['pbrMetallicRoughness']['baseColorTexture']={'index':len(g['textures'])-1};g['materials'].append(m);f['material']=len(g['materials'])-1
    for k in('extensionsUsed','extensionsRequired'):
        if 'KHR_texture_basisu' not in g.setdefault(k,[]):g[k].append('KHR_texture_basisu')
    if body:
        x=g['textures'][g['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']];g['images'][x['extensions']['KHR_texture_basisu']['source']]={'uri':put(picture(name,0),'.ktx2'),'mimeType':'image/ktx2'}
    g['meshes'][0]['primitives']=[b,f];return g
def sparse(g,J,W,J0,W0):
    # the rows that differ from the first weights, laid over them; r2's own rows are among them
    at=g['meshes'][0]['primitives'][0]['attributes'];rows=np.flatnonzero((J!=J0).any(1)|(W!=W0).any(1));B=Bin(g);i=B.view(rows.astype('<u2'))
    for k,x in(('JOINTS_0',J),('WEIGHTS_0',W)):
        a=g['accessors'][at[k]];a.pop('min',None);a.pop('max',None);a['sparse']={'count':len(rows),'indices':{'bufferView':i,'componentType':5123},'values':{'bufferView':B.view(np.ascontiguousarray(x[rows]))}}
    B.done();return len(rows)
def write(g):return put(json.dumps(g,separators=(',',':'),ensure_ascii=False).encode(),'.gltf')
names=lambda g:['./content/'+x for x in dict.fromkeys([i['uri'] for i in g['images']]+[b['uri'] for b in g['buffers']])]
if __name__=='__main__':
    r2=json.loads((A/'npc-v03-resident-face-rig-r2.json').read_text());out={'version':3,'complete':True,'assets':{}};models,tags={},{}
    FACE={'merchant':'chief','farmer':'innkeeper'}
    for id,row in r2['assets'].items():
        role=id.replace('moonforest-tripo-','');row=dict(row)
        if role!='blacksmith':
            g=json.loads((A/row['model']).read_text());at=g['meshes'][0]['primitives'][0]['attributes'];J,W=acc(g,at['JOINTS_0']),acc(g,at['WEIGHTS_0']);N,X,m=legs(role,J,W);print(role,'leg corners',int(m.sum()),'of',len(m),end=' ')
            if role in FACE:face(g,FACE[role],N,X,body=role=='farmer')
            else:
                b=copy.deepcopy(g)
                for k in('JOINTS_0','WEIGHTS_0'):b['accessors'][at[k]].pop('sparse',None)
                print('rows',sparse(g,N,X,acc(b,at['JOINTS_0']),acc(b,at['WEIGHTS_0'])),end=' ')
            tidy(g);f=write(g);row.update(model='./content/'+f,resources=names(g));print(f[:12],round(sum((C/x.split('/')[-1]).stat().st_size for x in row['resources'])/1e6,2),'MB')
        out['assets'][id]=row;models[id]=row['model'].split('/')[-1][:-5];tags[id]='-face-r3' if role!='blacksmith' else '-face-r1'
    id='moonforest-resident2-blacksmith';row=dict(json.loads((A/f'npc-{id}.json').read_text())['assets'][id]);g=json.loads((A/row['model']).read_text());tidy(face(g,'smith'));f=write(g);row.update(model='./content/'+f,resources=names(g));out['assets'][id]=row;models[id]=f[:-5];tags[id]='-face-r3';print('smith',f[:12])
    (A/'npc-v03-resident-face-rig-r3.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
    p=ROOT/'src/v03/resident-face-models.js';s=p.read_text();tail=s[s.index('export function'):].replace('-r2.json','-r3.json')
    p.write_text('// Generated by cast-rig/residents-r3.py. Clips, bones and body pictures are the files that were there.\nconst models = '+json.dumps(models,indent=2)+';\n// r1: cheeks freed from the shoulders. r3 (over r2, the whole heads of the three women): legs on their own bones; the chief\'s, the innkeeper\'s and the\n// smith\'s faces on a sheet of their own.\nconst tags = '+json.dumps(tags,indent=2)+';\n'+tail)
    # the foster father, seated: five bones, the chief's old body picture, a face of his own
    old=json.loads((A/'v03-seated-instructor-r2.json').read_text());row=old['assets']['sword-instructor'];g=json.loads((A/row['model']).read_text());tidy(face(g,'foster'));f=write(g);old['assets']['sword-instructor']={'model':'./content/'+f,'resources':names(g)};(A/'v03-seated-instructor-r3.json').write_text(json.dumps(old,indent=2)+'\n')
    (ROOT/'src/v03/seated-instructor-asset.js').write_text("// Generated by pack-v03-instructor.py, then cast-rig/residents-r3.py (his own face). The body shares the village chief's picture.\nexport const INSTRUCTOR_MODEL = 'assets/content/"+f+"';\n");print('foster',f[:12])
