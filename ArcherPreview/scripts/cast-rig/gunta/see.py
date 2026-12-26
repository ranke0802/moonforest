from body import *
import pickle
O='/home/claude/gunta/g/';p=pickle.load(open(O+'parts.pkl','rb'))
def scene(yaw,pitch,span,cy,w=900,P=None,cx=0):
    im=None;zb=None
    for k in('body','head'):
        q=M_();q.P,q.N,q.U,q.F=(np.asarray(p[k][n],t) for n,t in(('P','f4'),('N','f4'),('U','f4'),('F','i4')));q.tex=cv2.imread(O+k+'.png')
        if P:q.P=P[k].astype('f4')
        col,z,Q,b=view(q,yaw,span,cy,w,cx=cx,pitch=pitch,raw=True,ss=1);h=Q>=0;R=turn(q.P,yaw,pitch);f=q.F[np.maximum(Q,0)];n=np.cross(R[f[...,1]]-R[f[...,0]],R[f[...,2]]-R[f[...,0]]);back=n[...,2]<0;col=col*np.where(back,.45,1)[...,None]
        if k=='body':im=np.full((w,w,3),190,'f4');zb=np.full((w,w),-1e9)
        t=h&(z>zb);im[t]=col[t];zb[t]=z[t]
    return im.clip(0,255).astype('u1')
if __name__=='__main__':
    r=[scene(*a) for a in((0,0,.5,1.55),(-45,0,.5,1.55),(-90,0,.5,1.55),(180,0,.5,1.55),(0,-20,.3,1.44),(-40,35,.34,1.44),(140,30,.34,1.46),(-140,30,.34,1.46))]
    cv2.imwrite(O+'see.jpg',np.concatenate([row(r[:4]),row(r[4:])]),[1,88])
