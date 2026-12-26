# dump.py : parts.pkl in the shape the face tools read (npcfaces/d/NAME)
import pickle,json,shutil,os,numpy as np
O='/home/claude/gunta/g/';p=pickle.load(open(O+'parts.pkl','rb'));S='/home/claude/npcfaces/d/driver/';D='/home/claude/gunta/d/driver/';shutil.rmtree('/home/claude/gunta/d',ignore_errors=True);os.makedirs(D);j=json.load(open(S+'info.json'))
for i,k in enumerate(('body','head')):
    q=p[k]
    for e,a,t in(('pos','P','f4'),('nrm','N','f4'),('uv','U','f4'),('jnt','J','f4'),('wgt','W','f4'),('idx','F','u4')):np.asarray(q[a],t).tofile(D+f'p{i}.{e}')
    j['parts'][i].update(count=len(q['P']),tris=len(q['F']));shutil.copy(O+k+'.png',D+f'tex{i}.png')
j['parts'][1]['material']='driver-head'
json.dump(j,open(D+'info.json','w'))
