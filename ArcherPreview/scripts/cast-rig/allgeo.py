import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
from bakelib import *
import pickle
W_=sys.argv[4] if len(sys.argv)>4 else 'e'
D=pickle.load(open(''+W_+'-rig.pkl','rb'));Q=D['Q'];AF=np.vstack([f for f in D['F'].values() if len(f)]);n=np.zeros_like(Q);fn=np.cross(Q[AF[:,1]]-Q[AF[:,0]],Q[AF[:,2]]-Q[AF[:,0]])
for k in range(3):np.add.at(n,AF[:,k],fn)
n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9);o=[];C=D['COL']
import sys
Cx,Cy,SC=(map(float,sys.argv[1:4]) if len(sys.argv)>3 else(-.06,1.2,2100))
for a in(0,45,90,-45,-90,180) if len(sys.argv)>3 else (0,-35,35):
    a=np.radians(a);r=np.array([np.cos(a),0,-np.sin(a)]);d=np.array([np.sin(a),0,np.cos(a)]);W,H=(620,640) if len(sys.argv)>3 else (620,900);s=SC;px=np.c_[W/2+(Q-[Cx,0,0])@r*s,H/2-(Q[:,1]-Cy)*s,Q@d];i,bc,z=ras(px,AF,W,H);nn=interp(n,AF,i,bc)@d;c=interp(C,AF,i,bc)*(.5+.5*np.abs(nn))[...,None];c[nn<0]=[90,90,220];c[i<0]=255;o.append(c[:,:,::-1])
cv2.imwrite('/tmp/c8.jpg',(np.vstack([np.hstack(o[:3]),np.hstack(o[3:])]) if len(o)>3 else np.hstack(o)).astype('u1'))
