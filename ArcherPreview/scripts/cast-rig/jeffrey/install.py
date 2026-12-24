# install.py PARTS.json HEAD.ktx2 : puts the new head into the r3 cast files: a new model file for the youth (his own body picture stays), its line in the
# r3 manifest and in resident-face-models.js, the list of sizes. The files of his that nothing names any more go. To take it back: revert the commit.
import base64,importlib.util,json,sys
from pathlib import Path
import numpy as np
here=Path(__file__).resolve();spec=importlib.util.spec_from_file_location('r3',here.parents[1]/'residents-r3.py');a=sys.argv[1:];sys.argv=['x'];R=importlib.util.module_from_spec(spec);spec.loader.exec_module(R);A,C=R.A,R.C;ID='moonforest-tripo-youth'
f=A/'npc-v03-resident-face-rig-r3.json';M=json.loads(f.read_text());row=M['assets'][ID];before=set(row['resources']+[row['model']]);g=json.loads((A/row['model']).read_text());old=g['meshes'][0]['primitives'][0];like={k:dict(g['accessors'][i]) for k,i in old['attributes'].items()};il=dict(g['accessors'][old['indices']],componentType=5123)
parts=json.loads(Path(a[0]).read_text())[:2];B=R.Bin(g);get=lambda s,t,k:np.frombuffer(base64.b64decode(s),t).reshape(-1,k);T={'P':('POSITION','<f4',3),'N':('NORMAL','<f4',3),'U':('TEXCOORD_0','<f4',2),'J':('JOINTS_0','<u2',4),'W':('WEIGHTS_0','<f4',4)}
prims=[]
for p in parts:prims.append({'attributes':{n:B.add(get(p[k],t,w),dict(like[n],componentType={'<f4':5126,'<u2':5123}[t],normalized=None),box=k=='P') for k,(n,t,w) in T.items()},'indices':B.add(get(p['F'],'<u2',1),il,34963),'mode':4})
B.done();prims[0]['material']=old['material'];m=json.loads(json.dumps(g['materials'][old['material']]));m['name']='youth-head';g['images'].append({'uri':R.put(Path(a[1]).read_bytes(),'.ktx2'),'mimeType':'image/ktx2'});t={k:v for k,v in g['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']].items() if k=='sampler'};t['extensions']={'KHR_texture_basisu':{'source':len(g['images'])-1}};g['textures'].append(t);m['pbrMetallicRoughness']['baseColorTexture']={'index':len(g['textures'])-1};g['materials'].append(m);prims[1]['material']=len(g['materials'])-1;g['meshes'][0]['primitives']=prims
R.tidy(g);n=R.write(g);row.update(model='./content/'+n,resources=R.names(g));f.write_text(json.dumps(M,indent=2,ensure_ascii=False)+'\n')
p=R.ROOT/'src/v03/resident-face-models.js';s=p.read_text();import re
s=re.sub(r'("moonforest-tripo-youth": )"[0-9a-f]{64}"',r'\1"'+n[:-5]+'"',s);s=re.sub(r'("moonforest-tripo-youth": )"-[^"]*"',r'\1"-head-face-r3"',s);p.write_text(s)
every=''.join(x.read_text() for x in A.glob('*.json') if x.name not in('resource-sizes.json','resource-index.json'));q=A/'resource-sizes.json';d=json.loads(q.read_text())
for x in before-set(row['resources']+[row['model']]):
    k=x.split('/')[-1]
    if k not in every:(C/k).unlink();d['files'].pop(k,None);print('gone',k[:12])
for x in row['resources']+[row['model']]:k=x.split('/')[-1];d['files'][k]=(C/k).stat().st_size
d['files']=dict(sorted(d['files'].items()));q.write_text(json.dumps(d,separators=(',',':'))+'\n');print(n[:12],[len(get(p['F'],'<u2',1))//3 for p in parts],round(sum((C/x.split('/')[-1]).stat().st_size for x in row['resources'])/1e6,2),'MB')
