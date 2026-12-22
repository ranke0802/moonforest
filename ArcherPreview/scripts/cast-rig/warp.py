# the model's shape drawn to the painting's: marks read off the two views (model px -> sheet px)
import numpy as np
from scipy.interpolate import RBFInterpolator as RBF
import importlib
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def yawed(who,Q,part,m):
    if not m.YAW:return Q
    k=np.isin(part,m.HEADP);w=ss(*m.YB,Q[:,1])*k;a=np.radians(m.YAW)*w;c,s=np.cos(a),np.sin(a);x,z=Q[:,0]-m.YC[0],Q[:,2]-m.YC[1];R=Q.copy();R[:,0]=x*c+z*s+m.YC[0];R[:,2]=-x*s+z*c+m.YC[1];return R
def field(P,F,m,view,sm):
    s,cx,cy=m.CAM[view];F=np.array(F,float).reshape(-1,4);a=np.c_[(F[:,0]-cx)/s,(cy-F[:,1])/s];d=np.c_[(F[:,2]-F[:,0])/s,-(F[:,3]-F[:,1])/s];f=RBF(a,d,kernel='thin_plate_spline',smoothing=sm,degree=1);return np.clip(f(P),-.045,.045)
def warp(who,Q,part,sat,only_yaw=False,braid=None):
    m=importlib.import_module('marks_'+who);Q=yawed(who,Q.astype(float),part,m)
    if only_yaw:return Q
    sm=1e-6;out=Q.copy()
    def app(k,fr,sd):
        xy=Q[k][:,:2];d=field(xy,fr,m,0,sm);e=np.zeros(k.sum())
        if sd is not None:e=-field(np.c_[-Q[k][:,2],Q[k][:,1]],sd,m,90,sm)[:,0]
        return np.c_[d,e]
    al=np.ones(len(Q),bool);D=app(al,m.FRONT,m.SIDE)
    if braid is not None:
        k=braid;w=(1-ss(1.36,1.42,Q[k][:,1]))[:,None];D[k]=D[k]*(1-w)+app(k,m.FRONT,m.BRAID)*w
    for pt,sg,fr,sd in m.LIMBS:
        k=(part==pt)&(Q[:,0]*sg>0);w=(1-ss(*m.LB,Q[k][:,1]))[:,None];D[k]=D[k]*(1-w)+app(k,fr,sd)*w
    if sat is not None and sat.any():D[sat]=np.array(m.SAT)/m.CAM[0][0]
    Q=Q+D
    for fr,sd in getattr(m,'MORE',[]):                # second reading, on the moved shape
        D=np.zeros_like(Q)
        if fr:D[:,:2]=field(Q[:,:2],fr,m,0,1e-5)
        if sd:D[:,2]=-field(np.c_[-Q[:,2],Q[:,1]],sd,m,90,1e-5)[:,0]
        Q=Q+D
    return Q
