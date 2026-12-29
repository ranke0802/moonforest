# lay3.py : the round body (w/herbalist-b3.pkl) on a sheet of its own, the collar opened, and for every texel where it lies and what it is: apron, dress, belt, skin, boots, herbs. -> w/herbalist-l3.npz / .pkl
from base import *
import pickle,xatlas
from thinlib import seen
from scipy.spatial import cKDTree
T=2048;d=pickle.load(open('w/herbalist-b3.pkl','rb'));P,N,Uo,W,mir,names=d['P'].copy(),d['N'].copy(),d['Uold'],d['W'],d['mirror'],d['names'];F=np.arange(len(P)).reshape(-1,3);rb=pickle.load(open('w/herbalist-rb.pkl','rb'))['bow'];q=rb['F'].ravel();nb=len(F);P=np.r_[P,rb['P'][q]];N=np.r_[N,rb['N'][q]];W=np.r_[W,rb['W'][q]];Uo=np.r_[Uo,np.zeros((len(q),2))];mir=np.r_[mir,np.zeros(len(rb['F']),bool)];F=np.arange(len(P)).reshape(-1,3)
# ---- normals of one place that are nearly alike become one: fewer corners, fewer islands, smoother light
_,w0=weld(P,2e-6);o_=np.argsort(w0,kind='stable');st_=np.searchsorted(w0[o_],np.arange(w0.max()+2));n0_=N.copy()
for a in range(w0.max()+1):
    i=o_[st_[a]:st_[a+1]];left=list(i)
    while left:
        s0=n0_[left].sum(0) if len(left)<9 else n0_[left[0]];s0=s0/(np.linalg.norm(s0)+1e-12);g=[k for k in left if n0_[k]@s0>.82] or [left[0]];v=n0_[g].sum(0);N[g]=v/(np.linalg.norm(v)+1e-12);gs=set(g);left=[k for k in left if k not in gs]
# ---- the collar: a little lower, and open in front as in the drawing: a cut three centimetres and a half wide at the top that ends above the buttons
zc=.045;r=np.hypot(P[:,0],P[:,2]-zc);col=(P[:,1]>1.505)&(r<.085);yb=1.528;k=col*ss(1.520,1.535,P[:,1]);P[:,1]=np.where(P[:,1]>yb,P[:,1]-(P[:,1]-yb)*.20*k,P[:,1]);ph=np.arctan2(P[:,0],P[:,2]-zc);h=ss(1.506,1.552,P[:,1])*.36;ab=np.abs(ph);old=.10*ss(1.515,1.555,P[:,1]);new=np.where(ab<1.25,h+(np.maximum(ab-old,0))*(1.25-h)/(1.25-old),ab);on=col&(P[:,2]>zc)&(ab>1e-4)&(P[:,1]>1.506);dph=np.where(on,(new-ab),0);dph=np.where((ab<1e-3),0,dph);a2=np.where(on,ab+dph,ab)*np.sign(ph+1e-12);P[:,0]=np.where(on,r*np.sin(a2),P[:,0]);P[:,2]=np.where(on,zc+r*np.cos(a2),P[:,2])
# ---- the sheet
f_,w=weld(P,2e-6);Pm=np.r_[P,(P.reshape(-1,3,3)[mir][:,[0,2,1]]).reshape(-1,3)*[-1,1,1]];vis=seen(Pm,np.arange(len(Pm)).reshape(-1,3),n=1100,yaws=20)[:len(F)];m=P[F].mean(1);dom=np.array(names,object)[W[F].sum(1).argmax(1)];hand=np.array(['Hand' in str(x) for x in dom])
from scipy.ndimage import label
isbow=np.arange(len(F))>=nb;fine=np.select([isbow,vis<2,hand,(m[:,1]>1.06)|mir,(m[:,1]>.80),(m[:,1]>.28)],[1.30,.22,1.25,1.30,1.05,.80],.55);lv=np.unique(fine);e=P[F];ar=np.linalg.norm(np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]),axis=1)/2;print('never seen',int((vis<2).sum()),'of',len(F))
key=np.concatenate([np.round(P/1e-6),np.round(N*400)],1).astype(np.int64);_,fi,vi=np.unique(key,axis=0,return_index=True,return_inverse=True);vi=vi.ravel()
tpu=T*np.sqrt(.74/(ar*fine**2).sum())
for _ in range(14):
    A=xatlas.Atlas();sets=[]
    for g in lv:t=vi[F[fine==g]];u=np.unique(t);to=np.full(len(fi),-1);to[u]=np.arange(len(u));sets.append((np.flatnonzero(fine==g),u));A.add_mesh((P[fi[u]]*g).astype('f4'),to[t].astype('u4'),N[fi[u]].astype('f4'))
    co=xatlas.ChartOptions();co.max_iterations=2;co.max_cost=6;po=xatlas.PackOptions();po.resolution=T;po.padding=5;po.texels_per_unit=tpu;po.bruteForce=False;po.create_image=False;po.rotate_charts=True;A.generate(co,po)
    if A.atlas_count==1 and A.width<=T and A.height<=T:break
    tpu*=.96
print('charts',A.chart_count,'filled %.2f'%A.utilization,'texels a metre',{float(g):round(tpu*g) for g in lv})
VV,UU,FN=[],[],np.zeros((len(F),3),int);base=0
for i,(ti,u) in enumerate(sets):vm,ix,uv=A[i];VV.append(fi[u[vm]]);UU.append(np.asarray(uv,float)*np.array([A.width,A.height])/T);FN[ti]=ix.astype(int)+base;base+=len(vm)
VV=np.concatenate(VV);UU=np.concatenate(UU)
_,Q,B=ras(np.c_[UU*T,np.zeros(len(UU))],FN,T,T);hit=Q>=0;tq=Q[hit];bq=B[hit].astype(float);f3=FN[tq];X=(P[VV][f3]*bq[...,None]).sum(1);NN=(N[VV][f3]*bq[...,None]).sum(1);NN/=np.linalg.norm(NN,axis=1,keepdims=True)
# the old picture at the same place: corners of the same triangle
P0=P[VV][FN];F0=P[F];perm=np.argmin(np.linalg.norm(P0[:,:,None]-F0[:,None,:],axis=-1),2);uo=Uo[F][np.arange(len(F))[:,None],perm];uo=(uo[tq]*bq[...,None]).sum(1);t0=cv2.imread('w/herbalist-body2.png');src=samp(t0,uo)[:,::-1].astype(float)
# ---- what it is. White or violet by the even colour round it (what was painted small, gold or grey, is gone in that)
wt,vi_=np.array([217,200,184.]),np.array([132,108,131.]);ax=wt-vi_;tt=np.clip(((src-vi_)@ax)/(ax@ax),-.2,1.2);l=src@LUM[::-1];x,y,z=X.T;tt=np.where((src[:,0]-src[:,2]>62)&(l>95)&(y>1.27),1.,tt);dmt=dom[tq];arm=np.isin(dmt.astype(str),['RightShoulder','RightArm','RightForeArm','RightHand'])|np.array(['Hand' in str(v) for v in dom])[tq]
herbT=(lambda c:(c[:,1]>c[:,2]+15)&(c[:,1]>c[:,0]-4)&(m[:,2]>.17)&(m[:,1]>.98)&~isbow)(samp(t0,Uo[F].mean(1))[:,::-1].astype(float));herb=herbT[tq];herb|=(y>1.004)&(z>.17)&(x>.07)&(x<.222)&(cKDTree(X[herb][::9]).query(X,distance_upper_bound=.009)[0]<.009)&~((src@LUM[::-1]>150)&(y<1.03))
brown=(src[:,0]-src[:,2]>38)&(l<135);belt=brown&(y>1.165)&(y<1.265);boot=(y<.33)&(brown|(np.hypot(np.abs(x)-.17,z)<.11)&(l<120)&(src[:,0]>src[:,2]+15));skin=hand[tq]&(src[:,0]-src[:,2]>52)&(l>165)
sub=np.random.default_rng(0).permutation(len(X))[:260000];tr=cKDTree(np.c_[X[sub],NN[sub]*.006])
def even(v,s,k=48):
    out=np.empty(len(X));vs=v[sub]
    for a in range(0,len(X),200000):dd,j=tr.query(np.c_[X[a:a+200000],NN[a:a+200000]*.006],k=k,workers=-1);q=np.exp(-(dd/s)**2)+1e-9;out[a:a+200000]=(vs[j]*q).sum(1)/q.sum(1)
    return out
ok=~(belt|boot|skin|herb);v=np.where(ok,tt,0.);wv=even(v,.010,90)/np.maximum(even(ok.astype(float),.010,90),1e-3);bv,ov,sv=even(belt*1.,.004),even(boot*1.,.005),even(skin*1.,.004)
lab=np.where(wv>.52,1,2);lab=np.where(bv>.5,3,lab);lab=np.where(ov>.5,5,lab);lab=np.where(sv>.5,4,lab);lab[herb]=6;lab[isbow[tq]]=2;lab[(lab==2)&(z>.10)&(np.abs(x)<.055)&(y>1.180)&(y<1.258)]=3;lab[(lab==2)&(np.abs(x)<.016)&(y>1.447)&(y<1.55)&(z>.05)]=1;lab[(lab==2)&(z>.17)&(x>.075)&(x<.222)&(y>.99)&(y<1.045)]=6
# the band of the belt: its two edges even all round
az=np.arctan2(x,z);bm=lab==3;nb_=72;bi=((az+np.pi)/(2*np.pi)*nb_).astype(int)%nb_;lo=np.full(nb_,np.nan);hi=lo.copy()
for q in range(nb_):
    v=y[bm&(bi==q)]
    if len(v)>30:lo[q],hi[q]=np.percentile(v,(4,96))
# (above the cut only the right side is there: the left has the same edges)
for q in range(nb_//2,nb_):lo[q],hi[q]=lo[nb_-1-q],hi[nb_-1-q]
def ring(v):
    ok=np.isfinite(v);i=np.arange(nb_);v=np.interp(i,i[ok],v[ok],period=nb_);v=np.median(np.stack([np.roll(v,k) for k in range(-3,4)]),0);v=np.convolve(np.r_[v[-6:],v,v[:6]],np.ones(7)/7,'same')[6:-6];f=(az+np.pi)/(2*np.pi)*nb_-.5;return np.interp(f,i,v,period=nb_)
lo_,hi_=ring(lo),ring(hi);body_=~arm&~isbow[tq]&(lab!=6)&(y>1.15)&(y<1.28)&(np.abs(x)<.150)&((NN[:,0]*x+NN[:,2]*z)>.15*np.hypot(x,z));inb=body_&(y>lo_-.0015)&(y<hi_+.0015);lab[inb]=3;off=body_&~inb&(lab==3);lab[off]=np.where(wv[off]>.5,1,2)
near_w=body_&(lab==2)&(z>.08)&(np.abs(x)<.095);lab[near_w]=1
# islands smaller than a coin take the cloth round them
from scipy.ndimage import label as lb3
for k in(1,2):
    i=np.flatnonzero(lab==k);v=np.floor((X[i]-X.min(0))/.004).astype(int);g=np.zeros(v.max(0)+3,bool);g[tuple(v.T)]=1;L_,n_=lb3(g,np.ones((3,3,3)));c=L_[tuple(v.T)];s_=np.bincount(c);fl=s_[c]<900;lab[i[fl]]=3-k;print('islands turned: texels',int(fl.sum()))
np.save('w/herbalist-belt.npy',np.stack([lo_,hi_]).astype('f4'))
print({k:int((lab==i).sum()) for i,k in enumerate(['','white','violet','belt','skin','boots','herbs']) if i})
np.savez('w/herbalist-l3.npz',hit=hit,X=X.astype('f4'),N=NN.astype('f4'),src=src.astype('f4'),lab=lab.astype('u1'),wv=wv.astype('f4'),arm=arm&~isbow[tq],bow=isbow[tq],tq=tq.astype('i4'))
pickle.dump(dict(P=P[VV],N=N[VV],U=UU,W=W[VV],F=FN,mirror=mir,names=names,vis=vis),open('w/herbalist-l3.pkl','wb'));print('corners',len(VV))
if '--look' in sys.argv:
    im=np.zeros((T,T,3),'u1');C=np.array([[0,0,0],[225,215,200],[150,120,160],[110,70,50],[245,205,175],[90,60,45],[90,130,70]],'u1');im[hit]=C[lab][:,::-1];x_=M_();x_.P,x_.N,x_.U,x_.F,x_.tex=P[VV],N[VV],UU,FN,im;cv2.imwrite('/home/claude/agents/jenabody/lab.jpg',np.concatenate([view([x_],v,p,s,a,800,light=.15,back=.4) for v,p,s,a in((0,0,.9,(-.05,1.2,0)),(-45,0,.9,(0,1.2,0)),(45,0,1.6,(0,.8,0)),(180,0,1.6,(0,.8,0)))],1))
