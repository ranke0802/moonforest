# close_e.py : the hair on her right hung three centimetres before the brow, a wall that hid the eye from her right side (2026-12-23).
# It lies nearer to the face now. From the front nothing moves: only the depth is worked, and what was a corner is a curve.
import pickle,numpy as np
from scipy.ndimage import gaussian_filter as gf
D=pickle.load(open('e-rig.pkl','rb'));R=D['rest'];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
sh=np.unique(D['F']['shell']);st=np.unique(D['F']['strand']);T=R[np.asarray(D['F']['shell']).reshape(-1,3)];rng=np.random.RandomState(1);a=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1)/2;n=np.maximum((a/(.0016**2)).astype(int),2);i=np.repeat(np.arange(len(T)),n);r=rng.rand(len(i),2);f=r.sum(1)>1;r[f]=1-r[f];q=(T[i]*np.c_[1-r.sum(1),r][...,None]).sum(1);ql=q[(q[:,0]>-.012)&(q[:,2]>.0)]*[-1,1,1];q=q[(q[:,0]<.012)&(q[:,2]>.0)]
from scipy.interpolate import RegularGridInterpolator as RG
xg,yg=np.arange(-.150,.013,.004),np.arange(1.30,1.70,.006)
def front(q):
    # the foremost depth of the hair at each place seen from the front, and how sure it is
    O=np.full((len(xg),len(yg)),-1.);ix=np.rint((q[:,0]-xg[0])/.004).astype(int);iy=np.rint((q[:,1]-yg[0])/.006).astype(int);k=(ix>=0)&(ix<len(xg))&(iy>=0)&(iy<len(yg));np.maximum.at(O,(ix[k],iy[k]),q[k,2]);m=O>0;w=gf(m.astype(float),1.6);return RG((xg,yg),np.where(w>.02,gf(np.where(m,O,0),1.6)/np.maximum(w,1e-6),0.),bounds_error=False,fill_value=0.),RG((xg,yg),np.clip(w*1.4-.2,0,1),bounds_error=False,fill_value=0.)
old,_=front(q);left,sure=front(ql)      # her left side lies as it should: towards the crown the right follows it
want=lambda x:np.interp(-x,[0,.02,.03,.045,.055,.065,.08,.10,.12,.135,.150],[.130,.122,.114,.103,.096,.089,.078,.062,.046,.034,.028])
for v in(sh,st):
    x,y,z=R[v].T;o=old(np.c_[np.clip(x,xg[0],0),np.clip(y,yg[0],yg[-1])]);pt=np.c_[np.clip(x,xg[0],0),np.clip(y,yg[0],yg[-1])];u=ss(1.515,1.565,y)*sure(pt);c=want(np.minimum(x,0))*(1-u)+(left(pt)+.002)*u;on=ss(1.30,1.36,y);c=np.where(o>c,o+(c-o)*on,o);z0=.020;f=np.where((o>z0+.004)&(z>z0),(np.maximum(c,z0+.004)-z0)/np.maximum(o-z0,1e-6),1.);side=ss(.010,-.012,x);z2=np.where(z>z0,z0+(z-z0)*(1+(f-1)*side),z)
    dz=z2-z;R[v,2]+=dz;D['Q'][v,2]+=dz;print('nearer',(dz<-.004).sum(),'most mm',(dz.min()*1000).round(1))
D['rest']=R;pickle.dump(D,open('e-rig.pkl','wb'))
