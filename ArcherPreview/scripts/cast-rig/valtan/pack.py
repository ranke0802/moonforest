# textures to KTX2, everything into the store under its own hash; the model that names them; list file
import json,subprocess,hashlib,shutil,os
V='/home/claude/face14/v/';R='/home/claude/ranke0802/moonforest/ArcherPreview/';C=R+'public/assets/content/'
j=json.load(open(V+'model.json'));put=lambda d,e:(lambda h:(open(C+h+e,'wb').write(d),h+e)[1])(hashlib.sha256(d).hexdigest())
old=[l.strip() for l in open(V+'made.txt')] if os.path.exists(V+'made.txt') else []
names=[]
for i,n in enumerate(('body','face')):
    subprocess.run(['node','/home/claude/face14/swaptex.mjs','--sheet',V+n+'.png',V+n+'.ktx2'],check=True);u=put(open(V+n+'.ktx2','rb').read(),'.ktx2');j['images'][i]['uri']=u;names.append(u)
for i,b in enumerate(j['buffers']):
    d=open(V+f'b{i}.bin','rb').read();u=put(d,'.bin');b['uri']=u;names.append(u)
m=put(json.dumps(j,separators=(',',':')).encode(),'.gltf')
keep={'186fdc4345cb62a180194284f9c2e10427c1cf81f332f2b026ca6160f3d1b352.bin','8f2a847a89757544e0d157713e5d853180926fa2894adb12039ee0f4a9d8ecc6.bin'}
for o in old:
    if o not in names+[m] and o not in keep and os.path.exists(C+o):os.remove(C+o)
open(V+'made.txt','w').write('\n'.join(n for n in names+[m] if n not in keep))
json.dump(dict(version=1,complete=True,assets={'sword-instructor':dict(model='./content/'+m,resources=['./content/'+n for n in names])}),open(R+'public/assets/v03-seated-instructor-r4.json','w'),indent=2);open(R+'public/assets/v03-seated-instructor-r4.json','a').write('\n');print(m,names,[os.path.getsize(C+n) for n in names])
