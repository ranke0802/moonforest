# where things are on his body picture: each texel's place on the body as he sits, and its colour class
import json,numpy as np,cv2,sys
sys.path.insert(0,'/home/claude/npcfaces');D='/home/claude/npcfaces/d/sword-instructor/'
r=lambda e,n,t='f4':np.fromfile(D+e,t).reshape(-1,n)
def part(p):return dict(P=r(p+'.pos',3),U=r(p+'.uv',2),F=r(p+'.idx',3,'u4').astype(int),N=r(p+'.nrm',3),J=r(p+'.jnt',4),W=r(p+'.wgt',4))
def bake(d,S):
    pos=np.full((S,S,3),np.nan,'f4');hw=np.zeros((S,S),'f4');h=(d['W']*(d['J']==2)).sum(1);A=d['U']*S
    for t in d['F']:
        a=A[t];x0,y0=np.maximum(np.floor(a.min(0)-1).astype(int),0);x1,y1=np.minimum(np.ceil(a.max(0)+1).astype(int),S)
        gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);den=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(den)<1e-9:continue
        u=((a[1,1]-a[2,1])*(gx-a[2,0])+(a[2,0]-a[1,0])*(gy-a[2,1]))/den;v=((a[2,1]-a[0,1])*(gx-a[2,0])+(a[0,0]-a[2,0])*(gy-a[2,1]))/den;w=1-u-v;m=(u>=-.03)&(v>=-.03)&(w>=-.03)
        q=u[...,None]*d['P'][t[0]]+v[...,None]*d['P'][t[1]]+w[...,None]*d['P'][t[2]];s=pos[y0:y1,x0:x1];s[m]=q[m];k=hw[y0:y1,x0:x1];k[m]=(u*h[t[0]]+v*h[t[1]]+w*h[t[2]])[m]
    return pos,hw
if __name__=='__main__':
    a=part('p0');b=part('p1');pa,ha=bake(a,2048);pb,hb=bake(b,1024);np.savez_compressed('/home/claude/face14/v/bake.npz',pa=pa,ha=ha,pb=pb,hb=hb)
    print('body',a['P'].min(0),a['P'].max(0),'used',np.isfinite(pa[...,0]).mean())
    m=np.isfinite(pb[...,0]);yy,xx=np.where(m);A=np.c_[xx+.5,yy+.5,np.ones(len(xx))]
    for k in(0,1):c,res,_,_=np.linalg.lstsq(A,pb[...,k][m]*1000,rcond=None);print('mm',k,c.round(4),'worst',abs(A@c-pb[...,k][m]*1000).max().round(2))
