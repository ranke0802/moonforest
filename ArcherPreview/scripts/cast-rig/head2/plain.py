# plain.py who : the generated head exactly as it came (every corner, normal and paint its own), set on the present body by one scale and one shift. What is done:
# collar and cloak of the generated bust off (below the body's own collar), the neck led on down inside it, the old plait / under-collar joined, one colour curve for the whole picture.
# -> plain/<who>-head.npz (P N U F L src uv0) and plain/<who>-tex0.png (paint as generated), -tex.png (with the curve)
import sys,os,json,numpy as np,cv2,xatlas;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));_a=sys.argv;sys.argv=['x'];from flows import *;from hview import load,draw;sys.path.insert(0,'/home/claude/wt/heads/ArcherPreview/scripts/cast-rig');from facelayer import load as old_;sys.argv=_a
from scipy.ndimage import distance_transform_edt as edt;import scipy.sparse as sp;from scipy.sparse.csgraph import connected_components as cc
who=_a[1];N=2048;G='/home/claude/wt/out-heads'
SEAT={'e':('e-2',.31557,(-.0094,1.3246,.0091)),'j':('j-2',.31755,(-.0071,1.3812,.0283))}
g,s,t=SEAT[who];VAR=os.environ.get('VAR','');M=load(f'{G}/plain/j-2-fringe.glb' if VAR=='na' else f'{G}/gen/'+dict(e='e-final-shape',j='j-2')[who]+'.glb');M['T']=cv2.imread(f'{G}/gen/{who}-final-texture.png')
P=M['P'].astype(float)*s+np.array(t);Nr=M['N'].astype(float);UV=M['uv'].astype(float);I=M['i'];T=M['T'];n=len(I);c=P[I].mean(1)
uc=UV[I].mean(1);px=cv2.blur(T,(9,9))[(uc[:,1]*4095).astype(int),(uc[:,0]*4095).astype(int)][:,None];lab=cv2.cvtColor(px,cv2.COLOR_BGR2LAB)[:,0].astype(float);hsv=cv2.cvtColor(px,cv2.COLOR_BGR2HSV)[:,0].astype(float)
sk=(lab[:,1]-128+.8*(lab[:,2]-128)>19) if who=='e' else hsv[:,2]>165
# neighbours over the welded mesh
_,w_=np.unique(np.round(P,6),axis=0,return_inverse=True);w_=w_.ravel();Iw=w_[I];e=np.sort(np.r_[Iw[:,[0,1]],Iw[:,[1,2]],Iw[:,[2,0]]],1);tt=np.tile(np.arange(n),3);k=e[:,0]*(w_.max()+1)+e[:,1];o=np.argsort(k,kind='stable');k,tt=k[o],tt[o];q=k[1:]==k[:-1];a,b=tt[:-1][q],tt[1:][q];A=sp.coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),(n,n)).tocsr();dg=np.maximum(np.asarray(A.sum(1)).ravel(),1);ar=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1)
x=sk*2-1.
for _ in range(6):x=.5*x+.5*(A@x)/dg
S=x>0
def pieces(m):ix=np.flatnonzero(m);k,l=cc(A[ix][:,ix],False);return ix,l,np.bincount(l,ar[ix])
ix,l,w=pieces(S);S[:]=False;S[ix[w[l]>.03*w.max()]]=True;ix,l,w=pieces(~S);S[ix[w[l]<.004*w.max()]]=True
drop=np.zeros(n,bool);clip=np.zeros(n,bool);f=lambda q:np.ones(len(q))
if who=='e':
    S&=~((c[:,1]>1.55)|((c[:,2]<-.045)&(c[:,1]>1.42))|((np.hypot(c[:,0],c[:,2]+.012)>.095)&(c[:,2]<.04)));ear=(np.abs(c[:,0])>.045)&(np.abs(c[:,0])<.088)&(c[:,1]>1.425)&(c[:,1]<1.505)&(c[:,2]>-.030)&(c[:,2]<.03);neck=(np.hypot(c[:,0],c[:,2]+.012)<.056)&(c[:,1]<1.47);S&=~((c[:,2]<.012)&~ear&~neck);S&=~((np.abs(c[:,0])>.07)&(c[:,1]<1.425))
    Y0,SL,AX=1.3965,-.24,(0.,-.012);f=lambda q:q[:,1]-(Y0+SL*q[:,2]);r=np.hypot(c[:,0]-AX[0],c[:,2]-AX[1]);keep=(c[:,0]<-.040)&(c[:,2]>-.02)&(c[:,1]>1.340);under=f(c)<0
    near=S&(np.abs(f(c))<.02)&(r<.085);bn=((np.arctan2(c[:,0]-AX[0],c[:,2]-AX[1])+np.pi)/(2*np.pi)*36).astype(int)%36;rm=np.array([np.percentile(r[near&(bn==k)],12) if (near&(bn==k)).sum()>3 else np.nan for k in range(36)]);ok=np.isfinite(rm);rm=np.interp(np.arange(36),np.flatnonzero(ok),rm[ok],period=36);rm=np.array([np.median(np.take(rm,range(k-2,k+3),mode='wrap')) for k in range(36)])
    clip=S&(r<rm[bn]+.0045)
    # collar and cloak by their own cream colour (hair is greyer), smoothed over the mesh; hair and plait stay whole
    y_=(lab[:,2]-128)-(lab[:,1]-128)*.55;ho=(c[:,1]>1.47)&~S;co=(r<.055)&(c[:,1]<1.375)&(c[:,2]>.02);lim=(np.median(y_[ho])+np.median(y_[co]))/2;print('cream: hair',np.median(y_[ho]).round(1),'collar',np.median(y_[co]).round(1));v=np.clip((y_-lim)/3,-1,1)
    for _ in range(5):v=.4*v+.6*(A@v)/dg
    cl=(v>0)&(f(c)<.004)&~S&~((c[:,1]>1.385)&(r>.085))
    ix,l,w=pieces(cl);cl[:]=False;cl[ix[w[l]>.02*w.max()]]=True;ix,l,w=pieces(~cl&(c[:,1]<1.42)|(c[:,1]>=1.42));sm_=(w[l]<.0025*w.max())&(f(c[ix])<.004)&~S[ix];cl[ix[sm_]]=True
    for _ in range(3):cl|=((A@cl.astype(float))>0)&~S&(c[:,1]<1.412)&(r<.095)&~((c[:,0]<-.045)&(c[:,2]>-.02))
    drop=cl|(S&~clip&(r<.075)&(f(c)<.004)&(np.abs(c[:,0])<.07))|(S&~clip&(np.abs(c[:,0])>.038)&(c[:,1]<1.421)&(c[:,2]<.012)&(r>.040))|((r<.050)&(f(c)<0)&~clip)|((c[:,1]<1.362)&~((c[:,0]<-.045)&(c[:,2]>-.03)))
else:
    raw=(c-np.array(t))/s;green=((hsv[:,0]>18)&(hsv[:,0]<45)&(hsv[:,2]<150))|(hsv[:,1]<45);S&=~((c[:,1]>1.66)|((c[:,2]<-.047)&(c[:,1]>1.50)))
    drop=((raw[:,1]<.235)&~S&~((raw[:,2]<-.27)&~green))|(green&~S&(raw[:,1]<.30))|(S&(raw[:,1]<.215)&(c[:,2]<-.005)&(np.hypot(c[:,0]+.004,c[:,2]-.012)>.060))
if who=='e':  # teeth along the cut: what hangs on by one side only goes, again and again
    zone=(c[:,1]<1.435)&(r<.105)&~((c[:,0]<-.045)&(c[:,2]>-.02)&(c[:,1]<1.385))&~clip
    for _ in range(9):
        nb=A@((~drop).astype(float));t_=zone&~drop&(nb<=1.01)
        if not t_.any():break
        drop|=t_
h=f(P);tri=[];La=[];src=[];V=[];  # V: every corner of the result as (source triangle, weights)
corner={}
for i in range(n):
    if clip[i] and (h[I[i]]<0).any():
        if (h[I[i]]<0).all():continue
        p=[]
        for q in range(3):
            q2=(q+1)%3;hi,hj=h[I[i,q]],h[I[i,q2]];e0=np.eye(3)
            if hi>=0:p.append(e0[q])
            if (hi>=0)!=(hj>=0):t_=hi/(hi-hj);p.append(e0[q]*(1-t_)+e0[q2]*t_)
        for q in range(1,len(p)-1):tri.append(len(V));V+=[(i,p[0]),(i,p[q]),(i,p[q+1])];La.append(0)
    elif not drop[i]:V+=[(i,(1,0,0)),(i,(0,1,0)),(i,(0,0,1))];La.append(0 if S[i] else 1)
si=np.array([v[0] for v in V]);W=np.array([v[1] for v in V],float)[...,None];p=(P[I[si]]*W).sum(1);u=(UV[I[si]]*W).sum(1);m=(Nr[I[si]]*W).sum(1);La=np.array(La)
# crumbs of what was cut
F=np.arange(len(p)).reshape(-1,3);_,wl=np.unique(np.round(p,6),axis=0,return_inverse=True);wl=wl.ravel();Fw=wl[F];nq=wl.max()+1;k,l=cc(sp.coo_matrix((np.ones(2*len(F)),(np.r_[Fw[:,0],Fw[:,1]],np.r_[Fw[:,1],Fw[:,2]])),(nq,nq)),False);w=np.bincount(l[Fw[:,0]],minlength=k);ok=w[l[Fw[:,0]]]>(150 if who=='e' else 0);F=F[ok];La=La[ok];Fw=Fw[ok]
if who=='e':  # the neck led on down inside the collar, from its cut rim
    cutc=np.abs(f(p))<1e-9;E={}
    for tr,tw,la in zip(F,Fw,La):
        if la==0:
            for i,j in((0,1),(1,2),(2,0)):
                if cutc[tr[i]] and cutc[tr[j]]:E[(tw[i],tw[j])]=(tr[i],tr[j])
    E=[v for k_,v in E.items() if (k_[1],k_[0]) not in E];vs=sorted({q for v in E for q in v});md=p[vs].mean(0);rows=[{q:q for q in vs}]
    _np=len(p)
    for d,z in((.012,.97),(.030,.90)):
        o={q:len(p)+i for i,q in enumerate(vs)};p=np.vstack([p,md*[1,0,1]+(p[vs]-md*[1,0,1])*[z,1,z]-[0,d,0]]);u=np.vstack([u,np.repeat(u[[np.argmin(np.linalg.norm(p[:_np]-[.012,1.408,.036],axis=1))]],len(vs),0)]);m=np.vstack([m,m[vs]]);rows.append(o)
    X=np.array([x for a_,b_ in zip(rows,rows[1:]) for j,i in E for x in((a_[i],b_[j],a_[j]),(a_[i],b_[i],b_[j]))]);xn=np.cross(p[X[:,1]]-p[X[:,0]],p[X[:,2]]-p[X[:,0]]);bad=((p[X].mean(1)-md)*[1,0,1]*xn).sum(1)<0;X[bad]=X[bad][:,::-1];EXT=(p[X],m[X]);print('neck rim',len(vs))
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
if who=='e' and os.environ.get('LOCK','0')=='1':  # the one lock that hangs before her right eye is laid back in depth against temple and ear, as in the art's right profile; seen from the front it stays
    Yk=[1.36,1.385,1.40,1.42,1.44,1.455,1.47,1.486,1.50,1.52,1.535,1.56];sp_=np.interp(p[:,1],Yk,[.070,.062,.045,.038,.040,.044,.056,.068,.084,.106,.112,.118]);hv=np.zeros(len(p),bool);hv[np.unique(F[La==1])]=True;cand=hv&(p[:,0]<-.028)&(p[:,2]>sp_)&(p[:,1]>1.362)&(p[:,1]<1.534)
    _,wp=np.unique(np.round(p,6),axis=0,return_inverse=True);wp=wp.ravel();e_=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];e_=e_[cand[e_].all(1)];nw=wp.max()+1;_k,_l=cc(sp.coo_matrix((np.ones(len(e_)),(wp[e_[:,0]],wp[e_[:,1]])),(nw,nw)),False);seed=np.argmin(np.where(cand,np.linalg.norm(p-[-.106,1.45,.071],axis=1),9));lock=cand&(_l[wp]==_l[wp[seed]])
    dz=np.interp(p[:,1],Yk,[-.016,-.018,-.020,-.025,-.032,-.040,-.050,-.051,-.037,-.0145,0,0]);fd=ss(0,.006,p[:,2]-sp_);p[lock,2]+=(dz*fd)[lock]
    # it lies on what is there, not in it: at every height so far out that nothing of it is below the surface
    import radial as rd;raw=lambda v:(v-np.array(t))/s;of=F[~lock[F].any(1)];rr=rd.rmap(raw(p),of);q=raw(p[lock]);qx,qz=q[:,0]-rd.AX[0],q[:,2]-rd.AX[1];ql=np.hypot(qx,qz);gi=((rd.Y[1]-q[:,1])/(rd.Y[1]-rd.Y[0])*rd.Hh).astype(int).clip(0,rd.Hh-1);gj=((np.degrees(np.arctan2(qx,qz))-rd.TH[0])/(rd.TH[1]-rd.TH[0])*rd.W).astype(int).clip(0,rd.W-1);need=np.nan_to_num(rr[gi,gj]-ql+.013,nan=0.);need=np.where((need>0)&(need<.055),need,0);yb=np.linspace(1.36,1.56,41);pu=np.array([np.percentile(need[np.abs(p[lock,1]-v)<.007],93) if (np.abs(p[lock,1]-v)<.007).any() else 0 for v in yb]);from scipy.ndimage import gaussian_filter1d as g1;pu=g1(pu,1.6);print('pushed out (mm)',(pu*s*1e3)[::4].round(1));am=np.interp(p[lock,1],yb,pu)*s*fd[lock]*(1-ss(1.500,1.532,p[lock,1]));p[lock,0]-=np.minimum(am*ql/np.maximum(np.abs(qx),.4*ql),.017);_lp=p[np.unique(F[lock[F].all(1)])];_z=np.arange(.0,.125,.004);_m=[(_lp[:,2]>v-.004)&(_lp[:,2]<v+.004)&(_lp[:,1]>1.44) for v in _z];np.save(f'{G}/plain/e-lockedge.npy',np.array([[v,_lp[k][:,1].min(),_lp[k][:,0].max()] for v,k in zip(_z,_m) if k.any()]));print('lock corners',lock.sum(),p[lock].min(0).round(3),p[lock].max(0).round(3))
if who=='e':  # the root of the new plait is led into the present one, which goes on below
    q=(p[:,0]<-.040)&(p[:,2]>-.035)&(p[:,1]<1.42);w=q*(1-ss(1.342,1.412,p[:,1]))*ss(-.040,-.056,p[:,0]*1.);tz=1-ss(1.3265,1.352,p[:,1]);p[:,2]+=w*(.026+.005*tz+(p[:,2]-.045)*(-.24-.54*tz));p[:,0]+=w*((p[:,0]+.082)*(-.60*tz)+.004*tz)
key=np.unique(np.round(np.c_[p,u,m],6),axis=0,return_index=True,return_inverse=True);F=key[2].ravel()[F];p,u,m=p[key[1]],u[key[1]],m[key[1]];uq,inv=np.unique(F,return_inverse=True);p,u,m=p[uq],u[uq],m[uq];F=inv.reshape(-1,3);F0=F;m/=np.maximum(np.linalg.norm(m,axis=1,keepdims=True),1e-9);print(who,'triangles',n,'->',len(F),'skin',(La==0).sum())
# what stays of the present head: her plait; his under-collar
O=old_({'e':'/home/claude/work/head/e68v8.glb','j':'/home/claude/work/head/j45.glb'}[who]);Po=O['P']*dict(e=1,j=100)[who];cf=Po[O['F']].mean(1);
if who=='e':_k=ss(1.320,1.347,Po[:,1])*(np.arange(len(Po))>=2652)*(np.arange(len(Po))<4365)*.62;Po=Po.copy();Po[:,0]+=_k*(-.079-Po[:,0]);Po[:,2]+=_k*(.068-Po[:,2])
r_=((O['F']>=2652).all(1)&(O['F']<4365).all(1)&(cf[:,1]<1.349)) if who=='e' else (O['F']<11137).all(1)&(cf[:,1]<1.442)&~((cf[:,0]>.028)&(cf[:,2]<-.035)&(cf[:,1]>1.405));_oc=O['tex'][(O['U'][O['F']].mean(1)[:,1]*O['tex'].shape[0]).astype(int).clip(0,O['tex'].shape[0]-1),(O['U'][O['F']].mean(1)[:,0]*O['tex'].shape[1]).astype(int).clip(0,O['tex'].shape[1]-1)].astype(int);r_=r_&((who=='e')|~((_oc[:,1]>_oc[:,0]+14)&(_oc[:,2]<150)));Fo=O['F'][r_]  # his: olive rests of the hood that hung on the old head stay out
# texture places: every island of Tripo's own layout keeps its shape; islands of the face get more room; packed anew without what was cut
k,l=cc(sp.coo_matrix((np.ones(2*len(F)),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),(len(p),len(p))),False);tl=l[F[:,0]];cp=p[F].mean(1);fr=np.bincount(tl,((La==0)&(cp[:,2]>.0)&(cp[:,1]>(1.40 if who=='e' else 1.45)))*1.,minlength=k)/np.maximum(np.bincount(tl,minlength=k),1);grp=fr[tl]>.5
uv2=lambda U,F:np.abs((U[F[:,1]]-U[F[:,0]])[:,0]*(U[F[:,2]]-U[F[:,0]])[:,1]-(U[F[:,1]]-U[F[:,0]])[:,1]*(U[F[:,2]]-U[F[:,0]])[:,0]).sum()
a3=lambda P,F:np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1).sum()
b_=xatlas.Atlas();parts=[]
for q,(sel,z) in enumerate(((grp,1.55),(~grp,1.))):
    ft=F[sel];uu,iv=np.unique(ft,return_inverse=True);b_.add_uv_mesh((u[uu]*4096*z).astype('f4'),iv.reshape(-1,3).astype('u4'));parts.append((uu,La[sel],0))
uo,io=np.unique(Fo,return_inverse=True);tp=np.sqrt(uv2(u,F)/a3(p,F))*4096;b_.add_uv_mesh((O['U'][uo]*np.sqrt(a3(Po,Fo)/uv2(O['U'],Fo))*tp*.9).astype('f4'),io.reshape(-1,3).astype('u4'));parts.append((uo,np.full(len(Fo),3),1))
po=xatlas.PackOptions();po.resolution=2*N;po.padding=8;po.create_image=False;po.rotate_charts=True
b_.generate(xatlas.ChartOptions(),po);print('atlas',b_.width,b_.height,'sheets',b_.atlas_count,'use',round(b_.utilization,2))
PV,SU,NV,U2,FF,LL,OV=[],[],[],[],[],[],[];k=0;side=max(b_.width,b_.height)
for q,(uu,la,is_old) in enumerate(parts):
    vm,ix2,u2=b_[q];i_=uu[vm];PV.append((Po if is_old else p)[i_]);NV.append((O['N'] if is_old else m)[i_]);SU.append((O['U'] if is_old else u)[i_]);U2.append(u2*[b_.width,b_.height]/side);FF.append(ix2.astype(int)+k);k+=len(vm);LL.append(la);OV.append(i_ if is_old else np.full(len(i_),-1))
PV,SU,NV,U2,FF,LL,OV=[np.concatenate(x) for x in(PV,SU,NV,U2,FF,LL,OV)]
# triangles without area in the old layout come out of the packer stretched between islands: each takes the one place of its first corner
_l=lambda u,F:np.stack([np.linalg.norm(u[F[:,a]]-u[F[:,b]],axis=1) for a,b in((0,1),(1,2),(2,0))]).max(0)
_a,_o=_l(U2,FF)*side,_l(SU,FF)*np.where(LL==3,1024,4096);_g=np.concatenate([np.full(len(l_),q) for q,(_,l_,_x) in enumerate(parts)]);_k=np.array([np.median((_a/np.maximum(_o,1e-6))[(_g==q)&(_o>8)]) for q in range(3)]);print('scale of the islands',_k.round(2));_lost=np.flatnonzero(_a>_o*_k[_g]*1.35+6)
if who=='e':  # the neck inside the collar: one plain skin colour, that of the neck's front
    _o0=np.flatnonzero(np.isin(np.arange(len(PV)),FF[LL==0]));_o0=_o0[np.argmin(np.linalg.norm(PV[_o0]-[.012,1.408,.036],axis=1))];_n=len(PV);_e=EXT[0].reshape(-1,3);PV=np.vstack([PV,_e]);NV=np.vstack([NV,EXT[1].reshape(-1,3)]);SU=np.vstack([SU,np.repeat(SU[_o0][None],len(_e),0)]);U2=np.vstack([U2,np.repeat(U2[_o0][None],len(_e),0)]);OV=np.r_[OV,np.full(len(_e),-1)];FF=np.vstack([FF,_n+np.arange(len(_e)).reshape(-1,3)]);LL=np.r_[LL,np.zeros(len(_e)//3,int)]
if who=='e':
    # undersides of the hair behind the neck, where the generated cloak was cut away: one even shade of the hair; the same for points of the lash that come out under the hair and are seen from above only
    _h=np.flatnonzero(np.isin(np.arange(len(PV)),FF[LL==1]));_t=cv2.blur(T,(21,21))[(SU[_h,1]*4095).astype(int),(SU[_h,0]*4095).astype(int)].astype(float);pick=lambda tn:_h[np.argmin(np.abs(_t-np.array(tn)).sum(1))]
    _c=PV[FF].mean(1);_f=np.cross(PV[FF[:,1]]-PV[FF[:,0]],PV[FF[:,2]]-PV[FF[:,0]]);_f/=np.maximum(np.linalg.norm(_f,axis=1,keepdims=True),1e-12);_r=np.hypot(_c[:,0],_c[:,2]+.012);_in=(_f[:,0]*_c[:,0]+_f[:,2]*(_c[:,2]+.012))/np.maximum(_r,1e-6)
    un=(LL<=1)&(_c[:,1]<1.412)&(_c[:,2]<-.045)&(_r>.050)&(_r<.115)&(_in<.15)&~((_c[:,0]<-.045)&(_c[:,2]>-.02)&(_c[:,1]<1.39))
    # never seen from before, up to 60 degrees to either side and a little up and down
    see=np.zeros(len(FF),bool);import ctypes as _ct
    for _yw in range(-60,61,15):
        for _pt in(-15,0,12):
            _y,_p=np.radians(_yw),np.radians(_pt);X=PV[:,0]*np.cos(_y)-PV[:,2]*np.sin(_y);Zz=PV[:,0]*np.sin(_y)+PV[:,2]*np.cos(_y);Yy=(PV[:,1]-1.48)*np.cos(_p)-Zz*np.sin(_p);Zz=(PV[:,1]-1.48)*np.sin(_p)+Zz*np.cos(_p);_N=900;_A=np.ascontiguousarray(np.c_[X*3600+450,450-Yy*3600,Zz],'f4');_Z=np.full(_N*_N,-9e9,'f4');_I=np.full(_N*_N,-1,'i4');_B=np.zeros((_N*_N,3),'f4');_Fi=np.ascontiguousarray(FF,'i4');_q=lambda a:a.ctypes.data_as(_ct.c_void_p);R_.ras(len(_Fi),_q(_Fi),_q(_A),_N,_N,_q(_Z),_q(_I),_q(_B));see[np.unique(_I[_I>=0])]=True
    _uv=SU[FF].mean(1);_lm=cv2.blur(T,(5,5))[(_uv[:,1]*4095).astype(int).clip(0,4095),(_uv[:,0]*4095).astype(int).clip(0,4095)].mean(1);la_=(LL<=1)&~see&(_lm<135)&(np.abs(_c[:,0])>.045)&(_c[:,1]>1.465)&(_c[:,1]<1.515)&(_c[:,2]>.02)
    for _s2,_tn in((un,(168,171,202)),(la_,(196,200,228))):
        _i=np.flatnonzero(_s2);_v=pick(_tn);_n=len(PV);_o=FF[_i].ravel();PV=np.vstack([PV,PV[_o]]);NV=np.vstack([NV,NV[_o]]);SU=np.vstack([SU,np.repeat(SU[_v][None],len(_o),0)]);U2=np.vstack([U2,np.repeat(U2[_v][None],len(_o),0)]);OV=np.r_[OV,OV[_o]];FF=FF.copy();FF[_i]=_n+np.arange(len(_o)).reshape(-1,3);print('undersides / hidden lash points',len(_i))
_n=len(PV);FF=FF.copy();_c=FF[_lost].copy();_o=np.repeat(_c[:,0],3);PV=np.vstack([PV,PV[_c.ravel()]]);NV=np.vstack([NV,NV[_c.ravel()]]);SU=np.vstack([SU,SU[_o]]);U2=np.vstack([U2,U2[_o]]);OV=np.r_[OV,OV[_c.ravel()]];FF[_lost]=_n+np.arange(3*len(_lost)).reshape(-1,3);print('triangles gathered',len(_lost),np.bincount(LL[_lost],minlength=4))
B=2*N;A_=np.ascontiguousarray(np.c_[U2*B,np.zeros(len(U2))],'f4');Zt=np.full(B*B,-9e9,'f4');TI=np.full(B*B,-1,'i4');Bc=np.zeros((B*B,3),'f4');Fi=np.ascontiguousarray(FF,'i4');
import ctypes;ptr=lambda a:a.ctypes.data_as(ctypes.c_void_p);R_.ras(len(Fi),ptr(Fi),ptr(A_),B,B,ptr(Zt),ptr(TI),ptr(Bc))
mk=TI>=0;tx=TI[mk];wt=Bc[mk][:,:,None];su=(SU[Fi[tx]]*wt).sum(1);isold=LL[tx]==3
def samp(im,q,off=0):H_,W_=im.shape[:2];o=[];[o.append(cv2.remap(im,(q[k:k+30000,0]*W_-.5).astype('f4').reshape(-1,1),(q[k:k+30000,1]*H_-.5).astype('f4').reshape(-1,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(-1,3)) for k in range(0,len(q),30000)];return np.concatenate(o)
# slivers thinner than a texel: their edge points take the texel they fall in, else they would show a neighbour's colour
_w=np.array([(a,b,7-a-b) for a in range(8) for b in range(8-a)],float)/7;_t=np.repeat(np.arange(len(FF)),len(_w));_b=np.tile(_w,(len(FF),1))[:,:,None];_q=((U2[FF[_t]]*_b).sum(1)*B).astype(int).clip(0,B-1);_i=_q[:,1]*B+_q[:,0];_e=~mk[_i];_i,_t,_b=_i[_e],_t[_e],_b[_e];_i,_f=np.unique(_i,return_index=True);_t,_b=_t[_f],_b[_f];print('texels for slivers',len(_i))
su=np.vstack([su,(SU[FF[_t]]*_b).sum(1)]);isold=np.r_[isold,LL[_t]==3];at_=np.r_[np.flatnonzero(mk),_i];cov=mk.copy();cov[_i]=True
def sheet(col):
    im=np.zeros((B*B,3),'u1');im[at_]=col.clip(0,255).round().astype('u1');im=im.reshape(B,B,3);d,(iy,ix_)=edt(~cov.reshape(B,B),return_indices=True);im=im[iy,ix_];return cv2.resize(im,(N,N),interpolation=cv2.INTER_AREA)
col=np.zeros((len(at_),3));col[~isold]=samp(T,su[~isold]);col[isold]=samp(O['tex'],su[isold])
if who=='e':  # the present plait's ink as soft as the new hair's (softer lines, no black blots); the band stays
    _o=col[isold];_l=_o.mean(1);_s=(_o[:,2]-_o[:,0])<62;_n2=np.where(_s&(_l<168),168-(168-_l)*.46,_l);_m=(1-np.clip(_n2/np.maximum(_l,1),1,9)**-1)[:,None];_a=np.where(_s,np.clip((172-_l)/110,0,1)*.62,0)[:,None];col[isold]=_o+(np.array([186,188,212.])-_o)*_a
if who=='j':  # his under-collar all black: the strips of the old neck on it showed as pink rags beside the new one
    _o=col[isold];_w=np.clip((_o.mean(1)-75)/40,0,1)[:,None];col[isold]=_o*(1-_w)+np.array([60,53,62.])*_w
if who=='e':col[isold]+=np.array([-9,-7,1.])*np.clip(col[isold].mean(1)/200,0,1)[:,None]*(np.ptp(col[isold],axis=1)<60)[:,None]  # her present plait takes the hair's own tone (the new head stays as it is)
cv2.imwrite(f'{G}/plain/{who}{VAR}-tex.png',sheet(col));np.savez(f'{G}/plain/{who}{VAR}-head.npz',P=PV,N=NV,U=U2,F=FF,L=LL,old=OV,uv0=SU);print('corners',len(PV),'triangles',len(FF))
