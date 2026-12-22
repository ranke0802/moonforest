import pickle,numpy as np,cv2,sys
sys.path.insert(0,'/home/claude/work/rig')
D=pickle.load(open('j-rig.pkl','rb'));Q=D['rest'];F=D['F']['head'];FHi=np.asarray(D['FHi']);C=D['COL'];n0=D['off'][0]
lum=C@[.299,.587,.114];rb=C[:,0]-C[:,2];sk=np.load('jh-skin.npy');skin=np.zeros(len(Q));skin[n0:n0+len(sk)]=sk;c=Q[F].mean(1);L=lum[F].mean(1);RB=rb[F].mean(1);ish=(skin[F].mean(1)<.5)&~((L>122)&(RB>28))
bad=(L<150)&(c[:,1]>1.428)&(c[:,1]<1.482)&(np.abs(c[:,2])<.036)&(np.abs(c[:,0])>.035)
def sdf(vi,u,v):
    m=(cv2.imread(f'j-sk{vi}.png',0)>127).astype('u1');m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)));m=np.pad(m,((0,400),(0,0)));d=cv2.GaussianBlur(cv2.distanceTransform(1-m,cv2.DIST_L2,5)-cv2.distanceTransform(m,cv2.DIST_L2,5),(0,0),2.5)+3.;return cv2.remap(d.astype('f4'),(u*4).astype('f4')[None],(v*4).astype('f4')[None],cv2.INTER_LINEAR,borderValue=50)[0]
# strands are cut along the painted line, triangle by triangle
P=[tuple(q) for q in Q];att={};newv=[];VQ=list(Q);src=[]
def clip(F_,val,use):
    out=[];ch=[];pos=val>0
    for t_,u_ in zip(F_,use):
        if not u_:out.append(tuple(t_));ch.append(False);continue
        q=pos[t_];n_=q.sum()
        if n_==3:out.append(tuple(t_));ch.append(False);continue
        ch_=True
        if n_==0:continue
        def mid(a,b):
            key=(min(a,b),max(a,b),id(val))
            if key not in att:k=val[a]/(val[a]-val[b]);att[key]=len(VQ);VQ.append(VQ[a]*(1-k)+VQ[b]*k);src.append((a,b,k))
            return att[key]
        if n_==1:i=int(np.flatnonzero(q)[0]);a,b_,c_=t_[i],t_[(i+1)%3],t_[(i+2)%3];out.append((a,mid(a,b_),mid(a,c_)));ch.append(True)
        else:i=int(np.flatnonzero(~q)[0]);a,b_,c_=t_[i],t_[(i+1)%3],t_[(i+2)%3];ab,ac=mid(a,b_),mid(a,c_);out+=[(ab,b_,c_),(ab,c_,ac)];ch+=[True,True]
    return np.array(out),np.array(ch)
H_=F[ish&~bad];rest_=F[~ish&~bad];FHr=FHi[~ish&~bad];FHh=FHi[ish&~bad];n00=len(Q)
def cc(F_):V_=np.array(VQ);return V_,V_[F_].mean(1)
cur=H_;own=np.arange(len(H_));keep=np.ones(len(H_),bool);chd=np.zeros(len(H_),bool)
for vi,sg in((0,0),(2,1),(2,-1)):
    V_,c=cc(cur);val=sdf(0,200.5+V_[:,0]*612.7,1055.2-V_[:,1]*612.7) if vi==0 else sdf(2,161.9-V_[:,2]*614.5,1056.4-V_[:,1]*614.5)
    use=(c[:,2]>.035)&(c[:,1]>1.485) if vi==0 else (c[:,0]*sg>.045)&(c[:,1]>1.485)&(c[:,2]>.016);new,ch=clip(cur,val,use)
    # which came through whole keeps its own sheet place
    key={tuple(t):i for i,t in enumerate(cur)};own2=[];ch2=[]
    for t,h in zip(new,ch):i=key.get(tuple(t),-1);own2.append(own[i] if i>=0 else -1)
    own=np.array(own2);cur=new
# crumbs the cut leaves before the face go too
def crumbs(F_,V_):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    k=np.unique(np.rint(V_/2e-5).astype(np.int64),axis=0,return_inverse=True)[1].ravel();t=k[F_];n_=k.max()+1;g=coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(n_,n_));l=connected_components(g,False)[1][t[:,0]]
    ar=np.linalg.norm(np.cross(V_[F_[:,1]]-V_[F_[:,0]],V_[F_[:,2]]-V_[F_[:,0]]),axis=1)/2;tot=np.bincount(l,ar);top=np.full(len(tot),-9.);np.maximum.at(top,l,V_[F_].max(1)[:,1]);return (tot[l]<2.6e-4)&(top[l]<1.552)
V_=np.array(VQ);dr=crumbs(cur,V_)&(V_[cur].mean(1)[:,2]>-.02)&(V_[cur].mean(1)[:,1]<1.55);cur=cur[~dr];own=own[~dr];print('crumbs',dr.sum())
whole=own>=0;print('hair',len(H_),'whole',whole.sum(),'cut pieces',(~whole).sum(),'spikes',bad.sum())
m=len(VQ)-n00
for a,b_,k in src:
    for nm in('Q','rest','W','COL'):pass
def grow(A):
    A=list(A)
    for a,b_,k in src:A.append(A[a]*(1-k)+A[b_]*k)
    return np.array(A)
part=list(D['part']);[part.append(part[a]) for a,b_,k in src];D['part']=np.array(part)
for k_ in('floor','sat','braid'):
    if D.get(k_) is not None:D[k_]=np.r_[D[k_],np.zeros(m,bool)]
for nm in('W','COL','clean'):D[nm]=grow(D[nm])
same=np.abs(D['Q']-D['rest']).max();D['rest']=grow(D['rest']);D['Q']=grow(D['Q']);F=np.vstack([rest_,cur[whole]]);D['F']['head']=F;D['FHi']=np.vstack([FHr.reshape(len(FHr),-1),FHh[own[whole]].reshape(whole.sum(),-1)]).reshape(len(F),*FHi.shape[1:]);D['F']['clip']=cur[~whole];ish=np.r_[np.zeros(len(rest_),bool),np.ones(whole.sum(),bool)];Q=D['rest'];pickle.dump(D,open('j-rig.pkl','wb'))
# ---- the face goes on behind the strands: one smooth form from the generated skin, its other half lent where a side is covered
from scipy.interpolate import RBFInterpolator as RBF
from scipy.spatial import cKDTree
D=pickle.load(open('j-rig.pkl','rb'));hc=np.array([.002,1.515,-.012]);pol=lambda a:(lambda q:(np.degrees(np.arctan2(q[:,0],q[:,2])),np.degrees(np.arctan2(q[:,1],np.hypot(q[:,0],q[:,2]))),np.linalg.norm(q,axis=1)*1000))(a-hc)
Fs=F[~ish];c=Q[Fs].mean(1);n=np.cross(Q[Fs[:,1]]-Q[Fs[:,0]],Q[Fs[:,2]]-Q[Fs[:,0]]);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12);r_=(c-hc)/np.linalg.norm(c-hc,axis=1,keepdims=True);k=((n*r_).sum(1)>.35)&(c[:,1]>1.45)&(c[:,2]>-.03)&~((np.abs(c[:,0])>.066)&(c[:,2]<.035));P=c[k];az,el,rr=pol(P);k=(np.abs(az)<84)&(el>-32)&(el<40);az,el,rr=az[k],el[k],rr[k]
def outer(az,el,rr):
    kt=cKDTree(np.c_[az,el]);mx=np.array([np.quantile(rr[kt.query_ball_point(q,5)],.8) for q in np.c_[az,el]]);o=rr>mx-4;return az[o],el[o],rr[o]
a0_,e0_=az.copy(),el.copy();az,el,rr=outer(az,el,rr);kt=cKDTree(np.c_[az,el]);d,_=kt.query(np.c_[-az,el]);m=d>5;A=np.r_[az,-az[m]];E_=np.r_[el,el[m]];R=np.r_[rr,rr[m]];an=np.array([[-105,0,78],[105,0,78],[-105,35,84],[105,35,84],[0,70,92],[-50,62,92],[50,62,92],[-40,45,94],[40,45,94],[0,48,96]],float)
key=np.rint(A/3).astype(int)*1000+np.rint(E_/3).astype(int);u,inv=np.unique(key,return_inverse=True);g=lambda v:np.bincount(inv,v)/np.bincount(inv);X=np.r_[np.c_[g(A),g(E_)],an[:,:2]];Y=np.r_[g(R),an[:,2]];f=RBF(X,Y,kernel='thin_plate_spline',smoothing=np.r_[np.full(len(u),1.),np.full(len(an),4.)])
gz=np.arange(-76,77,4.);gl=np.arange(-14,61,3.);ga,ge=np.meshgrid(gz,gl,indexing='ij');G=np.c_[ga.ravel(),ge.ravel()];kt=cKDTree(np.c_[az,el]);dn=kt.query(G)[0];lo=np.array([np.quantile(rr[h_],.06) if len(h_) else 999. for h_ in kt.query_ball_point(G,3.4)]);rg=np.minimum(f(G)-1.3,lo-1.1)/1000;a,e=np.radians(G).T;sv=hc+np.c_[np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)]*rg[:,None];na,ne=ga.shape;q=np.array([[i*ne+j,(i+1)*ne+j,(i+1)*ne+j+1,i*ne+j+1] for i in range(na-1) for j in range(ne-1)]);sf=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]]);nn=np.cross(sv[sf[:,1]]-sv[sf[:,0]],sv[sf[:,2]]-sv[sf[:,0]]);sf=sf if (nn*(sv[sf].mean(1)-hc)).sum()>0 else sf[:,::-1]
o=len(D['Q']);W2=np.zeros((len(sv),D['W'].shape[1]));W2[:,D['name'].index('Head')]=1
for a_ in('Q','rest'):D[a_]=np.vstack([D[a_],sv])
D['W']=np.vstack([D['W'],W2]);D['COL']=np.vstack([D['COL'],np.tile([222,186,168.],(len(sv),1))]);D['part']=np.r_[D['part'],np.full(len(sv),7,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(sv))]
for k_ in('floor','sat','braid'):
    if D.get(k_) is not None:D[k_]=np.r_[D[k_],np.zeros(len(sv),bool)]
# the breastplate and the vest stay with the ribs: the first skinning had given half of them to the arms
nm_=D['name'];W_=D['W'];R0=D['rest'];ac=[i for i,n in enumerate(nm_) if 'Arm' in n or 'Hand' in n];ar=W_[:,ac].sum(1);xb=np.interp(R0[:,1],[1.0,1.1,1.2,1.28,1.34,1.40],[.165,.160,.158,.150,.140,.150]);sm_=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
to=(1-sm_(xb-.014,xb+.014,np.abs(R0[:,0])))*(D['part']==1)*(R0[:,1]>.98)*(R0[:,1]<1.42)*ar;up_=sm_(1.10,1.20,R0[:,1]);k=1-np.where(ar>1e-6,to/np.maximum(ar,1e-6),0);W_[:,ac]*=k[:,None];W_[:,nm_.index('Spine2')]+=to*up_;W_[:,nm_.index('Spine1')]+=to*(1-up_);D['W']=W_;print('ribs',int((to>.2).sum()),W_.sum(1).min().round(3),W_.sum(1).max().round(3))
# torn points along the scarf's inner rim lie down
FB=np.asarray(D['F']['body']).reshape(-1,3);R_=D['rest'];ky=np.unique(np.rint(R_/2e-5).astype(np.int64),axis=0,return_inverse=True)[1].ravel();nk=ky.max()+1;pk=np.zeros((nk,3));pk[ky]=R_;e_=np.vstack([FB[:,[0,1]],FB[:,[1,2]],FB[:,[2,0]]]);e_=np.unique(np.sort(ky[e_],1),axis=0);zn=np.zeros(nk,bool);bv=np.unique(FB);b_=(R_[bv,1]>1.40)&(R_[bv,1]<1.485)&(np.abs(R_[bv,0])<.115)&(R_[bv,2]>-.10)&(R_[bv,2]<.09);zn[ky[bv[b_]]]=True;n1=0;p0=pk.copy()
for _ in range(6):
    ct=np.bincount(e_.ravel(),minlength=nk);sm=np.stack([np.bincount(e_[:,0],pk[e_[:,1],k_],nk)+np.bincount(e_[:,1],pk[e_[:,0],k_],nk) for k_ in range(3)],1)/np.maximum(ct,1)[:,None];up=zn&(pk[:,1]-sm[:,1]>.0045);n1+=up.sum();pk[up]=sm[up]
dv=(pk-p0)[ky];mv=np.zeros(len(R_),bool);mv[bv]=True;dv[~mv]=0;D['rest']=D['rest']+dv;D['Q']=D['Q']+dv;print('rim',n1)
# ---- the fringe as the side view has it: the front hair two centimetres nearer to the brow, its low tips lying on the temple, not before the eye. Seen from the front nothing moves.
from scipy.interpolate import LinearNDInterpolator as LN
R_=D['rest'];zf=LN(np.c_[sv[:,0],sv[:,1]][sv[:,2]>.0],sv[sv[:,2]>.0,2]);hv=np.unique(np.r_[cur[whole].ravel(),cur[~whole].ravel()]);p_=R_[hv];x,y,z=p_.T
z1=.095+(np.maximum(z,.095)-.095)*(1-.38*sm_(.095,.14,z)*sm_(1.70,1.64,y)*sm_(1.485,1.51,y));z1=np.where(z>.095,z1,z);zl=np.interp(y,[1.53,1.545,1.556,1.568,1.58],[.066,.075,.092,.125,.17]);k_=sm_(.016,.032,x)*(y>1.485)
z2=np.where(z1>zl,zl+.12*(z1-zl),z1);z2=z1*(1-k_)+z2*k_;fz=zf(x,y);on=np.isfinite(fz)&(z>fz-.004);z2=np.where(on,np.maximum(z2,fz+.0042+.0030*(y<1.560)*(x>.012)+.14*np.maximum(z1-fz,0)),z2);z2=np.minimum(z2,z);dz=z2-z
R_[hv,2]+=dz;D['Q'][hv,2]+=dz;print('fringe back',int((dz<-.002).sum()),'most mm',(1000*dz.min()).round(1))
# loose scraps left on the temples
def scraps(F_,V_):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    kq=np.unique(np.rint(V_/2e-5).astype(np.int64),axis=0,return_inverse=True)[1].ravel();t=kq[F_];n_=kq.max()+1;l=connected_components(coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(n_,n_)),False)[1][t[:,0]]
    ar=np.linalg.norm(np.cross(V_[F_[:,1]]-V_[F_[:,0]],V_[F_[:,2]]-V_[F_[:,0]]),axis=1)/2;tot=np.bincount(l,ar);cn_=np.stack([np.bincount(l,ar*V_[F_].mean(1)[:,q_]) for q_ in range(3)],1)/np.maximum(tot,1e-12)[:,None];return (tot[l]<7e-4)&(cn_[l][:,1]<1.549)&(np.abs(cn_[l][:,0])>.040)&(cn_[l][:,2]>.0)&(cn_[l][:,1]>1.49)
cm=R_[cur].mean(1);sc=scraps(cur,R_)|((cm[:,0]>.046)&(cm[:,0]<.074)&(cm[:,1]<1.5425)&(cm[:,1]>1.49)&(cm[:,2]>.040))|((cm[:,0]<-.044)&(cm[:,0]>-.072)&(cm[:,1]<1.512)&(cm[:,1]>1.485)&(cm[:,2]>.03))|((cm[:,0]>.003)&(cm[:,0]<.022)&(cm[:,1]<1.5385)&(cm[:,1]>1.49)&(cm[:,2]>.06));D['F']['head']=np.vstack([rest_,cur[whole&~sc]]);D['FHi']=np.vstack([FHr.reshape(len(FHr),-1),FHh[own[whole&~sc]].reshape((whole&~sc).sum(),-1)]).reshape(len(rest_)+(whole&~sc).sum(),*FHi.shape[1:]);D['F']['clip']=cur[~whole&~sc];print('scraps',sc.sum())
# what lies under the hair draws in, so nothing of it comes through the strands: all but the open brow
hs=np.zeros(len(R_),bool);hs[hv]=True;us=np.r_[np.arange(o,o+len(sv)),np.unique(rest_)];us=us[~hs[us]];x,y,z=R_[us].T;opn=sm_(-.053,-.047,x)*sm_(.016,.008,x)*sm_(1.602,1.594,y);tmp=np.interp(x,[-.08,-.06,-.03,.015,.035,.05,.08],[1.529,1.531,1.544,1.550,1.543,1.539,1.539]);kk=sm_(0,.007,y-tmp)*(1-opn)*(z>.0)*(np.abs(x)<.0755)*(y<1.66)
dr3=(hc-R_[us]);dr3/=np.linalg.norm(dr3,axis=1,keepdims=True);R_[us]+=dr3*(.0085*kk)[:,None];D['Q'][us]+=dr3*(.0085*kk)[:,None];print('under the hair drawn in',int((kk>.5).sum()))
# four tips of hair before the ear, over the ragged end of the strands
xs=LN(np.r_[np.c_[sv[:,2],sv[:,1]][sv[:,0]>.03],np.c_[R_[:n0+0,2],R_[:n0+0,1]][:0]],sv[sv[:,0]>.03,0]);from scipy.interpolate import PchipInterpolator as PC;VT=[];FT=[]
for TP in('330 335 5;345 368 9;360 410 7;373 449 .8','372 340 5;389 375 8;399 420 6;405 460 .8'):
    q=np.array([[float(a_) for a_ in t_.split()] for t_ in TP.split(';')]);u_,v_=(q[:,0]+150)/4,(q[:,1]+80)/4;zz=(161.9-u_)/614.5;yy=(1056.4-v_)/614.5;tt=np.linspace(0,1,13);t0=np.linspace(0,1,len(q));zz,yy,wd=[PC(t0,a_)(tt) for a_ in(zz,yy,q[:,2]/614.5/2)]
    xx=xs(zz,yy);xx=np.where(np.isfinite(xx),xx,np.nanmax(xx) if np.isfinite(xx).any() else .07)
    # the skin that is seen lies outside the smooth form in places: stay clear of it
    kt3=cKDTree(R_[np.unique(rest_)][:,[2,1]]);near=kt3.query_ball_point(np.c_[zz,yy],.006);rx=R_[np.unique(rest_)][:,0];xx=np.array([max(a_,max([rx[h_] for h_ in n_ if .04<rx[h_]<.082],default=0)) for a_,n_ in zip(xx,near)])+.0030;xx=np.convolve(np.pad(xx,2,'edge'),np.ones(5)/5,'valid')+.0012*np.sin(np.pi*tt)
    cc=np.c_[xx,yy,zz];tg=np.gradient(cc,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True);ot=np.tile([1.,0,0],(13,1));bi=np.cross(tg,ot);bi/=np.linalg.norm(bi,axis=1,keepdims=True);nm=np.cross(bi,tg);ph=np.linspace(0,2*np.pi,9)[:-1];base_=sum(map(len,VT));VT.append(np.vstack([cc[i]+np.outer(np.cos(ph),bi[i])*wd[i]+np.outer(np.sin(ph),nm[i])*np.minimum(wd[i]*.6,.0026) for i in range(13)]));f=[]
    for i in range(12):
        for k3 in range(8):a_,b_2,c_2,d_2=i*8+k3,i*8+(k3+1)%8,(i+1)*8+k3,(i+1)*8+(k3+1)%8;f+=[[a_,c_2,b_2],[b_2,c_2,d_2]]
    f=np.array(f);vv=VT[-1];n3=np.cross(vv[f[:,1]]-vv[f[:,0]],vv[f[:,2]]-vv[f[:,0]]);f=f if (n3*(vv[f].mean(1)-cc[np.minimum(f.min(1)//8,12)])).sum()>0 else f[:,::-1];FT.append(f+base_);print('tip x',xx.min().round(4),xx.max().round(4))
VT=np.vstack(VT);FT=np.vstack(FT);o3=len(D['Q']);W3=np.zeros((len(VT),D['W'].shape[1]));W3[:,D['name'].index('Head')]=1
for a_ in('Q','rest'):D[a_]=np.vstack([D[a_],VT])
D['W']=np.vstack([D['W'],W3]);D['COL']=np.vstack([D['COL'],np.tile([100,74,64.],(len(VT),1))]);D['part']=np.r_[D['part'],np.full(len(VT),14,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(VT))]
for k3 in('floor','sat','braid'):
    if D.get(k3) is not None:D[k3]=np.r_[D[k3],np.zeros(len(VT),bool)]
D['F']['tips']=FT+o3
D['F']['skull']=sf+o;print('skull',len(sf));pickle.dump(D,open('j-rig.pkl','wb'))
