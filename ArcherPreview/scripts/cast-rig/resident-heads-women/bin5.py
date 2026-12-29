# bin5.py head-stage body-stage : the two nets as pack4.sh reads them -> w/bin-b5
from base import *
import pickle
hs,bs=sys.argv[1:3];h=pickle.load(open('w/herbalist-%s.pkl'%hs,'rb'))['parts']['head'];B=pickle.load(open('w/herbalist-%s.pkl'%bs,'rb'))['parts']['body'];os.makedirs('w/bin-b5',exist_ok=True)
for kk,p in(('body',B),('head',h)):
    for k_,ty in dict(P='f4',N='f4',U='f4',W='f4',J='u2',F='u4').items():
        v=np.asarray(p[k_]);R_=16384 if kk=='head' else 8192;v=np.round(v.astype(float)*R_)/R_ if k_=='P' else v;np.ascontiguousarray(v,ty).tofile('w/bin-b5/%s.%s'%(kk,k_))
print('body',len(B['F']),'head',len(h['F']),'all',len(B['F'])+len(h['F']))
