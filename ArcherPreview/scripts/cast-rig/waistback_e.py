# waistback_e.py : Elena's waist from her left side round the back to her right (2026-12-23): the belt there was a strip of three paints with cream teeth along
# its edges and a scrap of the painting's paper in it, and shreds of the first model's dress stood round it. A belt in one piece and the blouse that puffs over it
# take their place; what they cover goes. The inside of the skirt gets one shaded cloth (it had been a patchwork) and gives its room in the sheet to the new pieces.
# Once per mesh. In and out: e-mesh.pkl, e-tex-body.png
import pickle,numpy as np,cv2
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator as Pch
from wrapmap import *
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];D=pickle.load(open('e-rig.pkl','rb'));nm=list(D['name']);T=cv2.imread('e-tex-body.png').astype('f4');W=T.shape[0];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));LW=np.array([.114,.587,.299])
if S.get('waistback'):raise SystemExit('done before')
P,I,uv=S['P'],S['i'],S['uv'];I0=I.copy();pt=np.rint(S['part'][I[:,0]]).astype(int);C=np.array([.003,0,-.005]);A=P[I];cc=A.mean(1)-C;ang=np.degrees(np.arctan2(cc[:,0],cc[:,2]))%360;rad=np.hypot(cc[:,0],cc[:,2]);y=cc[:,1]
polar=lambda p:(np.degrees(np.arctan2(p[...,0]-C[0],p[...,2]-C[2]))%360,np.hypot(p[...,0]-C[0],p[...,2]-C[2]))
# ---- the inside of the skirt: one strip of shade, darker to the middle
from scipy.sparse import coo_matrix as _coo;from scipy.sparse.csgraph import connected_components as _cc;_,w_=np.unique(np.round(uv*8192).astype(int),axis=0,return_inverse=True);w_=w_.ravel()[I];ch=_cc(_coo((np.ones(len(I)*2),(np.r_[w_[:,0],w_[:,1]],np.r_[w_[:,1],w_[:,2]])),shape=(w_.max()+1,)*2),False)[1][w_[:,0]];inner=(ch==ch[np.flatnonzero(pt==21)[0]])|np.isin(pt,(20,21));
import pickle as _p
use=(texmap(S,W,skip=inner)[0]>=0).astype('u1');use=cv2.dilate(use,np.ones((5,5),'u1'))
for u_,v_ in np.unique(np.rint(uv[np.unique(I[~inner])]*W).astype(int),axis=0):use[max(v_-4,0):v_+5,max(u_-4,0):u_+5]=1
def room(w,h):
    # the first free w x h, and it is taken
    J=cv2.integral(use).astype(np.int64);s_=J[h:,w:]-J[:-h,w:]-J[h:,:-w]+J[:-h,:-w];yy,xx=np.nonzero(s_==0)
    if not len(yy):return None
    q=np.argmin(yy+xx*.2);use[yy[q]:yy[q]+h,xx[q]:xx[q]+w]=1;return int(xx[q]),int(yy[q])
sizes={}
def best(w0,h0,least=.45):
    # as large as there is room for
    k=1.
    while k>least:
        w,h=int(w0*k),int(h0*max(k,.8));r=room(w+8,h+8)
        if r:return r[0],r[1],w,h
        k*=.94
    raise SystemExit('no room')
x0,y0=room(16,96);belt_=best(540,46);blouse_=best(480,104);print('room: inside',(x0,y0),'belt',belt_,'blouse',blouse_);ins=np.zeros((96,16,3),'f4');cream=np.array([177,191,225.]);t=np.linspace(0,1,96)[:,None,None];ins[:]=cream*(.80+.12*ss(.15,.90,t));T[y0:y0+96,x0:x0+16]=ins
nv=I[inner];base=len(P);ri=np.hypot(*(P[nv].reshape(-1,3)[:,[0,2]]-C[[0,2]]).T);add=dict(uv=np.c_[np.full(nv.size,(x0+8)/W),(y0+3+88*np.clip(ri/.245,0,1))/W])
new={q:S[q][nv.ravel()].copy() for q in('P','N','rest','W','clean','syn','part','capeout')};new['uv']=add['uv'].astype(S['uv'].dtype)
I=I.copy();I[inner]=base+np.arange(nv.size).reshape(-1,3);print('inside of the skirt',inner.sum(),'faces on one strip')
for q in new:S[q]=np.concatenate([S[q],new[q]]).astype(S[q].dtype)
P=S['P'];A=P[I]
# ---- shapes: radii round the middle of her waist
BELT=Pch([44,50,57,65,75,90,105,120,150,180,210,240,260,280,300,308,320,330,335,340,345,352],[.1150,.1125,.1095,.1045,.0985,.0940,.0865,.0775,.0605,.0570,.0620,.0705,.0830,.1010,.1105,.1105,.1080,.1118,.1163,.1208,.1238,.1262]);TOP=Pch([44,57,90,150,180,210,240,270,303,345],[1.0715,1.0715,1.0750,1.0785,1.0785,1.0780,1.0755,1.0715,1.0690,1.0690]);HIGH=.0305;LOW=Pch([44,57,90,150,180,210,240,270,303,345],[1.0405,1.0408,1.0425,1.0420,1.0420,1.0415,1.0400,1.0388,1.0385,1.0375])
A0,A1=50.5,349.5
lift=lambda a:.0030*ss(A0-2,A0+8,a)*ss(A1+2,A1-8,a)+.0004
def tube(rows,cols,normal_tilt=None):
    # rows: list of (y(a), r(a)); -> points, faces, uv in 0..1
    pts=[];U=[]
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(np.c_[np.sin(np.radians(cols))*BELT(np.clip(cols,44,352)),np.cos(np.radians(cols))*BELT(np.clip(cols,44,352))],axis=0).T))];s/=s[-1]
    yy=np.array([[r(a)[0] for a in cols] for r in rows]);rr=np.array([[r(a)[1] for a in cols] for r in rows]);v=np.r_[0,np.cumsum(np.hypot(np.diff(yy,axis=0),np.diff(rr,axis=0)).mean(1))];v/=v[-1]
    pts=np.stack([C[0]+np.sin(np.radians(cols))[None]*rr,yy,C[2]+np.cos(np.radians(cols))[None]*rr],-1);n,m=yy.shape;f=[]
    for i in range(n-1):
        for k in range(m-1):a,b,c,d=i*m+k,i*m+k+1,(i+1)*m+k,(i+1)*m+k+1;f+=[[a,c,b],[b,c,d]]
    return pts.reshape(-1,3),np.array(f),np.stack(np.meshgrid(s,v),-1).reshape(-1,2),v
# ---- what goes
r_belt=BELT(np.clip(ang,44,352))+lift(ang);yt=TOP(np.clip(ang,44,352));rv=polar(A)[1].max(1)
colour=T[np.clip((uv[I[:,0].clip(0,len(uv)-1)][:,1]*0).astype(int),0,W-1),0]*0
one=np.isin(pt,(1,12))&~inner;yv=A[:,:,1]
gone=one&(ang>A0+2)&(ang<A1-1)&(yv.min(1)>1.0405)&(yv.max(1)<yt+np.where((ang<64)|(ang>322),.0012,.006))&(rv<r_belt+.0015)
PUFF=Pch([60,66,75,90,105,120,150,180,210,240,260,280,300,316,330],[.1075,.1050,.1010,.0955,.0880,.0800,.0680,.0650,.0690,.0790,.0915,.1000,.1035,.1045,.1040])
BOD=lambda a,yy:(lambda w,fz,bz:1/np.sqrt((np.sin(np.radians(a))/w)**2+(np.cos(np.radians(a))/((fz-bz)/2))**2))(np.interp(yy,[1.075,1.11,1.15],[.088,.090,.098]),np.interp(yy,[1.075,1.11,1.15],[.050,.056,.066]),np.interp(yy,[1.075,1.11,1.15],[-.066,-.068,-.070]))
g2=one&(yv.min(1)>1.066)&(yv.max(1)<1.172)&(ang>70)&(ang<np.where(y>1.12,308,318))&(rv<np.maximum(PUFF(np.clip(ang,60,330))+.012,BOD(ang,np.clip(y,1.075,1.15))+.014))&(rv<.128);print('belt faces out',gone.sum(),'dress out',(g2&~gone).sum());gone|=g2
# under the cape: what was left of the first model's dress and cape goes, the plain bodice stands behind it (seen when an arm lifts the cloth, and in the casts)
import capew
S0=dict(S,i=I0);be=capew.belong(S0);be=np.r_[be,np.zeros(len(S['P'])-len(be))] if len(be)<len(S['P']) else be;bf=be[I].mean(1);uc=np.clip((S['uv'][I].mean(1)*W).astype(int),1,W-2);cm=np.median(np.stack([T[uc[:,1]+i,uc[:,0]+j_] for i in(-1,0,1) for j_ in(-1,0,1)]),0);lum=cm.mean(1);vio=(cm[:,0]>cm[:,1]-3)&(cm[:,2]-cm[:,0]<40);q3=S['uv'][I]*W;flat1=np.abs((q3[:,1,0]-q3[:,0,0])*(q3[:,2,1]-q3[:,0,1])-(q3[:,1,1]-q3[:,0,1])*(q3[:,2,0]-q3[:,0,0]))<.5
g3=one&~flat1&(bf<.5)&(yv.min(1)>1.085)&(yv.max(1)<1.2165)&(ang>66)&(ang<300)&(rv<.112)
g3|=one&~flat1&(bf<.5)&(yv.min(1)>1.09)&(yv.max(1)<1.275)&(ang>284)&(ang<338)&(cc[:,0]<-.020)&((lum<172)|vio|(cm[:,2]-cm[:,0]>52))&(rv<np.where(y<1.13,.108,.122))&~((np.abs(cc[:,0]+C[0]-np.interp(y,[1.08,1.10,1.12],[-.007,-.019,-.0295]))<.017)&(y<1.128))
g3|=one&~flat1&(bf<.5)&(yv.min(1)>1.10)&(yv.max(1)<1.215)&(ang>40)&(ang<104)&(vio|(lum<150))&(rv<.125);print('under the cape out',(g3&~gone).sum());gone|=g3
# her right front: the old cloth under the one laid over it (cape_right.py). Nobody sees it while the cape hangs; lifted, it stood there in dark shreds
# (the new one is the left one turned round and has its paint: that is how the two are told apart)
top_=np.zeros(len(I),bool);top_[:len(I0)]=seen(S0,(2,8,10,22),els=(0,25,50))[:len(I0)]<2e-6;hid=np.zeros(len(I),bool);hid[:len(I0)]=seen(S0,(2,8,10,22))[:len(I0)]<2e-6
twin=np.round(np.sort(q3.reshape(len(I),-1),1)*4).astype(int);_,inv_,ct_=np.unique(twin,axis=0,return_inverse=True,return_counts=True);twin=(ct_[inv_.ravel()]>1)&~flat1
g4=np.isin(pt,(1,12))&~flat1&~twin&(bf>.12)&top_&(ang>264)&(ang<341)&(yv.min(1)>1.10)&(yv.max(1)<1.300)&(rv>BOD(ang,np.clip(y,1.075,1.15))+.004);print('old cloth under the right front out',(g4&~gone).sum());gone|=g4
# and folds that joined cape and body behind the arms, held half by the one and half by the other
bsd=np.minimum(np.abs(ang-245),np.abs(ang-115));g5=one&~flat1&hid&(bf>.08)&(bf<.92)&(bsd<24)&(yv.min(1)>1.12)&(yv.max(1)<1.225)&(rv<.140);nn_=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]);ny_=np.abs(nn_[:,1])/(np.linalg.norm(nn_,axis=1)+1e-12);g5|=one&~flat1&hid&(bf>.05)&(bsd<26)&(yv.min(1)>1.12)&(yv.max(1)<1.225)&(rad<.172)&(rv<.185)&((ny_>.35)|(bf<.92));print('folds between cape and body out',(g5&~gone).sum());gone|=g5
old18=(pt==18)&(yv.max(1)<1.1505);gone|=old18
# ---- the belt
cols=np.linspace(A0,A1,37);at=lambda dy,dr:(lambda a:(TOP(a)+dy,BELT(a)+lift(a)+dr));lo=lambda dy,dr:(lambda a:(LOW(a)+dy,BELT(a)+lift(a)+dr));bp,bf,bu,bv=tube([at(-.0006,-.0045),at(0,-.0004),at(-.0030,.0004),lo(.0030,.0012),lo(0,.0004),lo(.0006,-.0090)],cols)
# ---- the blouse: out of the belt, a puff over it, and up into the bodice
c2=np.linspace(55,334,36)
def up(a):return PUFF(np.clip(a,60,330))
# (the belt's own rows run from its upper to its lower edge)
rows=[(lambda a:(1.150,BOD(a,1.150))),(lambda a:(1.128,BOD(a,1.128)*.45+(up(a)*.97)*.55)),(lambda a:(1.106,BOD(a,1.106)*.15+(up(a)*.995)*.85)),(lambda a:(1.090,up(a)+.0008*np.sin(np.radians(a*9)))),(lambda a:(max(1.0805,float(TOP(min(a,352)))+.0030),up(a)-.0022)),(lambda a:(float(TOP(min(a,352)))-.0045,BELT(min(a,352))-.0030))]
sp,sf,su,sv=tube(rows,c2)
# the plain bodice joins above it: its ring at 1.15 stays, and in front (behind the painted blouse) nothing is needed
# ---- paint: belt from its own right side, which the painting shows; blouse from both ends of the painted one
fid,bar,inn,copy=texmap(dict(S,i=S['i']),W);pos=places(S,fid,bar);sel=(fid>=0)&np.isin(pt[np.maximum(fid,0)],(1,12))&~inner[np.maximum(fid,0)];p=pos[sel];c=T[sel];a_,r_=polar(p);L=c@LW
k=(a_>304)&(a_<319)&(p[:,1]>1.036)&(p[:,1]<1.071)&(r_>.098);yb=np.linspace(0,1,49);pb=(1.0692-p[k][:,1])/.0305;prof=np.array([np.median(c[k][np.abs(pb-q)<.03],0) if (np.abs(pb-q)<.03).sum()>6 else [np.nan]*3 for q in yb]);
for j in range(3):q=~np.isnan(prof[:,j]);prof[:,j]=np.interp(yb,yb[q],prof[q,j])
prof=cv2.GaussianBlur(prof.astype('f4')[:,None],(1,3),0)[:,0];print('belt colours',prof[::12].round().tolist())
bx,by,bw,bh=belt_;rng=np.random.default_rng(5);X,Y=np.meshgrid((np.arange(bw+8)-4)/bw,(np.arange(bh+8)-4)/bh);
# v of the strip -> height on the belt (the lips take the edge's colour)
h=np.clip((Y-bv[1])/(bv[4]-bv[1]),0,1);tex=np.stack([np.interp(h,yb,prof[:,j]) for j in range(3)],-1);grain=cv2.GaussianBlur(rng.normal(0,1,(bh+8,bw+8)).astype('f4'),(0,0),sigmaX=14,sigmaY=1.2);grain/=grain.std();wear=cv2.GaussianBlur(rng.normal(0,1,(bh+8,bw+8)).astype('f4'),(0,0),sigmaX=40,sigmaY=30);wear/=wear.std();tex*=(1+.012*grain+.018*wear)[...,None]
edge=np.maximum(ss(.10,.02,h),ss(.90,.98,h));tex=tex*(1-.30*edge[...,None]);lip=((Y<bv[1])|(Y>bv[4]))[...,None];tex=np.where(lip,tex*.72,tex)
deg=np.interp(X,np.linspace(0,1,200),np.interp(np.linspace(0,1,200),bu[:37,0],cols))
for g_,wd in((180.,4.6),):
    d=np.abs(deg-g_)/wd;on=(1-ss(.92,1.0,d));tex=tex*(1-on[...,None])+tex*on[...,None]*(1.10-.16*ss(.55,.95,d))[...,None];ln=np.exp(-((d-1.0)/.13)**2);tex=tex*(1-.50*ln[...,None]) # one keeper behind
fd=(ss(A0,A0+5,deg)*ss(A1,A1-6,deg))[...,None];plain=np.stack([np.interp(h,yb,prof[:,j]) for j in range(3)],-1);tex=tex*fd+plain*(1-fd);T[by:by+bh+8,bx:bx+bw+8]=tex
wblo=lambda lo,hi:(a_>lo)&(a_<hi)&(p[:,1]>1.078)&(p[:,1]<1.15)&(L>178)&(c[:,2]-c[:,0]>14)&(r_>.07)
yr=np.linspace(1.078,1.15,25)
def column(lo,hi):
    k=wblo(lo,hi);v=np.array([np.median(c[k&(np.abs(p[:,1]-q)<.006)],0) if (k&(np.abs(p[:,1]-q)<.006)).sum()>12 else [np.nan]*3 for q in yr])
    for j in range(3):q=~np.isnan(v[:,j]);v[:,j]=np.interp(yr,yr[q],v[q,j])
    return cv2.GaussianBlur(v.astype('f4')[:,None],(1,9),0)[:,0]
cl,cr=column(20,45),column(345,359);print('blouse left',cl[::8].round().tolist(),'right',cr[::8].round().tolist())
sx,sy,sw,sh=blouse_;X,Y=np.meshgrid((np.arange(sw+8)-4)/sw,(np.arange(sh+8)-4)/sh);deg=np.interp(X,su[:36,0],c2);rowy=[1.150,1.128,1.106,1.090,1.0805,1.072];hy=np.interp(Y,sv,rowy);k_=((deg-55)/(334-55))[...,None];lcol=np.stack([np.interp(hy,yr,cl[:,j]) for j in range(3)],-1);rcol=np.stack([np.interp(hy,yr,cr[:,j]) for j in range(3)],-1);tex=rcol
# gathers: soft folds that fan out of the belt and die away upward
f=np.zeros_like(deg)
for q in np.arange(66,322,15.):
    q=q+rng.uniform(-6,6);wd=rng.uniform(1.6,4.2);len_=rng.uniform(.016,.060);dn=rng.uniform(.03,.10);lean=rng.uniform(-60,60);f+=dn*np.exp(-((deg-q-lean*(hy-1.08))/wd)**2)*ss(len_,0,hy-1.082)-dn*.35*np.exp(-((deg-q-wd*1.7-lean*(hy-1.08))/wd)**2)*ss(len_,0,hy-1.082)
tex=tex*(1-f*ss(1.076,1.084,hy))[...,None]*(1-.16*ss(1.084,1.074,hy))[...,None];cb=T[np.clip((S['uv'][np.flatnonzero(np.rint(S['part'])==18)[0]]*W).astype(int),0,W-1)[1],np.clip((S['uv'][np.flatnonzero(np.rint(S['part'])==18)[0]]*W).astype(int),0,W-1)[0]];kb=ss(1.106,1.140,hy)[...,None];tex=tex*(1-kb)+cb*kb;T[sy:sy+sh+8,sx:sx+sw+8]=tex
# the painted blouse runs out into this one: its last hand's breadth on either side, and what is dark or torn there, takes the same colours
bl=(a_>300)|(a_<78);z=(p[:,1]>1.0745)&(p[:,1]<1.150)&(r_>.066)&(r_<.118)&~((c[:,0]>c[:,1]-3)&(c[:,2]-c[:,0]<40));ax=np.where(a_>180,a_-360,a_);strap=(np.abs(p[:,0]-np.interp(p[:,1],[1.08,1.10,1.12,1.14,1.16],[-.007,-.019,-.0295,-.038,-.047]))<.0135)&(p[:,2]>.05);md=np.stack([np.interp(p[:,1],yr,(cl if 0 else cr)[:,j]) for j in range(3)],-1)*(1-.16*ss(1.084,1.074,p[:,1]))[:,None];
flat_=np.zeros((W,W),bool);q3=uv[I0]*W;fa=np.abs((q3[:,1,0]-q3[:,0,0])*(q3[:,2,1]-q3[:,0,1])-(q3[:,1,1]-q3[:,0,1])*(q3[:,2,0]-q3[:,0,0]))<.5
for u_,v_ in np.unique(np.rint(q3[fa].reshape(-1,2)).astype(int),axis=0):flat_[max(v_-3,0):v_+4,max(u_-3,0):u_+4]=1
kept=flat_[np.nonzero(sel)];w=np.maximum(ss(55,66,ax),ss(-26,-32,ax))*(bl&z&~strap);w=np.maximum(w,(z&~strap&(np.abs(ax)<70)&(p[:,1]>1.079)&((L<150)|(c[:,2]-c[:,0]>60))&~kept)*1.);kk=w>0;ii=tuple(q[kk] for q in np.nonzero(sel));T[ii]=c[kk]*(1-w[kk,None])+md[kk]*w[kk,None];print('blouse ends',int((w>.5).sum()))
# ---- into the mesh
near=np.flatnonzero(np.isin(np.rint(S['part']),(1,))&(S['P'][:,1]>1.03)&(S['P'][:,1]<1.09)&(polar(S['P'])[1]<.125));kt=cKDTree(S['P'][near])
def put(pt_,F_,U_,part,box,wt,tilt):
    global I
    o=len(S['P']);m=len(pt_);a=np.radians(polar(pt_)[0]);n=np.c_[np.sin(a),tilt,np.cos(a)];n/=np.linalg.norm(n,axis=1,keepdims=True);B=pt_[F_];g=np.cross(B[:,1]-B[:,0],B[:,2]-B[:,0]);F_=np.where(((g*n[F_].mean(1)).sum(1)<0)[:,None],F_[:,::-1],F_)
    v=dict(P=pt_,rest=pt_,N=n,W=wt,uv=np.c_[(box[0]+4+U_[:,0]*box[2]+.0)/W,(box[1]+4+U_[:,1]*box[3])/W],clean=np.zeros(m),syn=np.repeat(np.median(S['syn'],0)[None],m,0),part=np.full(m,float(part)),capeout=np.zeros(m,bool))
    for q in v:S[q]=np.concatenate([S[q],v[q]]).astype(S[q].dtype)
    I=np.vstack([I,F_+o]).astype('i4')
def held(q):
    d,i=kt.query(q,k=12);w=1/(d+.004);w=(S['W'][near[i]]*w[...,None]).sum(1);bad=[i for i,n in enumerate(nm) if 'Arm' in n or 'Hand' in n or n.startswith(('cloth_cape','cloth_bag','cloth_skirt'))];w[:,bad]=0;return w/np.maximum(w.sum(1,keepdims=True),1e-9)
wb=held(np.c_[bp[:,0],np.full(len(bp),1.058),bp[:,2]]);I=I[~gone]
nb=len(wb)//6;wb=np.tile(wb.reshape(6,nb,-1).mean(0),(6,1));wb=np.stack([np.convolve(np.pad(wb[:nb,j],3,mode='edge'),np.ones(7)/7,'valid') for j in range(wb.shape[1])],1);wb/=wb.sum(1,keepdims=True);wall=wb.mean(0,keepdims=True);wb=np.tile(wall,(len(bp),1));print('belt held by',[(nm[i],round(float(wall[0,i]),2)) for i in np.argsort(-wall[0])[:4]])
fr=(np.rint(S['part'])==1)&(S['P'][:,1]>1.0385)&(S['P'][:,1]<1.0735);aa_,ra_=polar(S['P']);fr&=((aa_<A0+3)|(aa_>A1-3))&(ra_>.095);S['W'][fr]=wall;print('front of the belt',fr.sum())
put(bp,bf,bu,23,(bx,by,bw,bh),wb,np.zeros(len(bp)))
t=ss(1.074,1.110,sp[:,1])[:,None];t2=ss(1.09,1.20,sp[:,1]);ws=np.zeros((len(sp),S['W'].shape[1]));ws[:,nm.index('Spine2')]=t2;ws[:,nm.index('Spine1')]=1-t2;ws=np.tile(wall,(len(sp),1))*(1-t)+ws*t
put(sp,sf,su,1,(sx,sy,sw,sh),ws,np.interp(sp[:,1],[1.07,1.08,1.09,1.11,1.15],[-.3,-.35,0,.15,.15]))
sv_=np.flatnonzero(np.rint(S['part'])==1);sv_=sv_[(S['P'][sv_][:,1]>1.18)&(S['P'][sv_][:,1]<1.215)&(np.abs(S['P'][sv_][:,0]-np.interp(S['P'][sv_][:,1],[1.18,1.20,1.22],[-.053,-.059,-.065]))<.016)&(S['P'][sv_][:,2]>.03)];uvs=S['uv'][sv_];pc=T[np.clip((uvs[:,1]*W).astype(int),0,W-1),np.clip((uvs[:,0]*W).astype(int),0,W-1)];br_=(pc[:,2]-pc[:,0]>40)&(pc.mean(1)<165);lea_=uvs[br_][np.argsort(np.abs(pc[br_].mean(1)-118))[0]];drk=uvs[br_|(pc.mean(1)<90)][np.argsort(pc[br_|(pc.mean(1)<90)].mean(1))[0]]
Yq=np.linspace(1.192,1.292,8);xm=np.interp(Yq,[1.18,1.20,1.22,1.292],[-.053,-.059,-.0655,-.0905]);bod=lambda x_,y_:(lambda w,fz,bz:(fz+bz)/2+(fz-bz)/2*np.sqrt(np.clip(1-(x_/w)**2,.02,1)))(np.interp(y_,[1.15,1.19,1.23,1.265,1.295],[.098,.108,.116,.120,.112]),np.interp(y_,[1.15,1.19,1.23,1.265,1.295],[.066,.070,.066,.056,.044]),np.interp(y_,[1.15,1.19,1.23,1.265,1.295],[-.070,-.072,-.074,-.074,-.068]));co=np.array([-.0122,-.0092,.0092,.0122]);V_=[];F_=[];U_=[]
for l0,l1,uq in((0,1,drk),(1,2,lea_),(2,3,drk)):
    for k_i,yy_ in enumerate(Yq):
        for c_ in(l0,l1):x_=xm[k_i]+co[c_];y2=yy_+co[c_]*.36;V_.append([x_,y2,bod(x_,y2)+.0045-(.0014 if c_ in(0,3) else 0)]);U_.append(uq)
        if k_i:n_=len(V_);F_+=[[n_-4,n_-3,n_-2],[n_-3,n_-1,n_-2]]
V_=np.array(V_);wq=np.zeros((len(V_),S['W'].shape[1]));wq[:,nm.index('Spine2')]=1;put(V_,np.array(F_),np.zeros((len(V_),2)),1,(0,0,0,0),wq,np.full(len(V_),.1));S['uv'][-len(V_):]=np.array(U_);print('strap to the shoulder',len(F_))
S['i']=I;u,ix=np.unique(S['i'],return_inverse=True)
for q in('P','N','rest','W','uv','clean','syn','part','capeout'):S[q]=S[q][u]
S['i']=ix.reshape(-1,3).astype('i4');S['waistback']=1;pickle.dump(M,open('e-mesh.pkl','wb'));cv2.imwrite('e-tex-body.png',T.clip(0,255).astype('u1'));print('body now',len(u),'corners',len(S['i']),'triangles')
