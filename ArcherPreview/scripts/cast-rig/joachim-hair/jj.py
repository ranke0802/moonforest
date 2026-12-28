import sys;sys.path.insert(0,'/home/claude/joa')
from base import *
import json
def load(n,d='w/j/',tex=None):
    m=M_();r=lambda e,k,t='f4':np.fromfile(d+n+'.'+e,t).reshape(-1,k);m.P=r('P',3).astype(float);m.N=r('N',3).astype(float);m.N/=np.linalg.norm(m.N,axis=1,keepdims=True)+1e-9;m.U=r('U',2).astype(float);m.J=r('J',4).astype(int);m.W=r('W',4);m.F=r('F',3,'u4').astype(int);m.tex=cv2.imread(tex or d+n+'.png',1);m.names=json.load(open(d+'joints.json'))
    if np.ptp(m.P)<.1:m.P*=100
    return m
