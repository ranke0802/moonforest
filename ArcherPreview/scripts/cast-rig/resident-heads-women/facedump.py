# facedump.py NAME head-stage picture size : the packed person in the shape that castfaces/ reads (dump.mjs), under w/d/NAME-head
from base import *
from people import P as CAST
import pickle,shutil
who,st,pic,size=sys.argv[1:5];C=CAST[who];D=HERE+'/w/d/%s-head/'%who;os.makedirs(D,exist_ok=True);j=json.load(open(DUMP+C['dump']+'/info.json'));full=pickle.load(open(HERE+'/w/%s-full.pkl'%who,'rb'));head=pickle.load(open(HERE+'/w/%s-%s.pkl'%(who,st),'rb'))
for i,p in enumerate((full['parts']['body'],head['parts']['head'])):
    for e,a,t in(('pos','P','f4'),('nrm','N','f4'),('uv','U','f4'),('jnt','J','f4'),('wgt','W','f4'),('idx','F','u4')):np.asarray(p[a],t).tofile(D+'p%d.%s'%(i,e))
    j['parts']+=[dict(j['parts'][0])]*(len(j['parts'])<2);j['parts'][i]={**j['parts'][i],'count':len(p['P']),'tris':len(p['F']),'tex':'tex%d.png'%i,'id':'p%d'%i}
j['parts'][1]['material']=C['mat'];j['parts']=j['parts'][:2];shutil.copy(DUMP+C['dump']+'/tex0.png',D+'tex0.png');cv2.imwrite(D+'tex1.png',cv2.resize(cv2.imread(pic),(int(size),)*2,interpolation=cv2.INTER_AREA));json.dump(j,open(D+'info.json','w'))
