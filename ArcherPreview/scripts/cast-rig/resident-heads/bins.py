# bins.py NAME head-stage body-stage dir : what pack.mjs reads
from base import *
import pickle
who,hs,bs,D=sys.argv[1:5];os.makedirs(D,exist_ok=True);ty=dict(P='f4',N='f4',U='f4',W='f4',J='u2',F='u4')
for k,s in(('body',bs),('head',hs)):
    p=pickle.load(open(HERE+'/w/%s-%s.pkl'%(who,s),'rb'))['parts'][k]
    for q,t in ty.items():np.ascontiguousarray(p[q],t).tofile(D+'/'+k+'.'+q)
# the body's picture, plain where nothing of the body lies any more
p=pickle.load(open(HERE+'/w/%s-full.pkl'%who,'rb'));C=p['C'];t=cv2.imread(DUMP+C['dump']+'/tex0.png');T=t.shape[0];b=p['parts']['body'];Q=ras(np.c_[b['U']*T,np.zeros(len(b['U']))],b['F'],T,T)[1]>=0;u=cv2.dilate(Q.astype('u1'),np.ones((25,25)))>0;t[~u]=np.median(t[Q],0);cv2.imwrite(D+'/body.png',t)
