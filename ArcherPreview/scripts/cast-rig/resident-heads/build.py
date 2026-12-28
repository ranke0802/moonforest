# build.py NAME : w/NAME-net.pkl -> the head sewn to the shoulders, with its picture and the hold of the joints (w/NAME-full.pkl, w/NAME-head.png). Nothing is thinned here (thin.py).
from base import *
from cast import person,CAST
import pickle,triangle
from scipy.sparse import coo_matrix,diags,csr_matrix;from scipy.sparse.linalg import spsolve
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
who=sys.argv[1];O=HERE+'/w/'+who;d=pickle.load(open(O+'-net.pkl','rb'));C={**d['C'],**({} if d['C'].get('stand_in') else CAST[who])};S,at,V,N,U,F,raw,ring,rims,BF=(d[k] for k in('S','at','V','N','U','F','raw','ring','rims','BF'));B=part(C['dump'],0);B.__dict__.update(d.get('body',{}));H=Head(C['head']);T=2048
pic=H.tex if H.tex.shape[0]<=T else cv2.resize(H.tex,(T,T),interpolation=cv2.INTER_AREA);T=pic.shape[0];del H
# one step of colour over the whole of it, so that her face and her arms are of one skin
if C.get('tone',True):
    a_=tones(B)[:,0][:,::-1];ar=np.isin(np.array([x.replace('mixamorig:','') for x in B.names],object)[B.J[B.F[:,0],B.W[B.F[:,0]].argmax(1)]],['LeftForeArm','RightForeArm','LeftHand','RightHand'])&(a_[:,0]-a_[:,2]>60);f_=samp(pic,U)[:,::-1].astype(float);r_=raw;nw=C['new'];h_=nw['eye']-nw['chin'];fc_=(np.abs(r_[:,0]-nw['mid'])<.45*h_)&(r_[:,1]>nw['chin']+.1*h_)&(r_[:,1]<nw['eye']-.15*h_)&(r_[:,2]>nw['front']-.6*h_)&(f_[:,0]-f_[:,2]>55)&(f_@LUM[::-1]>125);A0,B0=np.median(a_[ar],0),np.median(f_[fc_],0);gain=A0*C.get('lift',1.)/B0;print('skin of arms (R,G,B)',A0.round(),'of the new face',B0.round(),'whole picture times',gain.round(3));pf=pic.astype(float);_,Qs,Bs=ras(np.c_[U*T,np.zeros(len(U))],F,T,T);ps=(raw[F[np.maximum(Qs,0)]]*Bs[...,None]).sum(-2);eye=np.zeros((T,T),'f4')
    X_=ps*S+at;pt=(X_[...,:2]*1000).astype('f4');fr_=ps[...,2]>nw['front']-.8*h_
    for o_ in C.get('openings',[]):
        o_=np.array(o_,'f4');lo_,hi_=o_.min(0)-2,o_.max(0)+2;g_=np.argwhere(fr_&(pt>lo_).all(-1)&(pt<hi_).all(-1));eye[g_[:,0],g_[:,1]]=np.maximum(eye[g_[:,0],g_[:,1]],[ss(-.5,.35,cv2.pointPolygonTest(o_[:,None],(float(q[0]),float(q[1])),True)) for q in pt[g_[:,0],g_[:,1]]])
    sat=(1-eye)[...,None]*ss(.10,.30,(pf[...,2]-pf[...,0])/np.maximum(pf[...,2],1))[...,None];pic=(pf*(gain[::-1]*sat+1*(1-sat))).clip(0,255).round().astype('u1')
J=len(B.names);HD,NK=B.names.index('mixamorig:Head'),(B.names.index('mixamorig:Neck') if 'mixamorig:Neck' in B.names else -1);WB=np.zeros((len(B.P),J));np.add.at(WB,(np.repeat(np.arange(len(B.P)),4),B.J.ravel()),B.W.ravel())
for nm in[q for q in('mixamorig:HeadTop_End','headfront') if q in B.names]:WB[:,HD]+=WB[:,B.names.index(nm)];WB[:,B.names.index(nm)]=0
if os.path.exists(O+'-hair.npz') and '--plain-hair' not in sys.argv:
    hz=np.load(O+'-hair.npz');assert hz['m'].shape[0]==T;ma=cv2.GaussianBlur(hz['m'].astype('f4'),(0,0),.6)*hz['m'];ho=hz['c'][...,::-1].astype(float);pic=(pic*(1-ma[...,None])+ho*ma[...,None])
    # past the edge of each island the hair goes on for a few texels, or the smaller pictures of the mipmap bleed
    un=cv2.dilate(hz['m'].astype('u1'),np.ones((9,9)))>0;_,Qa,_=ras(np.c_[U*T,np.zeros(len(U))],F,T,T);un&=(Qa<0);wb=cv2.GaussianBlur(hz['m'].astype('f4'),(0,0),2.5);pic=np.where(un[...,None],cv2.GaussianBlur(ho.astype('f4')*hz['m'][...,None],(0,0),2.5)/np.maximum(wb,1e-4)[...,None],pic).clip(0,255).round().astype('u1')
# a dark smear of the generator on plain skin (named one by one): the skin round it goes on over it
for at_,rad in C.get('spots',[]):
    fsel=F[(np.abs((raw[F].mean(1)-at_)/rad)<1).all(1)];_,Qs,_=ras(np.c_[U*T,np.zeros(len(U))],fsel,T,T);on=Qs>=0;l_=pic@LUM;med=np.median(l_[on]);rb_=pic[...,2].astype(float)-pic[...,0];bad=on&(l_<med-9);bad=cv2.dilate(cv2.morphologyEx(bad.astype('u1'),cv2.MORPH_CLOSE,np.ones((5,5))),np.ones((9,9)))>0;good=on&~bad;w0=good.astype('f4');acc=np.zeros(pic.shape,'f4');hv=np.zeros((T,T),'f4')
    for sg in(4,10,25,60):
        w1=cv2.GaussianBlur(w0,(0,0),sg);v1=cv2.GaussianBlur(pic.astype('f4')*w0[...,None],(0,0),sg)/np.maximum(w1,1e-5)[...,None];k1=np.clip(w1*8,0,1)*(1-hv);acc+=v1*k1[...,None];hv+=k1
    mk=np.clip(cv2.GaussianBlur(bad.astype('f4'),(0,0),1.5)*1.6,0,1)*np.clip(hv*4,0,1);pic=(pic*(1-mk[...,None])+acc/np.maximum(hv,1e-4)[...,None]*mk[...,None]).clip(0,255).round().astype('u1');print('smear: texels',int((bad&on).sum()),'of',int(on.sum()))
# the eyes as dark as the drawing has them (user's main, 2026-12-28: beside the old heads they looked faint): the lash line over them, the iris and its pupil; what shines in them stays
if os.path.exists(O+'-eyes.json') and C.get('eyeink',1):
    ej=json.load(open(O+'-eyes.json'));_,Ql,Bl=ras(np.c_[U*T,np.zeros(len(U))],F,T,T);pl=(raw[F[np.maximum(Ql,0)]]*Bl[...,None]).sum(-2);x_,y_=pl[...,0],pl[...,1];nn=(N[F[np.maximum(Ql,0)]]*Bl[...,None]).sum(-2)
    from scipy.interpolate import PchipInterpolator as Pc_
    for q,ic in zip(ej['eyes'],ej['iris']):
        up,lo=np.array(q['up']),np.array(q['low']);on=(Ql>=0)&(pl[...,2]>C['new']['front']-.13)&(nn[...,2]>.1)&(x_>up[0,0])&(x_<up[-1,0])&(np.abs(y_-ic[1])<.05);X_,Y_=x_[on],y_[on];t_=(X_-up[0,0])/(up[-1,0]-up[0,0]);t_=t_ if abs(up[0,0])>abs(up[-1,0]) else 1-t_;Tu,Tl=Pc_(*up.T)(X_),Pc_(*lo.T)(X_)   # t_: 0 at the outer corner
        th=.0105*np.interp(t_,[0,.12,.4,.75,1],[.35,.9,1.,.75,.3]);lash=ss(-.0012,.0004,Tu-Y_)*(1-ss(-.0012,.0008,(Tu-th)-Y_));c_=pic[on].astype(float);L_=c_@LUM;c_=c_*(1-lash[:,None]*.93)+np.array([20,24,40.])*lash[:,None]*.93
        ry=ej['r'][1]/1000/S;rx=ej['r'][0]/1000/S;d_=np.hypot((X_-ic[0])/rx,(Y_-ic[1])/ry);ins=ss(-.0004,.0006,Tu-th-Y_)*ss(-.0004,.0006,Y_-Tl)*(1-ss(.94,1.06,d_));spark=ss(165,205,L_);top=ss(-.9,.9,(Y_-ic[1])/ry);k_=ins*(1-spark);c_=c_*(1-k_[:,None]*(.16+.22*top+.24*ss(.72,.95,d_))[:,None]);pu=k_*(1-ss(.36,.48,d_));c_=c_*(1-pu[:,None]*.85)+np.array([14,16,26.])*pu[:,None]*.85;pic[on]=c_.clip(0,255).round().astype('u1')
# the line of a shut mouth, where the generator left it too faint to be seen from two metres: (corner, middle, corner) x,y of its own units, half its width, colour R,G,B
if 'line' in C:
    from scipy.interpolate import PchipInterpolator
    q_,w_l,c_l=C['line'];q_=np.array(q_,float);_,Ql,Bl=ras(np.c_[U*T,np.zeros(len(U))],F,T,T);pl=(raw[F[np.maximum(Ql,0)]]*Bl[...,None]).sum(-2);x_,y_=pl[...,0],pl[...,1];on=(Ql>=0)&(pl[...,2]>C['new']['front']-.12)&(x_>q_[0,0]-.01)&(x_<q_[-1,0]+.01)&(np.abs(y_-q_[:,1].mean())<.02);u_=(x_[on]-q_[0,0])/(q_[-1,0]-q_[0,0]);w_=w_l*np.clip(4*u_*(1-u_),0,1)**.35*(1-.25*np.exp(-((u_-.5)/.12)**2));d_=np.abs(y_[on]-PchipInterpolator(q_[:,0],q_[:,1])(np.clip(x_[on],q_[0,0],q_[-1,0])));a_l=(1-ss(w_*.55,w_*1.25+1e-6,d_))*(w_>1e-5);pic[on]=(pic[on]*(1-a_l[:,None]*.92)+np.array(c_l[::-1],float)*a_l[:,None]*.92).clip(0,255).round().astype('u1');print('mouth line on',int((a_l>.5).sum()),'texels')
# ---- a flat map of the neck and the shoulders round it: the angle, and how far down and out
cx,cz=C['axis'];top=V[ring][:,1].max()+.03
def flat(p):
    r=np.hypot(p[:,0]-cx,p[:,2]-cz);a=np.arctan2(p[:,2]-cz,p[:,0]-cx);R=r+(top-p[:,1]);return np.stack([R*np.cos(a),R*np.sin(a)],1)
rim=np.concatenate(rims);PB=B.P[rim].astype(float);PA=V[ring];n,m=len(ring),len(rim);seg=[];k=0
for L in [ring]+rims:q=len(L);seg+=[(k+i,k+(i+1)%q) for i in range(q)];k+=q
X0=np.concatenate([flat(PA),flat(PB)]);hole=[[0.,0.]]
# (beyond the rim nothing is filled: the outside of the outer edge and the inside of the ring are holes of the plan)
gap=C.get('gap',.0085);tri=triangle.triangulate(dict(vertices=X0,segments=np.array(seg),holes=np.array(hole)),'pYYa%.8fq'%(gap*gap*.5));X=tri['vertices'];TF=tri['triangles'];ni=len(X)-len(X0);assert np.allclose(X[:len(X0)],X0),'corners were added on the edge'
# ---- the skin over the gap goes on from both sides: places known on either side of it, a thin plate between
c0=np.median(tones(B),1)[:,::-1];sk=(c0[:,0]-c0[:,2]>66)&(c0@LUM[::-1]>140);cl=C['cloth'](c0);mB=np.zeros(len(B.F),bool);use=np.zeros(len(B.F),bool)
key={tuple(q) for q in BF.tolist()};keep=np.array([tuple(q) in key for q in B.F.tolist()]);Q=B.P[B.F].astype(float);near=cKDTree(PB).query(Q.mean(1))[0]<C.get('reach',.028);fb=keep&near&(sk|cl);vb=np.unique(B.F[fb]);vb=np.setdiff1d(vb,rim)
colN=samp(pic,U)[:,::-1];skin=lambda c:(c[:,0]-c[:,2]>55)&(c@LUM[::-1]>125);dA=cKDTree(PA).query(V)[0];va=np.flatnonzero((dA<C.get("lead",.006))&(dA>1e-5)&skin(colN)&(V[:,1]<top+.02)&(np.hypot(V[:,0]-cx,V[:,2]-cz)<np.hypot(PA[:,0]-cx,PA[:,2]-cz).max()+.004))
K3=np.concatenate([PA,PB,B.P[vb],V[va]]).astype(float);k2=flat(K3);_,fi=np.unique(np.round(k2*2000).astype(int),axis=0,return_index=True);fi=fi[np.argsort(fi)][:900];rb=RBFInterpolator(k2[fi],K3[fi],kernel='thin_plate_spline',smoothing=1e-7);G=np.concatenate([PA,PB,rb(X[len(X0):])]) if ni else np.concatenate([PA,PB])
fn=np.cross(G[TF[:,1]]-G[TF[:,0]],G[TF[:,2]]-G[TF[:,0]]);out=((G[TF].mean(1)-[cx,1.46+C.get('up',0),cz])*fn).sum(1)
if (out<0).mean()>.5:TF=TF[:,::-1];fn=-fn
gn=np.zeros_like(G);np.add.at(gn,TF.ravel(),np.repeat(fn,3,0))
_,iv=weld(B.P);nb=np.zeros((iv.max()+1,3));np.add.at(nb,iv[BF].ravel(),B.N[BF].reshape(-1,3).astype(float));nB=nb[iv[rim]];gn[:n]=N[ring];gn[n:n+m]=nB;gn/=np.linalg.norm(gn,axis=1,keepdims=True)+1e-12
print('sewn: corners',len(G),'triangles',len(TF),'longest side mm',round(1000*max(np.linalg.norm(G[TF[:,a]]-G[TF[:,b]],axis=1).max() for a,b in((0,1),(1,2),(2,0))),1),'| radius of the new neck mm',(np.hypot(PA[:,0]-cx,PA[:,2]-cz)*1000).min().round(),(np.hypot(PA[:,0]-cx,PA[:,2]-cz)*1000).max().round())
# ---- its picture: skin from one side to the other, cloth where the shirt goes on; into a free place of the sheet
used=np.zeros((T,T),'u1')
_,Qu,_=ras(np.c_[U*T,np.zeros(len(U))],F,T,T);used=(Qu>=0).astype('u1');fr=np.pad(1-used,1);dt=cv2.distanceTransform(fr,cv2.DIST_C,3)[1:-1,1:-1];oy,ox=np.unravel_index(dt.argmax(),dt.shape);half=int(dt.max())-3;lo,hi=X.min(0),X.max(0);px=min(2*half-6,C.get('patch',220));k_=(px-6)/(hi-lo).max();x0,y0=ox-px//2,oy-px//2;uvG=((X-lo)*k_+3+[x0,y0])/T
print('free square in the picture',2*half,'px, taken',px,'at',x0,y0,'| %.2f mm a texel'%(1000/k_));assert px>40,'no room for the seam in the picture'
gy,gx=np.mgrid[0:px,0:px];Y2=np.stack([(gx+.5-3)/k_+lo[0],(gy+.5-3)/k_+lo[1]],-1).reshape(-1,2)
fs=np.flatnonzero(fb&sk);fc=np.flatnonzero(fb&cl);bs=flat(Q[fs].mean(1));bc=flat(Q[fc].mean(1));toneB=c0[fs];toneA=colN[va].astype(float);ta=np.median(toneA,0);tb=np.median(toneB,0);print('skin (R,G,B): new neck',ta.round(),'old body',tb.round(),'step %.1f'%np.abs(ta-tb).max())
def smooth_field(p,v,q,h=.012):
    t=cKDTree(p);dd,i=t.query(q,k=min(24,len(p)));w=np.exp(-((dd-dd[:,:1])/h)**2)/(dd+.002);w/=w.sum(1,keepdims=True);return (v[i]*w[...,None]).sum(1)
# (the neck of the new head goes over into the tone of the body from the jaw down, half of the way at the cut; the sewn skin takes the rest. The face is not touched.)
f,ii=weld(np.concatenate([V,G]),1e-6);K=len(f);Va=np.concatenate([V,G]);first=len(V);Fa=np.concatenate([F,TF+first]);Fw=ii[Fa];Fw=Fw[(Fw[:,0]!=Fw[:,1])&(Fw[:,1]!=Fw[:,2])&(Fw[:,2]!=Fw[:,0])];e=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]);w=1/np.maximum(np.linalg.norm(Va[f][e[:,0]]-Va[f][e[:,1]],axis=1),2e-4);A=coo_matrix((np.r_[w,w],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(K,K)).tocsr()
r=(Va[f]-at)/S;rows=np.array(C['neck']);cN=samp(pic,np.concatenate([U,uvG])[f])[:,::-1].astype(float);far=np.interp(r[:,1],rows[:,0],rows[:,1]);wide=np.interp(r[:,1],rows[:,0],rows[:,2]);free=skin(cN)&(r[:,1]<rows[-1,0])&(r[:,2]<far)&(np.abs(r[:,0])<wide);free[ii[first:]]=1;fixed0=np.zeros(K,bool);fixed0[ii[first+n:first+n+m]]=1;free&=~fixed0
Lp=diags(np.asarray(A.sum(1)).ravel())-A;t=np.where(fixed0,0.,1.);ix=np.flatnonzero(free);t[ix]=spsolve(Lp[ix][:,ix].tocsc()+1e-9*diags(np.ones(len(ix))).tocsc(),-Lp[ix][:,np.flatnonzero(~free)]@t[~free]);t=ss(0,1,t)*.5+t*.5
toneR=np.median(np.stack([samp(pic,U[ring]+np.array(o)/T)[:,::-1] for o in((0,0),(3,0),(-3,0),(0,3),(0,-3))]),0).astype(float);toneR=np.where(skin(toneR)[:,None],toneR,ta)
end=(1-t[ii[ring]]).mean();g=np.clip((1-t[ii])/max(end,.05),0,1);g[first:]=0;neckF=Fa[(g[Fa].max(1)>.002)&(Fa.max(1)<first)];ratio=1+(tb/np.median(toneR,0)-1)*C.get('grade',.5)
_,Qg,bb=ras(np.c_[U*T,np.zeros(len(U))],neckF,T,T);h=Qg>=0;gm=np.zeros((T,T),'f4');gm[h]=(g[neckF[Qg[h]]]*bb[h]).sum(-1);mk=(cv2.dilate(h.astype('u1'),np.ones((5,5)))>0)&((used==0)|h);gm=np.where(h,gm,cv2.dilate(gm,np.ones((5,5))))*mk;kt=np.clip(gm*1.3,0,1)[...,None]*C.get('evenneck',.85);pic=(pic*(1+(ratio[::-1]-1)*gm[...,None]));pic=(pic*(1-kt)+(ta*(1+(ratio-1)*.8))[::-1]*kt).clip(0,255).round().astype('u1')
# known at the edges: the ring as it is now, the rim as the body is painted there
inn=[];own={}
for q in BF:
    for a_ in q:own.setdefault(a_,q)
for v in rim:q=own[v];inn.append(samp(B.tex,(B.U[q].mean(0)*.35+B.U[v]*.65)[None])[0,::-1])
inn=np.array(inn,float);isk=(inn[:,0]-inn[:,2]>66)&(inn@LUM[::-1]>140);icl=C['cloth'](inn);Lk=np.concatenate([flat(PA),flat(PB)[isk]]);vk=np.concatenate([toneR*ratio,inn[isk]]);_,u1=np.unique(np.round(Lk*1000).astype(int),axis=0,return_index=True);im=RBFInterpolator(Lk[u1],vk[u1],kernel='linear',smoothing=2e-3,neighbors=80)(Y2)
if len(fc)>3:
    cc_=smooth_field(np.concatenate([bc,flat(PB)[icl]]),np.concatenate([c0[fc],inn[icl]]),Y2);qq=np.concatenate([bs,bc,flat(PB)[isk],flat(PB)[icl],flat(PA)]);vv=np.r_[np.ones(len(bs)),-np.ones(len(bc)),np.ones(isk.sum()),-np.ones(icl.sum()),np.ones(n)];_,u1=np.unique(np.round(qq*1000).astype(int),axis=0,return_index=True);L=RBFInterpolator(qq[u1],vv[u1],kernel='linear',neighbors=60,smoothing=1e-3)(Y2);
    if 'hem' in C:y3=rb(Y2);L=np.where(y3[:,2]<-.045,(y3[:,1]-C['hem'])/.004,1.)
    if 'scarf' in C:   # a high collar or a scarf round the neck: skin only so far from the neck, then the cloth's inside, all round where the cloth is what the edge has
        y3=rb(Y2);Rp=flat(PA);tp=np.arctan2(Rp[:,1],Rp[:,0]);rp=np.hypot(*Rp.T);bi=np.linspace(-np.pi,np.pi,181);ws=np.exp(-((((bi[:,None]-tp+np.pi)%(2*np.pi))-np.pi)/.22)**2);ro=(ws*rp).sum(1)/ws.sum(1);dr=np.hypot(*Y2.T)-np.interp(np.arctan2(Y2[:,1],Y2[:,0]),bi,ro);ta_=np.degrees(np.abs(np.arctan2(y3[:,0]-cx,y3[:,2]-cz)));L=np.maximum((C['scarf'][1]-ta_)/20,(C['scarf'][0]-dr)/.004)
    a=ss(-.12,.12,L)[:,None];im=im*a+cc_*(1-a)
pic[y0:y0+px,x0:x0+px]=im.reshape(px,px,3)[...,::-1].clip(0,255).round()
# ---- all of it as one net
Vn=np.concatenate([V,G]);Nn=np.concatenate([N,gn]);Un=np.concatenate([U,uvG]);Fn=np.concatenate([F,TF+len(V)]);first=len(V);isrim=np.zeros(len(Vn),bool);isrim[first+n:first+n+m]=1
# ---- the hold: the skull all the head's; the neck from there to what holds the shoulders, by way of its own joint
rw=np.zeros((K,J));tr=cKDTree(B.P[rim]);dd,i=tr.query(Vn[f],k=min(6,m));wt=1/(dd+1e-6)**2;wt/=wt.sum(1,keepdims=True);rw=(WB[rim][i]*wt[...,None]).sum(1);W=rw*((1-t)**2 if NK>=0 else 1-t)[:,None];W[:,NK]+=2*t*(1-t) if NK>=0 else 0;W[:,HD]+=t**2 if NK>=0 else t   # (who has no joint in the neck goes straight from the chest to the head)
W[~free&~fixed0]=0;W[~free&~fixed0,HD]=1
for q in range(m):W[ii[first+n+q]]=WB[rim[q]]
Wn=W[ii];jn=np.argsort(-Wn,1)[:,:4];wn=np.take_along_axis(Wn,jn,1);wn/=wn.sum(1,keepdims=True);jn[wn==0]=0;print('neck that bends: corners',free.sum(),'head share at the cut',W[ii[ring]][:,HD].min().round(2),W[ii[ring]][:,HD].max().round(2))
cv2.imwrite(O+'-head.png',pic)
use=np.unique(BF);to=np.full(len(B.P),-1);to[use]=np.arange(len(use));jb=np.argsort(-WB[use],1)[:,:4];wb=np.take_along_axis(WB[use],jb,1);wb/=wb.sum(1,keepdims=True);jb[wb==0]=0
hu=np.unique(Fn);ht=np.full(len(Vn),-1);ht[hu]=np.arange(len(hu));cutoff=np.zeros(len(Vn),bool);cutoff[first:]=1
parts=dict(body=dict(P=B.P[use],N=B.N[use],U=B.U[use],J=jb,W=wb,F=to[BF]),head=dict(P=Vn[hu],N=Nn[hu],U=Un[hu],J=jn[hu],W=wn[hu],F=ht[Fn],rim=isrim[hu],seam=cutoff[hu],t=t[ii][hu],raw=((Vn-at)/S)[hu]))
rk={tuple(np.round(p*1e5).astype(int)) for p in B.P[rim].astype(float)};parts['body']['rim']=np.array([tuple(v) in rk for v in np.round(B.P[use].astype(float)*1e5).astype(int).tolist()])
pickle.dump(dict(parts=parts,names=B.names,C=d['C'],S=S,at=at),open(O+'-full.pkl','wb'));print({k:(len(p['P']),len(p['F'])) for k,p in parts.items()})
