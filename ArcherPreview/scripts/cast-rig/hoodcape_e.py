# hoodcape_e.py IN.png OUT.png : Elena from behind (2026-12-23). Hood and cape had been told apart by a line drawn round her; where the cloth really folds in under the
# hood's roll the two colours lay in shreds. Now every texel goes by the fold itself (K: its height, measured in cuts through the mesh every 15 degrees):
# above it the hood, below it the cape. What has the wrong colour takes the colour of the nearest cloth of its own kind; the seam round the back, the hem and
# the scratches between two views are drawn again in one piece.
import sys,pickle,numpy as np,cv2
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator as Pch
from wrapmap import *
S=pickle.load(open('e-mesh.pkl','rb'))['body'];T=cv2.imread(sys.argv[1]);W=T.shape[0];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));LW=np.array([.114,.587,.299])
P,I=S['P'],S['i'];A=P[I];pt=np.rint(S['part'][I[:,0]]).astype(int);n=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;C=np.array([.003,0,-.005]);cc=A.mean(1)-C;far=np.hypot(cc[:,0],cc[:,2])+1e-9;no=(n[:,0]*cc[:,0]+n[:,2]*cc[:,2])/far
vis=seen(S,(2,8,10,22))>2e-6;fid,bar,inn,copy=texmap(S,W);pos=places(S,fid,bar)
Kp=np.array([(62,1.3165),(80,1.3155),(95,1.3125),(105,1.2975),(112,1.281),(120,1.2630),(135,1.2385),(150,1.2300),(165,1.2225),(180,1.2197),(195,1.2178),(210,1.2187),(225,1.2272),(240,1.2520),(255,1.2965),(265,1.3065),(280,1.3125),(298,1.3125)]);K=Pch(*Kp.T)
sel=(fid>=0)&np.isin(pt[np.maximum(fid,0)],(1,12))&(pos[...,1]>1.07)&(pos[...,1]<1.375);f=fid[sel];p=pos[sel].astype(float);c=T[sel].astype(float);q=p-C;a=np.degrees(np.arctan2(q[:,0],q[:,2]))%360;r=np.hypot(q[:,0],q[:,2]);y=p[:,1]
# the outermost cloth at every angle and height
B=720;H=int(.32/.002);R=np.zeros((H,B),'f4');np.maximum.at(R,(((1.38-y)/.002).astype(int).clip(0,H-1),(a*2).astype(int)%B),r);R=np.roll(cv2.dilate(np.hstack([R,R,R]),np.ones((3,7))),0,1)[:,B:2*B];rm=R[((1.38-y)/.002).astype(int).clip(0,H-1),(a*2).astype(int)%B]
rnd=(a>64)&(a<296);kh=K(np.clip(a,62,298));hood=rnd&(y>kh)&(r>.055)&(y<1.372);sa=np.abs(np.sin(np.radians(a)));cape=rnd&(y<=kh)&(r>.094-.022*ss(1.195,1.205,y)+.036*sa*ss(1.29,1.24,y))&(vis[f]&(no[f]>-.6)|(r>rm-.016)&(no[f]>-.25))&(y>1.088);L=c@LW;rb=c[:,2]-c[:,0]
cream=(L>172)&(rb>17);violet=(L>124)&(L<192)&(rb<27)&(rb>5)&(c[:,1]<c[:,0]+4)
def fill(ok,bad,k=40,s=.012):
    t=cKDTree(p[ok][::3]);d,i=t.query(p[bad],k=k);w=1/(d+.002)**2;return (c[ok][::3][i]*w[...,None]).sum(1)/w.sum(1)[:,None]
def soft(mask,px):
    # the edge of a mended place, soft in the sheet
    g=np.zeros((W,W),'f4');g[sel]=mask;g=cv2.GaussianBlur(cv2.dilate(g,np.ones((3,3))),(0,0),px);return g[sel]
out=c.copy()
# --- the hood
dk=(y-kh);bad=hood&~cream;bad|=hood&(dk<.004)&(L<182);print('hood',hood.sum(),'wrong',bad.sum());good=hood&cream&~(soft(bad,1.5)>.2);out[bad]=fill(good,bad)
w=soft(bad,1.2)*hood*~bad;fw=np.flatnonzero(w>.02);out[fw]=out[fw]*(1-w[fw,None])+fill(good,fw)*w[fw,None]
# the roll's crest had been scratched between two views: there it is smoothed the way it runs
lh=Layer(pos,sel,1.20,1.372,62,298,r=.14,mm=.8);im,N=lh.flat(out,hood&(n[f][:,1]>-.6));m=(N>.05).astype('f4')[...,None];run=cv2.GaussianBlur(im*m,(0,0),sigmaX=16,sigmaY=1.6)/np.maximum(cv2.GaussianBlur(m,(0,0),sigmaX=16,sigmaY=1.6),1e-3)[...,None];w=(hood*ss(100,112,a)*ss(260,248,a)*ss(1.252,1.264,y)*ss(1.302,1.290,y))[:,None]*.85;out=out*(1-w)+lh.back(run)*w
# her right side of it, which the plait hides in the painting: the left side turned round
ag,yg=lh.grid();kl=K(np.clip(360-ag,62,298))-K(ag);X=np.clip((360-ag-lh.a0)/(lh.a1-lh.a0)*lh.w-.5,0,lh.w-1).astype('f4');Y=((lh.y1-(yg[:,None]+kl[None]))/(lh.y1-lh.y0)*lh.h-.5).astype('f4');X=np.tile(X,(lh.h,1));mi=cv2.remap(im*m,X,Y,cv2.INTER_LINEAR);mm_=cv2.remap(m[...,0],X,Y,cv2.INTER_LINEAR);mi=cv2.GaussianBlur(mi,(0,0),1.)/np.maximum(cv2.GaussianBlur(mm_,(0,0),1.),1e-3)[...,None];w=(hood*ss(252,268,a)*(lh.back(mm_[...,None])[:,0]>.6))[:,None];out=out*(1-w)+lh.back(mi)*w
under=hood*ss(-.80,-.95,n[f][:,1])*ss(128,140,a)*ss(232,220,a);out*=(1-.12*under)[:,None]
# --- the cape
back=ss(118,132,a)*ss(276,262,a);u=np.arange(0,360,2.);hem=np.array([np.percentile(y[cape&(np.abs((a-g+180)%360-180)<2)],.4) if (cape&(np.abs((a-g+180)%360-180)<2)).sum()>40 else np.nan for g in u]);k=~np.isnan(hem);hem=np.interp(u,u[k],hem[k]);hem=cv2.GaussianBlur(hem.reshape(1,-1),(0,0),1.5).ravel();hy=np.interp(a,u,hem,period=360)
light=(L>192);stitch=cape&light&(y>hy+.010)&(y<hy+.042)
bad=cape&~violet&~(stitch&(back<.02));bad|=cape&(back>.5)&(y<hy+.05)&~violet;print('cape',cape.sum(),'wrong',bad.sum());good=cape&violet&(y<kh-.006)&(y>hy+.004)&~(soft(bad,1.5)>.2)
base=fill(good,np.flatnonzero(cape),k=60)
# behind her: broad soft folds only, no scratches: the plain colour of the cloth with a little of what was there, laid flat and smoothed along the fall
ly=Layer(pos,sel,1.085,1.33,60,300,r=.16,mm=1.);im,N=ly.flat(out,cape&violet&~(soft(bad,1.5)>.2));m=(N>.05).astype('f4');num=cv2.GaussianBlur(im[...,:3]*m[...,None],(0,0),sigmaX=3,sigmaY=26);den=cv2.GaussianBlur(m,(0,0),sigmaX=3,sigmaY=26);fold=num/np.maximum(den,1e-3)[...,None];wide=cv2.GaussianBlur(num,(0,0),20)/np.maximum(cv2.GaussianBlur(den,(0,0),20),1e-3)[...,None];fold=np.where(den[...,None]>.02,wide+(fold-wide)*.8,wide);fo=ly.back(fold)
ci=np.flatnonzero(cape);kb=bad[ci].astype(float);out[ci]=out[ci]*(1-kb[:,None])+base*kb[:,None];w=(soft(bad,1.2)[ci]*(1-kb))[:,None];out[ci]=out[ci]*(1-w)+base*w
b=(back*cape)[:,None];out=out*(1-b)+fo*b
# her right shoulder's back edge: the left one turned round, so it runs into the front cloth, which is the left one's too
lc=Layer(pos,sel,1.085,1.33,60,300,r=.16,mm=.6);im,N=lc.flat(out,cape&(a<160));m=(N>.05).astype('f4');ag,yg=lc.grid();dh=np.interp(360-ag,u,hem)-np.interp(ag,u,hem);X=np.tile(((360-ag-60)/240*lc.w-.5).astype('f4'),(lc.h,1));Y=((lc.y1-(yg[:,None]+dh[None]))/(lc.y1-lc.y0)*lc.h-.5).astype('f4');mi=cv2.remap(im*m[...,None],X,Y,cv2.INTER_LINEAR);mm_=cv2.remap(m,X,Y,cv2.INTER_LINEAR);mi=cv2.GaussianBlur(mi,(0,0),.8)/np.maximum(cv2.GaussianBlur(mm_,(0,0),.8),1e-3)[...,None];w=(cape*ss(232,250,a)*(lc.back(mm_[...,None])[:,0]>.5))[:,None];out=out*(1-w)+lc.back(mi)*w;back=back*(1-ss(232,250,a))
near=np.maximum(0,kh-y);sh=1-.20*np.exp(-near/.007)*cape;out*=sh[:,None]
# one line where the hood lies on the shoulders, softer to the back where its own shadow does it
side=np.maximum(ss(62,70,a)*ss(128,108,a),ss(246,258,a)*ss(298,290,a));ink=np.array([58,46,66.]);d=np.abs(y-kh);w=(side*.8*(1-ss(.0007,.0019,d))*(hood|cape)*(r>.09))[:,None];out=out*(1-w)+ink*w
# the seam: white stitches .030 over the hem, and the hem's own dark edge
top=hy+.0300;arc=np.radians(a)*.165;dash=(arc%.0088)<.0063;w=(back*cape*dash*(1-ss(.0006,.0014,np.abs(y-top))))[:,None]*.85;out=out*(1-w)+np.array([222,214,228.])*w
w=(cape*(1-ss(.0012,.0028,y-hy)))[:,None]*.85;out=out*(1-w)+ink*w
# the hem's own thickness, seen from below when an arm lifts it, is lining, not a broad black line
lin=np.array([128,120,146.]);th=cape*ss(-.35,-.60,n[f][:,1])*(y<hy+.030);out=out*(1-th[:,None])+lin*th[:,None]
O=T.copy();O[sel]=out.clip(0,255).astype('u1');cv2.imwrite(sys.argv[2],O);print('changed',(np.abs(out-c).max(1)>4).sum(),'texels')
