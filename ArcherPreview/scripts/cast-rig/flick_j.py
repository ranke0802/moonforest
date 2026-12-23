# flick_j.py : the two locks that stand up from Joachim's crown were broad ribbons in depth (a stump, seen from his right). Drawn in to their own middle. Once per mesh, after rehair_j.py
import pickle,numpy as np
from scipy.spatial import cKDTree
M=pickle.load(open('j-mesh.pkl','rb'));S=M['head'];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
if S.get('flick'):raise SystemExit('done before')
P=S['P'];pt=np.rint(S['part']).astype(int);T=cKDTree(P[(pt==0)][:,:]);top=1.6695
m=np.flatnonzero((pt==0)&(P[:,1]>1.652)&(P[:,0]>-.075)&(P[:,0]<.065));q=P[m];hi=np.flatnonzero(q[:,1]>top);t=cKDTree(q[hi][:,:2]);d,i=t.query(q[:,:2],k=min(24,len(hi)),distance_upper_bound=.012);z=np.r_[q[hi,2],np.nan][np.minimum(i,len(hi))];zm=np.nanmedian(z,1);w=ss(1.660,1.676,q[:,1]);ok=~np.isnan(zm);k=1-.62*w
for key in('P','rest'):v=S[key];v[m[ok],2]=zm[ok]+(v[m[ok],2]-zm[ok])*k[ok]
print('drawn in',(w[ok]>.5).sum(),'depth',np.ptp(q[hi,2]).round(3),'->',np.ptp(S['P'][m[hi],2]).round(3));S['flick']=1;pickle.dump(M,open('j-mesh.pkl','wb'))
