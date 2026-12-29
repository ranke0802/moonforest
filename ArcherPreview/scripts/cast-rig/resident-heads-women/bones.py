import sys;sys.path.insert(0,'/home/claude/heads3')
from shoot import *
import json
up();r=new('n','herbalist','/m/nb4.glb');print(r.get('v'));O={}
for c in r['v']:
    v=q({'js':"studio.bones(%s)"%json.dumps(dict(who='n',clip=c,every=.125))})
    if v.get('err'):print(c,v['err'][:200]);continue
    O[c]=v['v'];print(c,len(O[c]['times']),O[c]['times'][-1])
json.dump(O,open('/home/claude/heads3/w/herbalist-played.json','w'))
