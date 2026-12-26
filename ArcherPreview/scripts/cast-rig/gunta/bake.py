# bake.py : where each texel of the coachman's two pictures lies on him, which way it faces, how much of the sky it sees (far) and how much of what is near it (cavity).
import numpy as np,sys
from numba import njit,prange
D='/home/claude/npcfaces/d/driver/';r=lambda e,n,t='f4':np.fromfile(D+e,t).reshape(-1,n)
def part(p):return dict(P=r(p+'.pos',3),U=r(p+'.uv',2),F=r(p+'.idx',3,'u4').astype(np.int64),N=r(p+'.nrm',3),J=r(p+'.jnt',4),W=r(p+'.wgt',4))
@njit
def bake(P,N,H,U,F,S):
    pos=np.full((S,S,3),np.nan,np.float32);nor=np.zeros((S,S,3),np.float32);hw=np.zeros((S,S),np.float32)
    for f in range(len(F)):
        a,b,c=F[f];ax,ay,bx,by,cx,cy=U[a,0]*S,U[a,1]*S,U[b,0]*S,U[b,1]*S,U[c,0]*S,U[c,1]*S;d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(d)<1e-9:continue
        for y in range(max(0,int(min(ay,by,cy))-1),min(S,int(max(ay,by,cy))+2)):
            for x in range(max(0,int(min(ax,bx,cx))-1),min(S,int(max(ax,bx,cx))+2)):
                u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/d;v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/d;w=1-u-v
                if u<-.02 or v<-.02 or w<-.02:continue
                for k in range(3):pos[y,x,k]=u*P[a,k]+v*P[b,k]+w*P[c,k];nor[y,x,k]=u*N[a,k]+v*N[b,k]+w*N[c,k]
                hw[y,x]=u*H[a]+v*H[b]+w*H[c]
    return pos,nor,hw
@njit
def fill(P,F,lo,q,dim):
    g=np.zeros((dim[0],dim[1],dim[2]),np.uint8)
    for f in range(len(F)):
        a,b,c=P[F[f,0]],P[F[f,1]],P[F[f,2]];l=max(np.sqrt(((a-b)**2).sum()),np.sqrt(((b-c)**2).sum()),np.sqrt(((c-a)**2).sum()));n=int(l/(q*.5))+1
        for i in range(n+1):
            for j in range(n+1-i):
                p=a+(b-a)*(i/n)+(c-a)*(j/n);k=((p-lo)/q).astype(np.int64);g[k[0],k[1],k[2]]=1
    return g
@njit(parallel=True)
def sky(p,n,g,lo,q,dirs,start,steps,step):
    out=np.zeros(len(p),np.float32)
    for i in prange(len(p)):
        s=0.;t=0.
        for d in range(len(dirs)):
            c=dirs[d,0]*n[i,0]+dirs[d,1]*n[i,1]+dirs[d,2]*n[i,2]
            if c<.12:continue
            t+=c;hit=False
            for k in range(steps):
                r=start+k*step;x=int((p[i,0]+n[i,0]*start*.6+dirs[d,0]*r-lo[0])/q);y=int((p[i,1]+n[i,1]*start*.6+dirs[d,1]*r-lo[1])/q);z=int((p[i,2]+n[i,2]*start*.6+dirs[d,2]*r-lo[2])/q)
                if x<0 or y<0 or z<0 or x>=g.shape[0] or y>=g.shape[1] or z>=g.shape[2]:break
                if g[x,y,z]:hit=True;break
            if not hit:s+=c
        out[i]=s/t if t>0 else 1.
    return out
if __name__=='__main__':
    a,b=part('p0'),part('p1');P=np.concatenate([a['P'],b['P']]).astype(np.float64);F=np.concatenate([a['F'],b['F']+len(a['P'])]);q=.004;lo=P.min(0)-.02;dim=((P.max(0)+.02-lo)/q).astype(int)+2;g=fill(P,F,lo,q,dim)
    k=np.arange(96)+.5;ph=np.arccos(1-2*k/96);th=np.pi*(1+5**.5)*k;dirs=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1)
    out={}
    for n,d,S in(('a',a,2048),('b',b,1024)):
        H=(d['W']*(d['J']==5)).sum(1);p,nn,hw=bake(d['P'].astype('f8'),d['N'].astype('f8'),H.astype('f8'),d['U'].astype('f8'),d['F'],S);m=np.isfinite(p[...,0]);st=2 if S==2048 else 1;m2=np.zeros_like(m);m2[::st,::st]=m[::st,::st];pt=p[m2].astype('f8');nt=nn[m2].astype('f8');nt/=np.linalg.norm(nt,axis=1)[:,None]+1e-9
        far=np.ones((S,S),'f4');cav=np.ones((S,S),'f4');far[m2]=sky(pt,nt,g,lo,q,dirs,.014,34,.0045);cav[m2]=sky(pt,nt,g,lo,q,dirs,.009,7,.0035)
        if st>1:
            import cv2
            w=m2[::2,::2].astype('f4')
            for z in(far,cav):s=z[::2,::2]*w;z[:]=cv2.resize(cv2.GaussianBlur(s,(0,0),1.2)/np.maximum(cv2.GaussianBlur(w,(0,0),1.2),1e-3),(S,S),interpolation=cv2.INTER_LINEAR)
        else:
            import cv2
            w=m.astype('f4')
            for z in(far,cav):z[:]=cv2.GaussianBlur(z*w,(0,0),5)/np.maximum(cv2.GaussianBlur(w,(0,0),5),1e-3)
        out.update({'p'+n:p,'n'+n:nn,'h'+n:hw,'f'+n:far,'c'+n:cav});print(n,m.sum(),np.percentile(far[m],[5,25,50,75,95]).round(2),np.percentile(cav[m],[5,25,50,75,95]).round(2),p[m].min(0),p[m].max(0))
    np.savez('bake.npz',**out)
    import cv2;cv2.imwrite('ao.jpg',np.hstack([cv2.resize(out['fa'],(1000,1000))*255,cv2.resize(out['ca'],(1000,1000))*255,cv2.resize(out['fb'],(1000,1000))*255]))
