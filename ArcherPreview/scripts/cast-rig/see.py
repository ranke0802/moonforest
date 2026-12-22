import sys;sys.path.insert(0,'/home/claude/work/rig')
import numpy as np
from bakelib import *
def seen(P,F,n=40,R=900):
    s=np.zeros(len(F),bool);g=(1+5**.5)/2;c=P.mean(0);e=np.abs(P-c).max()*1.8
    for k in range(n):
        yv=1-2*(k+.5)/n;yv=yv*.8;rr=(1-yv*yv)**.5;a=2*np.pi*k/g;d=np.array([rr*np.sin(a),yv,rr*np.cos(a)]);r_=np.cross([0,1,0],d);r_/=np.linalg.norm(r_);u=np.cross(d,r_);q=P-c
        i,_,_=ras(np.c_[(q@r_/e*.5+.5)*R,(q@u/e*.5+.5)*R,q@d],F,R,R,0);s[np.unique(i[i>=0])]=True
    return s
