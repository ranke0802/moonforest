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
# the ribbon and the strap about the arm are wholly the arm's: running, their inner side had stayed on the ribs and drew out long (2026-12-23)
xi=np.interp(R0[:,1],[1.10,1.14,1.16,1.235,1.26,1.28],[.165,.150,.137,.137,.148,.162]);C_=D['COL'];clo=[i for i,n in enumerate(nm_) if 'cloth' in n.lower()];nd=(D['part']==1)*(R0[:,1]>1.12)*(R0[:,1]<1.275)*(np.abs(R0[:,2])<.085)*sm_(xi-.004,xi+.004,np.abs(R0[:,0]))*(W_[:,clo].sum(1)<.01)*(C_[:,1]<C_[:,0]+6)*(np.abs(R0[:,0])<np.interp(R0[:,1],[1.12,1.225,1.245,1.28],[.190,.190,.166,.158]));ar=W_[:,ac].sum(1);na=np.maximum(ar,nd);oth=[i for i in range(W_.shape[1]) if i not in ac];W_[:,oth]*=((1-na)/np.maximum(1-ar,1e-6))[:,None];ml=R0[:,0]>0;W_[ml,nm_.index('LeftArm')]+=(na-ar)[ml];W_[~ml,nm_.index('RightArm')]+=(na-ar)[~ml];D['W']=W_;print('to the arm',int((na-ar>.2).sum()),W_.sum(1).min().round(3),W_.sum(1).max().round(3))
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
# the ragged lower edge of the fringe goes; painted locks take its place below
FU=lambda x_:200.5+x_*612.7;FV=lambda y_:1055.2-y_*612.7
cm=R_[cur].mean(1);ue=np.interp(FU(cm[:,0]),[120,140,150,160,168,170.5,203,206,213,221,230,240,247,256],[128,121,121,116,107,104,96,96,99,104.5,110,113,113,128]);low=(FV(cm[:,1])>ue)&(cm[:,2]>.030)&(cm[:,1]>1.485)&(cm[:,1]<1.58)&(np.abs(cm[:,0])<.078);low|=(cm[:,0]>-.060)&(cm[:,0]<-.037)&(cm[:,1]<1.5365)&(cm[:,1]>1.49)&(cm[:,2]>.075);sc=sc|low;D['F']['head']=np.vstack([rest_,cur[whole&~sc]]);D['FHi']=np.vstack([FHr.reshape(len(FHr),-1),FHh[own[whole&~sc]].reshape((whole&~sc).sum(),-1)]).reshape(len(rest_)+(whole&~sc).sum(),*FHi.shape[1:]);D['F']['clip']=cur[~whole&~sc];print('ragged edge off',low.sum())
# the generated ears lie flat to the head: modelled ones stand on them
ej=np.unique(rest_);ej=ej[(np.abs(R_[ej,0])>.0605)&(R_[ej,1]>1.476)&(R_[ej,1]<1.560)&(R_[ej,2]>-.040)&(R_[ej,2]<.050)];kx=sm_(.0605,.066,np.abs(R_[ej,0]));dx=(np.sign(R_[ej,0])*(.0600+.06*(np.abs(R_[ej,0])-.0600))-R_[ej,0])*kx
for A_ in(R_,D['Q']):A_[ej,0]+=dx
# and their lobes, which stood out below the new ones
ej=np.unique(rest_);ej=ej[(np.abs(R_[ej,0])>.049)&(R_[ej,1]>1.470)&(R_[ej,1]<1.530)&(R_[ej,2]>-.045)&(R_[ej,2]<.045)];kx=sm_(1.472,1.484,R_[ej,1])*sm_(1.530,1.512,R_[ej,1]);dx=(np.sign(R_[ej,0])*(.0490+.22*(np.abs(R_[ej,0])-.0490))-R_[ej,0])*kx
for A_ in(R_,D['Q']):A_[ej,0]+=dx
# what lies under the hair draws in, so nothing of it comes through the strands: all but the open brow
hs=np.zeros(len(R_),bool);hs[hv]=True;us=np.r_[np.arange(o,o+len(sv)),np.unique(rest_)];us=us[~hs[us]];x,y,z=R_[us].T;opn=sm_(-.053,-.047,x)*sm_(.016,.008,x)*sm_(1.602,1.594,y);tmp=np.interp(x,[-.08,-.06,-.03,.015,.035,.05,.08],[1.529,1.531,1.544,1.550,1.543,1.539,1.539]);kk=sm_(0,.007,y-tmp)*(1-opn)*(z>.0)*(np.abs(x)<.0755)*(y<1.66)
dr3=(hc-R_[us]);dr3/=np.linalg.norm(dr3,axis=1,keepdims=True);R_[us]+=dr3*(.0085*kk)[:,None];D['Q'][us]+=dr3*(.0085*kk)[:,None];print('under the hair drawn in',int((kk>.5).sum()))
# four tips of hair before the ear, over the ragged end of the strands
xs=LN(np.r_[np.c_[sv[:,2],sv[:,1]][sv[:,0]>.03],np.c_[R_[:n0+0,2],R_[:n0+0,1]][:0]],sv[sv[:,0]>.03,0]);from scipy.interpolate import PchipInterpolator as PC;

# the hair between the eye and the ear, and behind the ear: one lying sheet, cut to the side view's own outline (user 2026-12-23: skin showed where hair belongs).
# The side view stands .028 further back than the model, its eye line .007 higher.
OZ,OY=.028,.007
def smax(fs,lo_=.02):
    rng=np.random.RandomState(2);tr=R_[fs]*[1,1,1];tr=tr[(tr[:,:,0].max(1)>lo_)];a_=np.linalg.norm(np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]),axis=1)/2;m_=np.maximum((a_/(.0007**2)).astype(int),2);i_=np.repeat(np.arange(len(tr)),m_);r=rng.rand(len(i_),2);f_=r.sum(1)>1;r[f_]=1-r[f_];q_=(tr[i_]*np.c_[1-r.sum(1),r][...,None]).sum(1);return q_
# which surface is skin and which is hair, for the painter: a sample of each about the temples
sa_,ha_=smax(np.vstack([rest_,sf+o]),-9.),smax(D['F']['head'][len(rest_):],-9.);ck_=lambda q_:q_[(q_[:,1]>1.470)&(q_[:,1]<1.565)&(q_[:,2]>-.02)];np.savez_compressed('j-skinhair.npz',s=ck_(sa_).astype('f4'),h=ck_(ha_).astype('f4'))
ZG=np.arange(-.030,.1101,.002);YG=np.arange(1.482,1.5721,.002);nz_,ny_=len(ZG),len(YG)
def top(q_):
    a_=np.full((nz_,ny_),-1.);i_=np.rint((q_[:,2]-ZG[0])/.002).astype(int);j_=np.rint((q_[:,1]-YG[0])/.002).astype(int);k_=(i_>=0)&(i_<nz_)&(j_>=0)&(j_<ny_);np.maximum.at(a_,(i_[k_],j_[k_]),q_[k_,0]);return a_
from scipy.ndimage import maximum_filter as mxf,gaussian_filter as gf_,median_filter as mdf
hairF=D['F']['head'][len(rest_):];hairF=np.vstack([hairF,np.asarray(D['F']['clip']).reshape(-1,3)]) if len(D['F']['clip']) else hairF
Sk=[top(smax(np.vstack([rest_,sf+o]))),None];mir=R_.copy();R_[:,0]*=-1;Sk[1]=top(smax(np.vstack([rest_,sf+o])));R_[:,0]*=-1
Hr=[top(smax(hairF)),None];R_[:,0]*=-1;Hr[1]=top(smax(hairF));R_[:,0]*=-1
zz_,yy_=np.meshgrid(ZG,YG,indexing='ij');val=sdf(2,157.8-(zz_.ravel()-OZ)*612,1057.8-(yy_.ravel()+OY)*612).reshape(zz_.shape)/4/612
lowl=np.interp(zz_,[-.030,-.016,-.002,.010,.020,.034],[1.4890,1.4860,1.496,1.504,1.512,1.522]);val=np.maximum(val,np.minimum(yy_-lowl,.034-zz_));val=np.minimum(np.minimum(val,.1060-zz_),np.minimum(zz_+.0285,1.5705-yy_));val=np.clip(val,-.006,.006)
PV,PF=[],[]
for si,sg in((0,1.),(1,-1.)):
    a_=Sk[si].copy();bad_=a_<0;a_[bad_]=np.nan
    m_=np.isfinite(a_).astype(float);b_=np.where(m_>0,a_,0);X_=np.maximum(mdf(np.where(m_>0,a_,gf_(b_,3)/np.maximum(gf_(m_,3),1e-6)),5),0);X_=gf_(mxf(X_,3),1.6)
    up=sm_(1.512,1.548,yy_);g1_,g2_=np.gradient(X_,.002);sl_=gf_(np.minimum(np.sqrt(1+g1_**2+g2_**2),3.2),1.);X_=X_+(.0026+.0022*up)*sl_+.0010*np.sin(zz_*430+yy_*160)*sm_(0,.004,val)
    # above, it slips beneath the hair that is there
    h_=Hr[si];h_=np.where(h_>.03,h_,9.);from scipy.ndimage import minimum_filter as mnf;h_=mnf(h_,3);X_=np.where(yy_>1.546,np.minimum(X_,h_-.0012),X_);X_=gf_(X_,.8)
    gx_,gy_=np.gradient(X_,.002);pv=np.c_[X_.ravel(),yy_.ravel(),zz_.ravel()];pv[:,0]=X_.ravel();vv_=val.ravel();VL=list(pv);vq={}
    def md2(a,b):
        key=(min(a,b),max(a,b))
        if key not in vq:k=vv_[a]/(vv_[a]-vv_[b]);vq[key]=len(VL);VL.append(pv[a]*(1-k)+pv[b]*k)
        return vq[key]
    ff=[]
    for i in range(nz_-1):
        for j in range(ny_-1):
            a,b_,c_,d_=i*ny_+j,(i+1)*ny_+j,(i+1)*ny_+j+1,i*ny_+j+1
            for t in((a,b_,c_),(a,c_,d_)):
                q_=[vv_[w]>0 for w in t];n_=sum(q_)
                if n_==3:ff.append(t)
                elif n_==2:k=q_.index(False);u0,u1,u2=t[k],t[(k+1)%3],t[(k+2)%3];e1,e2=md2(u0,u1),md2(u0,u2);ff+=[(e1,u1,u2),(e1,u2,e2)]
                elif n_==1:k=q_.index(True);u0,u1,u2=t[k],t[(k+1)%3],t[(k+2)%3];ff.append((u0,md2(u0,u1),md2(u0,u2)))
    ff=np.array(ff);VL=np.array(VL);u,ix=np.unique(ff,return_inverse=True);VL=VL[u];ff=ix.reshape(-1,3);nn_=np.cross(VL[ff[:,1]]-VL[ff[:,0]],VL[ff[:,2]]-VL[ff[:,0]]);ff=ff if nn_[:,0].sum()>0 else ff[:,::-1]
    # the edge has a thickness: an inner copy a little nearer to the skin, joined along the rim
    ed=np.vstack([ff[:,[0,1]],ff[:,[1,2]],ff[:,[2,0]]]);key=np.sort(ed,1);_,iv,ct=np.unique(key,axis=0,return_inverse=True,return_counts=True);be=ed[ct[iv.ravel()]==1];m0=len(VL);IN=VL-[.0022,0,0];ff=np.vstack([ff,ff[:,::-1]+m0,np.c_[be[:,1],be[:,0],be[:,0]+m0],np.c_[be[:,1],be[:,0]+m0,be[:,1]+m0]]);VL=np.vstack([VL,IN])*[sg,1,1];ff=ff if sg>0 else ff[:,::-1];PF.append(ff+sum(map(len,PV)));PV.append(VL)
PV,PF=np.vstack(PV),np.vstack(PF);print('panel',len(PV),len(PF),'x',np.abs(PV[:,0]).min().round(4),np.abs(PV[:,0]).max().round(4))
VT=[];FT=[]
# the fringe's own locks, traced from the sheet's front: u v width in its pixels
# depth: the outermost skin, a value for each 3 mm
sq=np.r_[np.unique(rest_),np.arange(o,o+len(sv))];sp=R_[sq];sp=sp[(sp[:,2]>.0)&(np.abs(sp[:,0])<.0625)&(sp[:,1]>1.47)&(sp[:,1]<1.61)];gk=np.rint(sp[:,0]/.003).astype(int)*10000+np.rint(sp[:,1]/.003).astype(int);ug,gi=np.unique(gk,return_inverse=True);zm=np.full(len(ug),-1.);np.maximum.at(zm,gi,sp[:,2]);first=np.zeros(len(ug),int);first[gi]=np.arange(len(gi));gx=np.rint(sp[first,0]/.003)*.003;gy=np.rint(sp[first,1]/.003)*.003
kz=cKDTree(np.c_[gx,gy]);zs=np.array([np.median(zm[h_]) if len(h_) else z0_ for h_,z0_ in zip(kz.query_ball_point(np.c_[gx,gy],.0075),zm)]);zs=np.maximum(zs,zm-.004);zf=LN(np.c_[gx,gy],zs)
def lock(TP,off,part_x=0.):
    q=np.array([[float(a_) for a_ in t_.split()] for t_ in TP.split(';')]);d_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q[:,:2],axis=0),axis=1))];m=max(12,int(d_[-1]/3.2));tt=np.linspace(0,d_[-1],m);from scipy.interpolate import CubicSpline as CS;u_,v_=CS(d_,q[:,0])(tt),CS(d_,q[:,1])(tt);wd=np.maximum(PC(d_,q[:,2])(tt),.5)/612.7/2;t1=tt/tt[-1]
    x_=(u_-200.5)/612.7;y_=(1055.2-v_)/612.7;z_=zf(np.clip(x_,-.060,.060),np.clip(y_,1.486,1.594))-np.maximum(np.abs(x_)-.060,0)*2.2;z_=np.interp(np.arange(m),np.flatnonzero(np.isfinite(z_)),z_[np.isfinite(z_)])+off[0]*(1-t1)+off[1]*t1;z_=np.convolve(np.pad(z_,2,'edge'),np.ones(5)/5,'valid')
    cc=np.c_[x_,y_,z_];tg=np.gradient(cc,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True);ot=np.c_[x_*7,np.zeros(m),np.ones(m)];ot/=np.linalg.norm(ot,axis=1,keepdims=True);bi=np.cross(tg,ot);bi/=np.linalg.norm(bi,axis=1,keepdims=True);nm=np.cross(bi,tg);ph=np.linspace(0,2*np.pi,9)[:-1];b0=sum(map(len,VT));VT.append(np.vstack([cc[i]+np.outer(np.cos(ph),bi[i])*wd[i]+np.outer(np.sin(ph),nm[i])*np.minimum(wd[i]*.55,.0026) for i in range(m)]));f=[]
    for i in range(m-1):
        for k3 in range(8):a_,b_2,c_2,d_2=i*8+k3,i*8+(k3+1)%8,(i+1)*8+k3,(i+1)*8+(k3+1)%8;f+=[[a_,c_2,b_2],[b_2,c_2,d_2]]
    f=np.array(f);vv=VT[-1];n3=np.cross(vv[f[:,1]]-vv[f[:,0]],vv[f[:,2]]-vv[f[:,0]]);f=f if (n3*(vv[f].mean(1)-cc[np.minimum(f.min(1)//8,m-1)])).sum()>0 else f[:,::-1];FT.append(f+b0)
for TP,off in(('207 72 .6;207.6 82 6.4;206.4 95 7.8;203.6 107 6;199.6 116 3.8;194 124.5 .6',(.0125,.0080)),
              ('215 74 .6;213.4 85 6;210.4 97 7;207 109 5.4;206.2 120 3.4;210.4 130 .6',(.0115,.0072)),
              ('221 78 .6;222.4 90 8;224.4 101 9;228.6 111 7;232 119 4;233.4 126 .6',(.0110,.0055)),
              ('230 80 .6;232.6 92 9;235.6 103 9.4;237.8 112 6;238.6 121 .7',(.0100,.0060)),
              ('215.4 84 .6;217.6 94 5.6;220.6 104 4.8;224.6 111.5 .8',(.0095,.0062)),
              ('168.4 74 .6;167.4 87 8;166 100 9;164.2 112 6.8;164.8 123 4.4;171 133 .7',(.0115,.0062)),
              ('162.6 82 .6;161 95 9;159.8 107 9.4;158.8 118 7.4;159.4 129 4.4;162 138.5 .7',(.0110,.0055)),
              ('157 78 .6;155.6 91 10;153.6 104 10.6;151.6 117 7.8;150.2 130 4.4;151.8 140 .7',(.0115,.0055)),
              ('146 82 .6;144 95 10;142.6 108 9.6;141.4 121 6.4;142.6 132 2.8;142 137 .6',(.0125,.0075))):lock(TP,off)
VT=np.vstack(VT);FT=np.vstack(FT);o3=len(D['Q']);W3=np.zeros((len(VT),D['W'].shape[1]));W3[:,D['name'].index('Head')]=1
for a_ in('Q','rest'):D[a_]=np.vstack([D[a_],VT])
D['W']=np.vstack([D['W'],W3]);D['COL']=np.vstack([D['COL'],np.tile([100,74,64.],(len(VT),1))]);D['part']=np.r_[D['part'],np.full(len(VT),14,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(VT))]
for k3 in('floor','sat','braid'):
    if D.get(k3) is not None:D[k3]=np.r_[D[k3],np.zeros(len(VT),bool)]
D['F']['tips']=FT+o3
import ear as EAR;EAR.setup((.0645,1.515,.0265),1.0,.58);eV,eF=EAR.both();o4=len(D['Q']);W4=np.zeros((len(eV),D['W'].shape[1]));W4[:,D['name'].index('Head')]=1
for a_ in('Q','rest'):D[a_]=np.vstack([D[a_],eV])
D['W']=np.vstack([D['W'],W4]);D['COL']=np.vstack([D['COL'],np.tile([226,188,170.],(len(eV),1))]);D['part']=np.r_[D['part'],np.full(len(eV),15,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(eV))]
for k3 in('floor','sat','braid'):
    if D.get(k3) is not None:D[k3]=np.r_[D[k3],np.zeros(len(eV),bool)]
D['F']['ear']=eF+o4
o5=len(D['Q']);W5=np.zeros((len(PV),D['W'].shape[1]));W5[:,D['name'].index('Head')]=1
for a_ in('Q','rest'):D[a_]=np.vstack([D[a_],PV])
D['W']=np.vstack([D['W'],W5]);D['COL']=np.vstack([D['COL'],np.tile([100,74,64.],(len(PV),1))]);D['part']=np.r_[D['part'],np.full(len(PV),16,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(PV))]
for k3 in('floor','sat','braid'):
    if D.get(k3) is not None:D[k3]=np.r_[D[k3],np.zeros(len(PV),bool)]
D['F']['panel']=PF+o5;D['panelframe']=(OZ,OY)
D['F']['skull']=sf+o;print('skull',len(sf));pickle.dump(D,open('j-rig.pkl','wb'))
