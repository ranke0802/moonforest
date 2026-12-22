import pickle,sys,numpy as np
from warp import warp
who=sys.argv[1];D=pickle.load(open(who+'-rig0.pkl','rb'));r=D['rest'];n=warp(who,r,D['part'],D.get('sat'),braid=D.get('braid'));d=n-r;print(who,'moved mm median',np.median(np.linalg.norm(d,axis=1)).round(4)*1000,'max',np.linalg.norm(d,axis=1).max().round(4)*1000)
D['rest']=n;D['Q']=D['Q']+d;pickle.dump(D,open(who+'-rigw.pkl','wb'))
