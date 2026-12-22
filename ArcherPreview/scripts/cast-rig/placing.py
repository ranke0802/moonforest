import numpy as np
BANDS={'e':[(0,.26),(.38,.92),(1.02,1.32),(1.41,1.66)],'j':[(0,.30),(.40,.78),(.85,1.36),(1.46,1.72)]}
ANG={w:{b:range(26,58,4) for b in BANDS[w]} for w in BANDS};ANG['e'][(1.02,1.32)]=(34,37,40)
def place(v,p):
    k=lambda j:np.interp(p[:,1],v['kn'],v['kv'][:,j]);a=np.radians(k(0));c,s=np.cos(a),np.sin(a);return v['cx']+(p[:,0]*c-p[:,2]*s)*v['s']+k(1),v['cy']-p[:,1]*v['s']+k(2),p[:,0]*s+p[:,2]*c,np.c_[s,np.zeros(len(p)),c]
