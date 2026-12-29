# paint3.py : Jena's clothes drawn on the sheet of lay3.py, in the hand of her hair and of Elena's dress: an even tone, the folds of the net in two soft steps, streaks along them, gathers where cloth is held, seams and stitches, and the small
#  things of her portrait (four-leaved buttons, buckle, cuff buttons, the sprig on the sleeve, the pocket). w/herbalist-l3.npz -> w/herbalist-p3.png
from base import *
import pickle,time
from scipy.spatial import cKDTree
from groove import field
t0=time.time();tick=lambda s:print('%5.1fs'%(time.time()-t0),s,flush=True)
Z=np.load('w/herbalist-l3.npz');hit,X,N,src,lab,wv,arm=(Z[k] for k in('hit','X','N','src','lab','wv','arm'));X=X.astype(float);N=N.astype(float);src=src.astype(float);T=hit.shape[0];M=pickle.load(open('w/herbalist-l3.pkl','rb'));P=M['P'];F=M['F'];mir=M['mirror'];x,y,z=X.T;L=LUM[::-1];BW=Z['bow'];FA='--fresh' in sys.argv or not os.path.exists('w/herbalist-f3.npz')
WH,VI,BE,SK,BO,HE=(lab==i for i in range(1,7))
if FA:
    tri=P[F];tm=(tri[mir]*[-1,1,1])[:,::-1];e=np.concatenate([tri,tm]);ar=np.linalg.norm(np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]),axis=1)/2
    # a cloud on the cloth, a millimetre and a half apart; which way its folds run; streams of noise along them
    rng=np.random.default_rng(5);w1=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)/2;k=rng.poisson(w1/.0019**2);i=np.repeat(np.arange(len(tri)),k);u=rng.random((len(i),2));f=u.sum(1)>1;u[f]=1-u[f];bc=np.c_[1-u.sum(1),u];CP=(tri[i]*bc[...,None]).sum(1);CN=(M['N'][F][i]*bc[...,None]).sum(1);CN/=np.linalg.norm(CN,axis=1,keepdims=True)+1e-9;tc=cKDTree(CP);tick('cloud %d'%len(CP))
    D={}
    for r,s in((.007,.0016),(.02,.004),(.05,.0095)):D[r]=field(e,ar,CP,CN,r,s,flat=.05).astype(float);tick('hollows %g'%r)
    s2=np.flatnonzero(rng.random(len(CP))<.16);ts=cKDTree(CP[s2]);Te=np.zeros((len(s2),3,3))
    for r,wg in((.016,1.),(.034,1.)):
        dd,j=ts.query(CP[s2],k=22 if r<.02 else 46,distance_upper_bound=r,workers=-1);ok=np.isfinite(dd);j=np.where(ok,j,0);n0=CN[s2];q=n0[j];ok&=(q*n0[:,None]).sum(-1)>.3;W=np.exp(-(np.where(ok,dd,9)/(.6*r))**2)*ok;a=np.cross(n0,np.where(np.abs(n0[:,1:2])<.9,[[0,1,0]],[[1,0,0]]));a/=np.linalg.norm(a,axis=1,keepdims=True);b=np.cross(n0,a);dx=CP[s2][j]-CP[s2][:,None];dn=q-n0[:,None];A=np.stack([(dx*a[:,None]).sum(-1),(dx*b[:,None]).sum(-1)],-1);B=np.stack([(dn*a[:,None]).sum(-1),(dn*b[:,None]).sum(-1)],-1)
        G=np.einsum('nk,nki,nkj->nij',W,A,A)+np.eye(2)*1e-10;H=np.einsum('nk,nki,nkj->nij',W,A,B);S=np.linalg.solve(G,H);S=(S+S.transpose(0,2,1))/2;ev,Ev=np.linalg.eigh(S);o=np.argsort(np.abs(ev),1);rr=np.arange(len(s2));al=(np.abs(ev[rr,o[:,1]])-np.abs(ev[rr,o[:,0]]))/(np.abs(ev).sum(1)+6);v=Ev[rr,:,o[:,0]];d3=v[:,:1]*a+v[:,1:]*b;Te+=wg*np.maximum(al,0)[:,None,None]*d3[:,:,None]*d3[:,None,:]
    # where nothing is said cloth hangs: down, on the arm along the arm
    ax=np.array([-.40,1.02,.02])-np.array([-.235,1.41,-.068]);ax/=np.linalg.norm(ax);arm_=(CP[s2][:,0]<-.17)&(CP[s2][:,1]>.99);g=np.where(arm_[:,None],ax,[[0,-1.,0]]);g=g-(g*CN[s2]).sum(1,keepdims=True)*CN[s2];Te+=.12*g[:,:,None]*g[:,None,:]
    dd,j=ts.query(CP[s2],k=20,workers=-1);W=np.exp(-(dd/.014)**2)*np.clip((CN[s2][j]*CN[s2][:,None]).sum(-1),0,1)**2
    for _ in range(8):Te=.3*Te+.7*(Te[j]*W[...,None,None]).sum(1)/W.sum(1)[:,None,None]
    ev,Ev=np.linalg.eigh(Te);R=Ev[:,:,2];R*=np.where((R*g).sum(1)<0,-1,1)[:,None];dd,j=ts.query(CP,k=4,workers=-1);W=np.exp(-(dd/.006)**2)*np.clip((CN[s2][j]*CN[:,None]).sum(-1),.02,1);CR=(R[j]*W[...,None]).sum(1);CR-=(CR*CN).sum(1,keepdims=True)*CN;CR/=np.linalg.norm(CR,axis=1,keepdims=True)+1e-9;tick('folds read')
    st=.0045
    def hop(s):d_,j=tc.query(CP+CR*st*s,k=4,workers=-1);c=np.where((CN[:,None]*CN[j]).sum(-1)<.3,9,d_);b=c.argmin(1);r=np.arange(len(CP));return np.where(c[r,b]>.004,r,j[r,b])
    fw,bw=hop(1),hop(-1)
    def noise(cell,seed):q=np.floor(CP/cell).astype(np.int64);return np.random.default_rng(seed).random(1<<20)[((q[:,0]*73856093)^(q[:,1]*19349663)^(q[:,2]*83492791))&((1<<20)-1)]
    def stream(v,k):
        A_=v.copy();o=v.copy();a=np.arange(len(v));b=a.copy();c=1.
        for s in range(k):a=fw[a];b=bw[b];w=.5+.5*np.cos(np.pi*(s+1)/(k+1));o+=w*(A_[a]+A_[b]);c+=2*w
        return o/c
    near=tc.query(CP,k=7,workers=-1)[1];eq=lambda v:np.argsort(np.argsort(v))/len(v)
    S={'fine':eq(stream(stream(noise(.0045,1),14),6)[near].mean(1)),'mid':eq(stream(noise(.013,2),26)[near].mean(1)),'wide':eq(stream(noise(.040,3),34)[near].mean(1)),'d7':stream(D[.007],2),'d20':stream(D[.02],4),'d50':stream(D[.05],5)};tick('streams')
    dd,j=tc.query(X,k=6,workers=-1);W=np.exp(-(dd/.0017)**2)*np.clip((N[:,None]*CN[j]).sum(-1),.01,1)+1e-12;W/=W.sum(1,keepdims=True);S={k:(v[j]*W).sum(1).astype('f4') for k,v in S.items()};np.savez('w/herbalist-f3.npz',**S);tick('on the sheet')
S={k:v.astype(float) for k,v in np.load('w/herbalist-f3.npz').items()};fine,mid,wide,d7,d20,d50=(S[k] for k in('fine','mid','wide','d7','d20','d50'));pc=lambda v,m:np.percentile(v[m],(50,75,90,97)).round(3);print('white d20',pc(d20,WH),'d50',pc(d50,WH),'violet',pc(d20,VI),pc(d50,VI))
q=1-.85*(1-ss(.012,.030,np.abs(x)))*(1-ss(.03,.05,np.abs(y-1.315)))*(z>0);d7*=q;d20*=q;d50*=q
# the bodice in front is plain: its hollows are not drawn (they would mark the breast); what folds there are rise from the belt (gather)
q=1-(1-ss(1.40,1.43,y))*ss(1.236,1.242,y)*(z>.02)*(np.abs(x)<.19)*WH;d7*=q;d20*=q;d50*=q;fine=np.where(q<.5,.5,fine);wide=np.where(q<.5,.5,wide);mid=.5+(mid-.5)*(.35+.65*q)
C=np.zeros((len(X),3))
def cloth(m,base,sh,dp,edge,low,streak=.05,jag=.06,line=.0,ink=(.5,.42,.4)):
    base=np.array(base,float);s=d20[m]*.7+d50[m]*.55+(.5-mid[m])*jag;a=ss(edge[0],edge[1],s);b=ss(low[0],low[1],s)*.85;c=base*(1+streak*(mid[m]*.5+wide[m]*.5-.5)*2)[:,None];c=c*(1-a[:,None]*(1-np.array(sh)));c=c*(1-b[:,None])+base*np.array(dp)*b[:,None]
    # long soft strokes beside the folds, as a brush leaves them
    k=ss(.14,.05,fine[m])*ss(.02,.10,s)*.55*(1-.5*b);c=c*(1-k[:,None]*(1-np.array(sh)*.97));k=ss(.93,.985,wide[m])*(1-a)*.35;c=c*(1+.05*k[:,None])
    k=ss(.26,.42,d7[m])*line;c=c*(1-k[:,None]*(1-np.array(ink)));C[m]=c
cloth(WH,(233,220,204),(.905,.875,.85),(.80,.75,.715),(.10,.155),(.23,.30),line=.75,ink=(.58,.48,.42))
cloth(VI,(142,117,147),(.84,.82,.86),(.69,.665,.72),(.12,.175),(.25,.32),line=.7,ink=(.50,.45,.52))
cloth(BE,(121,84,63),(.82,.79,.77),(.62,.58,.56),(.12,.17),(.24,.31),streak=.08,line=.6,ink=(.45,.4,.4))
# boots, hands, herbs: as they are, evened; the hollows drawn
def kept(m,s,sh,edge,line,ink):
    q=np.flatnonzero(m);t=cKDTree(X[q][::2]);dd,j=t.query(X[q],k=24,workers=-1);W=np.exp(-(dd/s)**2);v=(src[q][::2][j]*W[...,None]).sum(1)/W.sum(1)[:,None];a=ss(edge[0],edge[1],d20[q]*.8+d7[q]*.3)[:,None];v=v*(1-a*(1-np.array(sh)));k=(ss(.22,.40,d7[q])*line)[:,None];C[q]=v*(1-k*(1-np.array(ink)))
kept(BO,.003,(.80,.77,.76),(.10,.17),.7,(.45,.4,.4));kept(SK,.0022,(.93,.85,.80),(.10,.18),.55,(.72,.50,.42));kept(HE,.0012,(.72,.76,.72),(.10,.2),.8,(.42,.5,.42));C[HE]=np.clip((C[HE]-C[HE].mean(0))*1.25+C[HE].mean(0)*[.98,1.02,.95],0,255);tick('tones')
# ---- distances: to the border between the cloths, and to open edges
sub=np.flatnonzero(WH|VI|BE|SK);wt=WH[sub]
def border(a,b,reach=.05):
    # to the line where the two meet on one surface (not through a layer that lies over the other)
    ia,ib=np.flatnonzero(a),np.flatnonzero(b);out=np.full(len(X),9.)
    if len(ia) and len(ib):
        dd,j=cKDTree(X[ib]).query(X[ia],distance_upper_bound=.0016,workers=-1);ok=np.isfinite(dd);k=ia[ok][(N[ia[ok]]*N[ib[j[ok]]]).sum(1)>.6]
        if len(k):Bp=X[k];tb=cKDTree(Bp);mean=np.stack([Bp[q].mean(0) for q in tb.query_ball_point(Bp[::3],.006,workers=-1)]);out[ia]=cKDTree(mean).query(X[ia],distance_upper_bound=reach,workers=-1)[0]   # the line itself evened
    return np.where(np.isfinite(out),out,9.)
w_v=border(WH,VI);v_w=border(VI,WH);w_b=border(WH,BE,.10);v_b=border(VI,BE,.12);w_s=border(WH,SK);cuff=WH&(x<-.25)&(y<1.16)&(y>.93)&arm;collar=WH&(y>1.43)&(np.hypot(x,z-.06)<.115)&(np.abs(x)<.085);strap=WH&(y>1.33)&~collar&(x<-.06)
def ink(k,col):
    global C
    k=np.clip(k,0,1)[:,None];C=C*(1-k)+np.minimum(C,np.array(col,float))*k
# where one cloth lies on another: a line, and its shadow on the violet
ink((1-ss(.0002,.0016,v_w))*.75,(84,64,92));k=((1-ss(.002,.011,v_w+(mid-.5)*.006))*.9)[:,None];C=np.where(VI[:,None],C*(1-k*(1-np.array([.80,.78,.83]))),C)
ink((1-ss(.0002,.0013,w_v))*.45*WH,(150,122,108))
# ---- gathers: cloth held by the belt, by the cuff and at the shoulder
def noise1(t,cell,seed):
    n=np.random.default_rng(seed).random(4096);q=t/cell;i=np.floor(q).astype(int);f=q-i;f=f*f*(3-2*f);return n[i&4095]*(1-f)+n[(i+1)&4095]*f
az=np.arctan2(x,z);
def gather(m,dist,reach,coord,cell,seed,amount,col):
    n=noise1(coord,cell,seed)*.65+noise1(coord,cell*.43,seed+1)*.35;ln=reach*(.25+.95*noise1(coord,cell*1.3,seed+2));k=ss(.56,.70,n)*(1-ss(ln*.35,ln,dist))*m*amount;ink(k,col)
sW,sV=np.array([233,220,204])*[.86,.82,.79],np.array([142,117,147])*[.78,.75,.81]
gather(WH&(y<1.20)&(y>1.0),w_b,.085,az,.10,11,.85,sW);gather(WH&(y>1.22)&(y<1.36)&~cuff&(np.abs(x)>.03),w_b,.080,az,.15,21,.75,sW);gather(VI&(y<1.20)&~arm&~BW,v_b,.12,az,.12,31,.7*(1-.7*(1-ss(.1,.45,np.pi-np.abs(az)))),sV)
# the arm: along it (s, metres from the shoulder) and round it (ph, 0 where it looks forward and out)
a0,a1=np.array([-.235,1.413,-.068]),np.array([-.3295,1.2235,-.056]);h1=np.array([-.4093,1.003,.022]);fo=(h1-a1)/np.linalg.norm(h1-a1);rel=X-a1;s=rel@fo;e1=np.array([-.55,0,.83]);e1-=e1@fo*fo;e1/=np.linalg.norm(e1);e2=np.cross(fo,e1);ph=np.arctan2(rel@e2,rel@e1);AR=(x<-.18)&(y>.93)&(z>-.2)
onarm=AR&(VI|WH);sc=s[cuff];s0,s1=np.percentile(sc,(1.5,98.5));print('cuff from %.3f to %.3f along the forearm, %d texels'%(s0,s1,cuff.sum()));gather(VI&(x<-.20)&(y>1.05)&(y<1.32)&~((x>-.21)),np.abs(s-(s0-.030)),.085,ph,.22,41,.95,sV);gather(VI&(x<-.20)&(y>1.0)&(s>s0-.032)&~BW,np.abs(s-(s0-.030)),.030,ph,.17,51,.8,sV)
# ---- stitches: short, a little lighter or darker than the cloth
def dashes(line,along,step=.0075,fill=.62,w=.00075,soft=.0009):return (1-ss(w,w+soft,np.abs(line)))*(1-ss(fill*.5-.05,fill*.5+.05,np.abs((along/step)%1-.5)))
ST=(168,138,112);SV=(198,178,200)
al=x*.8+y   # (a border runs up or across: this grows along both)
bib=WH&(y>1.225)&~cuff&~collar;ink(dashes(w_v-.0075,np.where(np.abs(N[:,1])>9,x,np.where((y>1.405)&(y<1.43),x,y)))*(bib&~strap&(w_b>.02))*.9,ST);ink(dashes(w_v-.0055,y+z*.5)*(strap&(z<.03))*.85,ST)
fs=strap&(z>=.03)&(y>1.437);yb_=np.round((y-1.43)/.006).astype(int).clip(0,30);e0=np.full(31,np.nan);e1_=e0.copy()
for q in range(31):
    v=x[fs&(yb_==q)]
    if len(v)>40:e0[q],e1_[q]=np.percentile(v,(3,97))
i_=np.arange(31);sm=lambda v:np.convolve(np.pad(np.interp(i_,i_[np.isfinite(v)],v[np.isfinite(v)]),3,mode='edge'),np.ones(7)/7,'valid');e0,e1_=(np.interp((y-1.43)/.006,i_,sm(v)) for v in(e0,e1_))
ink(np.maximum(dashes(x-e0-.0055,y),dashes(e1_-.0055-x,y))*fs*.85,ST)
ap=WH&(y<1.19)&~cuff;side=ap&(y>.33)&(w_b>.02)&~((x>.072)&(x<.235)&(y>.85)&(y<1.05)&(z>.1));ink(dashes(w_v-.0085,y)*side*.85,ST)
# the hem of the apron: two lines and a sprig row between
fr=ap&(z>0);bx=np.round((x+.4)/.01).astype(int);hem=np.full(90,9.);np.minimum.at(hem,bx[fr],y[fr]);hem=cv2.GaussianBlur(np.where(hem>5,np.nan_to_num(np.median(hem[hem<5])),hem).astype('f4')[None],(0,0),1.5)[0];hv=y-np.interp((x+.4)/.01,np.arange(90),hem);u=np.arctan2(x,z+.25)*.52
ink(dashes(hv-.010,u)*ap*.9,ST);ink((1-ss(.0007,.0019,np.abs(hv-.026)))*ap*.6,(176,146,118));ink((1-ss(.0007,.0019,np.abs(hv-.088)))*ap*.6,(176,146,118))
def leaf(px,py,cx,cy,a,ln,wd):
    # a leaf from (cx,cy) in direction a: 1 inside
    dx,dy=px-cx,py-cy;t=dx*np.cos(a)+dy*np.sin(a);v=-dx*np.sin(a)+dy*np.cos(a);q=np.clip(t/ln,0,1);h=wd*np.sin(np.pi*q**.8)**.9;return (1-ss(-.0006,.0006,np.abs(v)-h))*(t>0)*(t<ln)*(1-.45*(1-ss(.0001,.0007,np.abs(v)))*(q<.85))
per=.078;uu=(u/per)%1*per-per/2;m=ap&(hv>.024)&(hv<.090);k=np.zeros(len(X));pt=(uu[m],hv[m]-.057);q=np.zeros(m.sum())
for a in(90,30,150,-30,-150,-90):q=np.maximum(q,leaf(*pt,.0,.0,np.radians(a),.021,.0042))
q=np.maximum(q,1-ss(.0016,.0026,np.hypot(np.abs(pt[0])-per/2,pt[1])));k[m]=q;GO=np.array([198,172,130.]);C=C*(1-.75*k[:,None])+GO*.75*k[:,None]
# the hem of the skirt
VS=VI&(y<.42)&~arm;pz=pickle.load(open('w/herbalist-l3.pkl','rb'));E=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1);skb=VS&(np.hypot(x,z)>.12);bh=np.round((az+np.pi)/.05).astype(int);hm=np.full(130,9.);np.minimum.at(hm,bh[skb],y[skb]);hm=np.where(hm>5,np.median(hm[hm<5]),hm);hs=y-np.interp((az+np.pi)/.05,np.arange(130),cv2.GaussianBlur(hm.astype('f4')[None],(0,0),1.)[0]);k=dashes(hs-.018,az*.33,step=.012)*skb*.6;C=C*(1-k[:,None])+np.array(SV,float)*k[:,None]*.86+k[:,None]*0
# ---- things with a face of their own: drawn flat, laid on where they belong
def disc(c,n,r,up=(0,1,0)):
    c,n=np.array(c,float),np.array(n,float);n/=np.linalg.norm(n);up=np.array(up,float);v=up-up@n*n;v/=np.linalg.norm(v);h=np.cross(v,n);d=X-c;m=(np.linalg.norm(d,axis=1)<r)&((N@n)>.05);return m,(d@h)[m],(d@v)[m]
def put(m,a,col):a=np.clip(a,0,1)[:,None];C[m]=C[m]*(1-a)+np.asarray(col,float)*a
near_=lambda q,sel:(lambda i:(X[i],N[i]))(np.flatnonzero(sel)[cKDTree(X[sel]).query(q)[1]])
GOLD,GDK,GLI=(186,143,84),(112,78,50),(226,194,134)
def button(c,n,r):
    m,u_,v_=disc(c,n,r*2.4);d=np.hypot(u_,v_);put(m,(1-ss(r*1.0,r*2.0,np.hypot(u_-r*.2,v_+r*.35)))*.35,(150,122,104));put(m,1-ss(r*.93,r*1.10,d),GDK);put(m,1-ss(r*.70,r*.84,d),GOLD);put(m,(1-ss(r*.20,r*.42,np.hypot(u_+r*.25,v_-r*.28)))*.9,GLI)
def flower(c,n,r):
    m,u_,v_=disc(c,n,r*1.6);q=lambda g:np.min([np.hypot(u_-a*r*.46,v_-b*r*.46)-r*.40*g for a,b in((1,0),(-1,0),(0,1),(0,-1))],0);put(m,1-ss(-.0003,.0006,q(1.18)),GDK);put(m,1-ss(-.0003,.0005,q(.86)),GOLD);put(m,1-ss(r*.13,r*.2,np.hypot(u_,v_)),GDK);put(m,(1-ss(r*.1,r*.2,np.hypot(u_+r*.1,v_-r*.5)))*.8,GLI)
def near2(a,b,sel):i=np.flatnonzero(sel&(np.hypot(x-a,y-b)<.012));i=i[np.argmin(np.hypot(x[i]-a,y[i]-b)-.05*z[i])];return X[i].copy(),N[i].copy()
fc,fn=near2(-.104,1.419,WH&(z>.05));print('button of the bib',fc.round(3));flower(fc,fn,.0135)
# the tab under it: its edge, stitched
m=WH&(np.abs(x+.103)<.034)&(y>1.385)&(y<1.45)&(z>.05);tb=np.maximum(np.abs(x+.103)-.0235,1.394-y);k=np.zeros(len(X));k[m]=((1-ss(.0004,.0013,np.abs(tb[m])))*(y[m]<1.447))*.75;ink(k,(140,110,92));k[:]=0;k[m]=(dashes(tb[m]+.0055,np.where(np.abs(x[m]+.103)>.015,y[m],x[m]))*(y[m]<1.445))*.8;ink(k,ST)
# the collar: its strip with two buttons, the edges of its wings, a stitched rim
cl=collar&(z>.02);strip=cl&(np.abs(x)<.0105)&(y<1.512);ink((1-ss(.0003,.0012,np.abs(np.abs(x)-.0100)))*(cl&(y<1.512)&(y>1.436))*.7,(142,112,94))
for q in(1.4915,1.4590):c,n=near2(-.0004,q,cl);c[0]=0;n[0]=0;button(c,n,.0052)
def seg(p,a,b):a,b=np.array(a,float),np.array(b,float);v=p-a;t=np.clip(v@(b-a)/((b-a)@(b-a)),0,1);return np.linalg.norm(v-t[:,None]*(b-a),axis=1)
q=np.minimum(seg(X[:,:2],(-.0115,1.508),(-.030,1.487)),seg(X[:,:2],(-.030,1.487),(-.046,1.464)));ink((1-ss(.0004,.0014,q))*cl*.7,(142,112,94));ink(dashes(q-.0052,y)*cl*(y<1.503)*(x<-.0155)*.8,ST)
ink((1-ss(.0004,.0016,np.abs(y-(1.5255-.05*(z-.06)))))*collar*(np.hypot(x,z)>0)*(np.abs(np.arctan2(x,z-.045))>.55)*.5,(160,130,112))
# cuffs: the rim at both ends, a seam down the outside, three buttons beside it
k=cuff;ink(dashes(s-(s0+.0085),ph*.040)*k*.9,ST);ink(dashes(s-(s1-.0085),ph*.034)*k*.9,ST);ps=.55;rr=np.linalg.norm(rel-(s[:,None]*fo),axis=1);dl=(ph-ps)*rr;ink((1-ss(.0004,.0013,np.abs(dl)))*k*.75,(140,110,92));ink(dashes(dl+.0062,s)*k*.8,ST)
for f in(.36,.60,.84):
    q=a1+fo*(s0+(s1-s0)*f);dr=e1*np.cos(ps+.20)+e2*np.sin(ps+.20);c,n=near_(q+dr*.040,cuff);button(c,n,.0050)
# the sprig on the sleeve: a stem with leaves in pairs, as in the portrait
c,n=near2(-.258,1.335,VI&(z>-.03));n=n*.55+np.array([-.42,.12,.88])*.45;m,u_,v_=disc(c,n,.12,up=-(a1-a0));u_=u_/1.28;v_=v_/1.28;k=np.zeros(m.sum());cv=lambda t:.012*np.sin(t*18);st=np.abs(u_-cv(v_));k=np.maximum(k,(1-ss(.0006,.0016,st))*(v_>-.052)*(v_<.046))
for i,t in enumerate(np.linspace(-.034,.030,5)):
    l=.030-.0032*i
    for sg in(1,-1):k=np.maximum(k,leaf(u_,v_,cv(t),t,np.radians(90-sg*(56-4*i)),l,.0058-.0004*i))
k=np.maximum(k,leaf(u_,v_,cv(.044),.044,np.radians(90),.026,.0056));put(m,k*.9,(204,188,160));print('sprig at',c.round(3))
# belt: stitched along both edges, holes, the buckle
yl,yh=np.load('w/herbalist-belt.npy').astype(float);fb=BE&(np.abs(x)<.05)&(z>0);by0,by1=np.median(yl[fb]),np.median(yh[fb]);print('belt %.3f..%.3f'%(by0,by1));bd=np.minimum(y-yl,yh-y);BB=(y>by0-.010)&(y<by1+.010)&(np.hypot(x,z)<.30)&~arm&(BE|((np.abs(x)<.05)&(z>0)));k=dashes(bd-.0055,az*.16,step=.0085)*BE*.85;C=C*(1-k[:,None])+np.array([176,134,100.])*k[:,None]
for q in(-.078,-.105,-.052):
    c,n=near_([q,(by0+by1)/2,.16],BE&(z>.05));m,u_,v_=disc(c,n,.008);put(m,1-ss(.0020,.0030,np.hypot(u_,v_)),(66,42,34))
m=BB&(np.abs(x)<.045)&(z>.05);u_,v_=x[m],y[m]-(by0+by1)/2;fz=ss(.35,.6,N[m][:,2]);hw,hh=.030,(by1-by0)/2+.0040;box=lambda a,b,r:np.hypot(np.maximum(np.abs(u_)-a+r,0),np.maximum(np.abs(v_)-b+r,0))-r+np.minimum(np.maximum(np.abs(u_)-a+r,np.abs(v_)-b+r),0)
O_=1-ss(0,.0010,box(hw+.0014,hh+.0014,.007));I_=1-ss(-.0004,.0006,box(hw-.0068,hh-.0068,.003));put(m,O_,GDK);put(m,O_*(1-ss(-.0016,-.0004,box(hw+.0014,hh+.0014,.007))),GOLD);put(m,O_*(1-I_)*ss(.000,.010,v_+u_*.35)*.4*(1-ss(-.0016,-.0004,box(hw+.0014,hh+.0014,.007))),GLI);put(m,I_,(98,66,50));put(m,(1-ss(.0020,.0028,np.abs(v_)))*(u_>-.002)*(u_<hw-.0072),GDK);put(m,(1-ss(.0009,.0016,np.abs(v_)))*(u_>-.001)*(u_<hw-.0072),GOLD)
# the pocket: its rim, a turned edge at the top, a little star of leaves
A0,B0,A1,B1=np.array([.085,1.0247]),np.array([.207,1.017]),np.array([.101,.865]),np.array([.218,.873]);pk=WH&(z>.12)&(x>.075)&(x<.23)&(y>.855)&(y<1.03)&(N[:,2]>.45);p2=X[:,:2];dl_=np.full(len(X),9.);dl_[pk]=np.min([seg(p2[pk],A0,A1),seg(p2[pk],B0,B1),seg(p2[pk],A1,B1)],0);ink(dashes(dl_-.0095,np.where(y<.885,x,y))*pk*.85,ST);tp=np.interp(x,[.085,.207],[1.0247,1.017]);ink(dashes(y-(tp-.030),x)*pk*.85,ST);ink((1-ss(.0004,.0014,np.abs(y-(tp-.034))))*pk*.5,(150,120,102))
c,n=near_([.150,.945,.30],pk);m,u_,v_=disc(c,n,.03);k=np.zeros(m.sum())
for a in range(0,360,45):k=np.maximum(k,leaf(u_,v_,0,0,np.radians(a+22.5*0),.0165 if a%90==0 else .0125,.0026))
put(m,k*.85,GO);# the bow: a shade deeper than the dress, creases from the knot outwards, its edges a line
rb=pickle.load(open('w/herbalist-rb.pkl','rb'))['bow'];q=X[BW]-rb['kn'];c=np.tile(np.array([128,103,134.]),(BW.sum(),1));do,ds,dd_=q@rb['out'],q@rb['side'],q@rb['down'];di=np.linalg.norm(q,axis=1);an=np.arctan2(dd_,ds);n1=noise1(an,.16,71)*.6+noise1(an,.07,72)*.4;a=ss(.50,.62,n1)*(1-ss(.012,.046,di))*(di>.009);b=ss(.02,.12,d7[BW]);c=c*(1-np.maximum(a,b)[:,None]*(1-np.array([.68,.64,.72])));k=ss(.86,.95,noise1(an,.21,75))*ss(.02,.035,di)*(1-a)*.6;c=c*(1+.12*k[:,None]);C[BW]=c
tick('drawn')
out=np.zeros((T,T,3),'f4');out[hit]=C.clip(0,255)
from scipy.ndimage import distance_transform_edt as edt
d_,ii=edt(~hit,return_indices=True);rim=(~hit)&(d_<9);out[rim]=out[ii[0][rim],ii[1][rim]];out[~hit&~rim]=C[VI].mean(0);cv2.imwrite('w/herbalist-p3.png',out[...,::-1].round().astype('u1'))
if '--look' in sys.argv:
    q=M;Fm=q['F'][mir][:,[0,2,1]];x_=M_();x_.P=np.r_[q['P'],q['P']*[-1,1,1]];x_.N=np.r_[q['N'],q['N']*[-1,1,1]];x_.U=np.r_[q['U'],q['U']];x_.F=np.r_[q['F'],Fm+len(q['P'])];x_.tex=cv2.imread('w/herbalist-p3.png')
    grid([[view([x_],v,p,s_,a,900,light=.0,back=.35) for v,p,s_,a in((0,0,.62,(0,1.33,0)),(40,0,.62,(.06,1.33,0)),(75,0,.62,(.0,1.3,0)))],[view([x_],v,p,s_,a,900,light=.0,back=.35) for v,p,s_,a in((0,0,1.45,(0,.78,0)),(50,0,1.45,(0,.78,0)),(180,0,1.45,(0,.78,0)))]],'/home/claude/agents/jenabody/paint.jpg')
