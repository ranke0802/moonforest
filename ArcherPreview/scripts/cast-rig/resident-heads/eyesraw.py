# eyesraw.py : the lids, the iris and the lashes of the men (face.py) in the units of the generated heads -> w/NAME-eyes.json (build.py draws them darker)
import json,re
from cast import CAST
src=open('/home/claude/heads2/face.py').read();i=src.index("MEN=dict(");j=src.index("\nWIDE" if "\nWIDE" in src[i:] else "# her lashes stand",i);env={}
def man(who,eyes,iris,r,brow,mouth,wide,skin,browink,browmm,lip,eye,lash,box,**o):
    e=CAST[who]['new']['eye']-.02;c=lambda p:[((x-500)/2000,e+(500-y)/2000) for x,y in p];json.dump(dict(eyes=[dict(up=c(u),low=c(l)) for u,l in eyes],iris=c(iris),r=r),open('/home/claude/heads2/w/%s-eyes.json'%who,'w'))
env['man']=man;exec(src[i:j],env);[f() for f in env['MEN'].values()];print(list(env['MEN']))
