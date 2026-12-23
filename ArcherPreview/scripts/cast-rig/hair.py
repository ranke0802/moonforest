# hair.py e|j : the generated strands (ragged, one through another) become one clean form: closed, smoothed, thinned
import sys;sys.path.insert(0,'/home/claude/work/rig')
from pts import *
from bakelib import *
import pickle,fast_simplification as fs
from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf,label,binary_dilation
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from see import seen
who=sys.argv[1];P_=dict(e=dict(R=.0050,t=.0021,sg=2.0,n=9500),j=dict(R=.004,t=.0018,sg=1.1,n=7000))[who]
D=pickle.load(open(who+'-rigw.pkl','rb'));sk=np.load(who+'h-skin.npy');Q=D['Q'];FH=D['F']['head'];n0=len(sk)
sk=sk.copy()
if who=='e':q_=Q[:n0];sk[(np.hypot(q_[:,0]-.007,q_[:,2]+.007)<.047)&(q_[:,1]<1.43)&(q_[:,1]>1.35)&(q_[:,0]>-.036)]=1;np.save('eh-skin2.npy',sk)
hv=np.zeros(len(Q),bool);hv[:n0]=sk<=.5;kf=hv[FH].sum(1)>=2;Fh,Fs=FH[kf],FH[~kf];print('hair faces',len(Fh),'skin faces',len(Fs))
# dense samples of the surface
rng=np.random.RandomState(1);A=Q[Fh];ar=np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1)/2;n=np.maximum((ar/ (.0009**2)).astype(int),3);id_=np.repeat(np.arange(len(Fh)),n);u=rng.rand(len(id_),2);f=u.sum(1)>1;u[f]=1-u[f];S=A[id_,0]+(A[id_,1]-A[id_,0])*u[:,:1]+(A[id_,2]-A[id_,0])*u[:,1:]
vx=.0014;lo=S.min(0)-.012;dim=np.ceil((S.max(0)-lo+.012)/vx).astype(int);print('grid',dim,'samples',len(S))
occ=np.zeros(dim,bool);i=((S-lo)/vx).astype(int);occ[i[:,0],i[:,1],i[:,2]]=True
d=edt(~occ).astype('f4')*vx;sol=d<=P_['R'];lb,_=label(~sol);out=lb==lb[0,0,0];sol=~out                      # inside is filled
di=edt(sol).astype('f4')*vx;di=np.maximum(gf(di,P_['sg'])-(P_['R']-P_['t']),gf(di,1.1)-(P_['R']-.0016))
solid0=di.copy()
# the painting's own outline cuts the form: nothing outside the figure, no strand over the face where the painting shows skin
import importlib;mk_=importlib.import_module('marks_'+who);OFF={'e':(240,0),'j':(40,20)}[who];SR=cv2.imread(f'../tripo/sheet/{who}4.png').astype('f4')
from views import BOX
cx_,cy_,cz_=[lo[k_]+vx*(np.arange(dim[k_])+.5) for k_ in range(3)]
def masks(vi,skin):
    bx=BOX[who][vi];im=SR[(bx[1]-OFF[1])*4:(bx[1]-OFF[1]+260)*4,(bx[0]-OFF[0])*4:(bx[2]-OFF[0])*4];b=cv2.GaussianBlur(im,(0,0),1.5);fig=(b.min(2)<PAP[who]).astype('u1');m5=cv2.medianBlur(im.clip(0,255).astype('u1'),13).astype('f4');rb=m5[...,2]-m5[...,0];sk_=skin(m5,rb).astype('u1')
    sk_=cv2.morphologyEx(sk_,cv2.MORPH_OPEN,np.ones((9,9)));n_,l_,st_,_=cv2.connectedComponentsWithStats(sk_);sk_=np.isin(l_,[q for q in range(1,n_) if st_[q,4]>900]).astype('u1')
    for (u_,v_,ru,rv) in mk_.EYES.get(vi,[]):sk_=cv2.ellipse(sk_.copy(),(int(u_*4),int(v_*4)),(int(ru*4),int(rv*4)),0,0,360,1,-1)
    if vi==2 and who=='e':sk_[:106*4,135*4:]=0
    if vi==0 and who=='e':sk_[:107*4,:119*4]=0
    sk_=(cv2.GaussianBlur(sk_.astype('f4'),(0,0),5)>.5).astype('u1')
    if hasattr(mk_,'SKINP'):
        sk_=np.zeros_like(sk_)
        for q_ in mk_.SKINP[vi]:cv2.fillPoly(sk_,[np.rint(np.array(q_)*4*8).astype(np.int32)],1,shift=3)
        sk_=(cv2.GaussianBlur(sk_.astype('f4'),(0,0),2.5)>.5).astype('u1')
    cv2.imwrite(f'{who}-sk{vi}.png',sk_*255)
    sd=lambda m_:(cv2.distanceTransform(m_,cv2.DIST_L2,5)-cv2.distanceTransform(1-m_,cv2.DIST_L2,5))/4/mk_.CAM[0][0]
    cv2.imwrite(f'/tmp/mask{vi}.png',np.dstack([fig*120,sk_*255,fig*120]));return sd(fig),-sd(sk_)
PAP=dict(e=242,j=236);SKIN=dict(e=lambda m_,rb:(rb>33)&(m_.mean(2)>165)|(rb>20)&(m_.mean(2)<140)&(cv2.blur(rb,(61,61))>36),j=lambda m_,rb:(rb>45)&(m_.mean(2)>150))
S0_,C0,Y0=mk_.CAM[0];S9,C9,Y9=mk_.CAM[90];f0,s0_=masks(0,SKIN[who]);f9,s9=masks(2,SKIN[who]);masks(1,SKIN[who])
def smp(a,u,v_):
    U_,V_=np.meshgrid(u*4,v_*4,indexing='ij');return cv2.remap(a.astype('f4'),U_.astype('f4'),V_.astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
A0=smp(f0,C0+cx_*S0_,Y0-cy_*S0_);K0=smp(s0_,C0+cx_*S0_,Y0-cy_*S0_);A9=smp(f9,C9-cz_*S9,Y9-cy_*S9).T;K9=smp(s9,C9-cz_*S9,Y9-cy_*S9).T
TOL=.0012
# the face: one smooth form through the generated face, with the painting's own profile down the middle; it goes on under the hair
if who=='e':
    from scipy.interpolate import RBFInterpolator as RBF
    hc=np.array([0,1.452,-.012]);pol=lambda a:(lambda q:(np.degrees(np.arctan2(q[:,0],q[:,2])),np.degrees(np.arctan2(q[:,1],np.hypot(q[:,0],q[:,2]))),np.linalg.norm(q,axis=1)*1000))(a-hc)
    A=Q[Fs];ar=np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1)/2;n=np.maximum((ar/(.002**2)).astype(int),1);id_=np.repeat(np.arange(len(Fs)),n);u=rng.rand(len(id_),2);f=u.sum(1)>1;u[f]=1-u[f];P=A[id_,0]+(A[id_,1]-A[id_,0])*u[:,:1]+(A[id_,2]-A[id_,0])*u[:,1:]
    k_=(P[:,1]>1.392)&(P[:,1]<1.497)&~((P[:,1]<1.425)&(np.hypot(P[:,0],P[:,2]+.007)<.046))&(np.abs(P[:,0])<.066);P=P[k_];az,el,rr=pol(P);k_=(np.abs(az)<80)&(el<24);az,el,rr=az[k_],el[k_],rr[k_]
    # one value for each two degrees, the odd strands thrown out
    b_=np.rint(az/3).astype(int)*1000+np.rint(el/3).astype(int);ub,inv=np.unique(b_,return_inverse=True);md=np.array([np.median(rr[inv==q_]) for q_ in range(len(ub))]);aa=np.array([az[inv==q_].mean() for q_ in range(len(ub))]);ee=np.array([el[inv==q_].mean() for q_ in range(len(ub))])
    kt=cKDTree(np.c_[aa,ee]);loc=np.array([np.median(md[kt.query_ball_point([x_,y_],11)]) for x_,y_ in zip(aa,ee)]);k_=np.abs(md-loc)<6;aa,ee,md=aa[k_],ee[k_],md[k_]
    prof=np.array(mk_.PROFILE,float);pp=np.c_[np.zeros(len(prof)),(Y9-prof[:,1])/S9-.0045,(C9-prof[:,0])/S9];pa,pe,pr=pol(pp);nm=np.abs(aa)>9
    an=np.array([[-100,-10,68],[100,-10,68],[-100,35,76],[100,35,76],[0,75,165],[0,60,160],[-50,66,145],[50,66,145],[-40,42,124],[40,42,124],[75,40,86],[-75,40,86],[-22,45,146],[22,45,146]],float)
    X_=np.r_[np.c_[pa,pe],np.c_[aa,ee][nm],an[:,:2]];r0_=np.r_[pr,md[nm],an[:,2]];sm_=np.r_[np.full(len(pr),.02),np.full(nm.sum(),6.),np.full(len(an),2.)]
    # the brow and temple as broad as both views want them
    tp=np.array([[s_*x_,y_,z_] for s_ in(1,-1) for x_,y_,z_ in((.038,1.508,.0845),(.050,1.494,.068),(.0615,1.482,.044))]);ta,te,tr=pol(tp);X_=np.r_[X_,np.c_[ta,te]];r0_=np.r_[r0_,tr];sm_=np.r_[sm_,np.full(len(ta),1.)]
    # the jaw as both views have it (user 2026-12-23): chin, corner, lobe; before, its back part hung two centimetres too low
    jl=np.array([(.0,1.3912,.075),(.013,1.3925,.0735),(.025,1.3965,.068),(.036,1.4045,.058),(.0445,1.4135,.046),(.0505,1.4235,.034),(.0550,1.4335,.0215),(.0580,1.4425,.0085),(.0595,1.4490,-.002),(.0600,1.4530,-.020)]);ja,_,_=pol(jl);JAWL=(ja,jl[:,1])
    jt=np.array([[s_*x_,y_+.0035,z_] for s_ in(1,-1) for x_,y_,z_ in jl[5:]]);ta,te,tr=pol(jt);X_=np.r_[X_,np.c_[ta,te]];r0_=np.r_[r0_,tr];sm_=np.r_[sm_,np.full(len(ta),2.)]
    # a degree across counts for less high and low; the nose is narrow
    sc=np.array([1/1.0,1/1.0]);f_=RBF(X_*sc,r0_,kernel='thin_plate_spline',smoothing=sm_)
    gz=np.r_[np.arange(0,23,2.5),24,np.arange(30,97,6.)];gz=np.unique(np.r_[-gz,gz]);gl=np.r_[np.arange(-72,-48,5.),np.arange(-48,14,2.),np.arange(14,69,5.)];ga,ge=np.meshgrid(gz,gl,indexing='ij');G=np.c_[ga.ravel(),ge.ravel()];r_=f_(G*sc)/1000
    a_,e_=np.radians(G).T;dr=np.c_[np.sin(a_)*np.cos(e_),np.sin(e_),np.cos(a_)*np.cos(e_)];uu=lambda a_,p_,vi:cv2.remap(a_.astype('f4'),(((C0+p_[:,0]*S0_) if vi==0 else (C9-p_[:,2]*S9))*4).astype('f4')[None],(((Y0-p_[:,1]*S0_) if vi==0 else (Y9-p_[:,1]*S9))*4).astype('f4')[None],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[0]
    r_=r_.copy()
    J=np.interp(np.abs(G[:,0]),*JAWL);dn_=dr[:,1]<-.02;r_[dn_]=np.minimum(r_[dn_],(hc[1]-J[dn_])/-dr[dn_,1])
    # under the hair never through it
    for q_ in range(len(G)):
        if G[q_,1]<12 and abs(G[q_,0])<70 or uu(s0_,(hc+dr[q_]*r_[q_])[None],0)[0]<.003:continue
        tt=np.arange(.03,.16,.001);pq=hc+dr[q_]*tt[:,None];ii=((pq-lo)/vx).astype(int);ok=((ii>=0)&(ii<dim)).all(1);v_=np.full(len(tt),-1.);v_[ok]=solid0[tuple(ii[ok].T)]
        if (v_>0).any():r_[q_]=min(r_[q_],tt[v_>0].max()-.006)
    # both halves of the face alike (user 2026-12-23)
    r2=r_.reshape(ga.shape);print('face halves differ mm, median',(np.median(np.abs(r2-r2[::-1]))*1000).round(2),'most',(np.abs(r2-r2[::-1]).max()*1000).round(1));r_=((r2+r2[::-1])/2).ravel()
    # the jaw's edge without steps: along the row the cap is met smoothly
    r3=r_.reshape(ga.shape);rs3=gf(r3,(1.6,1.0),mode='nearest');wj=(ss(-9,-20,ge)*ss(9,20,np.abs(ga)));r_=(r3*(1-wj)+rs3*wj).ravel()
    sv=hc+dr*r_[:,None];na,ne=ga.shape;q0=np.array([[i_*ne+j_,(i_+1)*ne+j_,(i_+1)*ne+j_+1,i_*ne+j_+1] for i_ in range(na-1) for j_ in range(ne-1)]);sf=np.vstack([q0[:,[0,1,2]],q0[:,[0,2,3]]]);nn=np.cross(sv[sf[:,1]]-sv[sf[:,0]],sv[sf[:,2]]-sv[sf[:,0]]);sf=sf if (nn*(sv[sf].mean(1)-hc)).sum()>0 else sf[:,::-1]
if who=='e':
    # the painted fringe: where the painting has hair before the face, there is hair, at the depth of the generated strands
    uz=lambda F_,s_:gf(F_,s_)
    I0,J0=np.meshgrid(np.arange(dim[0]),np.arange(dim[1]),indexing='ij');in_=solid0>0;any_=in_.any(2);Zh=np.where(any_,cz_[dim[2]-1-np.argmax(in_[:,:,::-1],2)],0);wz=(any_&(Zh>.02)).astype(float);Zs=gf(Zh*wz,3)/np.maximum(gf(wz,3),1e-6);Zl=gf(Zh*wz,14)/np.maximum(gf(wz,14),1e-6);m_=np.clip(gf(wz,3)*3,0,1);Zc=Zs*m_+Zl*(1-m_)
    tri=sf;fx=np.c_[(sv[:,0]-lo[0])/vx,(sv[:,1]-lo[1])/vx,sv[:,2]];i_,_,zf_=ras(np.c_[fx[:,1],fx[:,0],fx[:,2]],tri,int(dim[1]),int(dim[0]));Zf=np.where(i_>=0,zf_,-1.);nr_=1-ss(1.498,1.526,cy_)[None,:];Zc=np.maximum(Zc-.002,Zf+.0065);Zg=gf(np.where(Zf>-.5,Zf,np.nanmin(np.where(Zf>-.5,Zf,np.nan))),1.5);g1_,g2_=np.gradient(Zg,vx);sf_=np.minimum(np.sqrt(1+g1_**2+g2_**2),4.);Zc=gf(np.where(Zf>-.5,np.maximum(Zc*(1-nr_)+(Zf+.0042*sf_)*nr_,Zf+.0040*sf_),Zc),1.2)
    X2,Y2=cx_[:,None],cy_[None,:];win=np.minimum(np.minimum(.076-np.abs(X2),Y2-1.452),1.566-Y2);h2=np.minimum(np.minimum(K0+TOL*.3,A0+TOL),win);gx_,gy_=np.gradient(Zc,vx);sl=np.sqrt(1+np.minimum(gx_**2+gy_**2,20));curF=np.minimum(h2[:,:,None],.0036-np.abs(cz_[None,None,:]-Zc[:,:,None])/sl[:,:,None]);offF=np.minimum(np.minimum(win-.0015,.066-np.abs(X2))[:,:,None],cz_[None,None,:]-np.where(Zf>-.5,Zf+.0012,Zc-.010)[:,:,None]);print('fringe',(curF>0).sum())
    # and the same from the side, over the temple
    inx=in_.any(0);Xh=np.where(inx,cx_[dim[0]-1-np.argmax(in_[::-1],0)],0);wz=(inx&(Xh>.03)).astype(float);Xs=gf(Xh*wz,3)/np.maximum(gf(wz,3),1e-6);Xl=gf(Xh*wz,14)/np.maximum(gf(wz,14),1e-6);m_=np.clip(gf(wz,3)*3,0,1);Xc=Xs*m_+Xl*(1-m_)
    i_,_,xf_=ras(np.c_[(sv[:,2]-lo[2])/vx,(sv[:,1]-lo[1])/vx,sv[:,0]],tri,int(dim[2]),int(dim[1]));Xf=np.where(i_>=0,xf_,-1.);Xg=gf(np.where(Xf>-.5,Xf,np.nanmin(np.where(Xf>-.5,Xf,np.nan))),1.5);g1_,g2_=np.gradient(Xg,vx);sf_=np.minimum(np.sqrt(1+g1_**2+g2_**2),4.);Xc=gf(np.where(Xf>-.5,np.maximum(Xc-.002,Xf+.0045*sf_),Xc-.002),1.2)
    Y3,Z3=cy_[:,None],cz_[None,:];win=np.minimum(np.minimum(Y3-1.468,1.566-Y3),np.minimum(Z3+.02,.112-Z3));h3=np.minimum(np.minimum(K9+TOL*.3,A9+TOL),win);gx_,gy_=np.gradient(Xc,vx);sl=np.sqrt(1+np.minimum(gx_**2+gy_**2,20));cur=np.minimum(h3[None],.0036-np.abs(cx_[:,None,None]-Xc[None])/sl[None]);cur=np.where(cx_[:,None,None]>.03,cur,-1);print('temple',(cur>0).sum())
    offT=np.minimum((win-.0015)[None],np.minimum(cx_[:,None,None]-.03,cx_[:,None,None]-np.where(Xf>-.5,Xf+.0012,Xc-.010)[None]))
    # inside the two windows only the painted strands stay, the generated ones go
    di=np.minimum(di,-np.maximum(offF,offT));di=np.maximum(di,np.maximum(curF,cur));WIN=(np.maximum(offF,offT)>-.004)
if who=='e':
    di=np.minimum(di,A0[:,:,None]+TOL);di=np.minimum(di,A9[None]+TOL+.001)
    di=np.minimum(di,np.maximum(K0[:,:,None]+TOL*.5,(-.012-cz_)[None,None,:]));K9c=np.maximum(K9,(cy_-1.508)[:,None]);di=np.minimum(di,np.maximum(K9c[None]+TOL*.5,((.046-.022*(1-ss(1.40,1.415,cy_)))[None,:]-cx_[:,None])[:,:,None]));di=np.maximum(di,np.minimum(np.minimum(curF,A9[None]+TOL),np.maximum(K9c[None]+.007,(.030-cx_)[:,None,None])))
di=gf(di,1.5)+.0003;v,f,_,_=marching_cubes(di.astype('f4'),0.);v=v*vx+lo+vx/2
from scipy.ndimage import binary_fill_holes
s2=di>0;# loose strands: what stands off the main mass, seen from an axis up the head
from scipy.ndimage import median_filter,map_coordinates as mcf
th_=np.radians(np.arange(0,360,2.));rs=np.arange(.012,.20,vx);ax0=dict(e=np.array([[1.30,0,-.03],[1.42,0,-.03],[1.47,0,-.015],[1.62,0,-.015]]),j=np.array([[1.4,.004,-.02],[1.7,.004,-.015]]))[who];Rm=np.zeros((dim[1],len(th_)))
for q_ in range(dim[1]):
    x0_,z0_=np.interp(cy_[q_],ax0[:,0],ax0[:,1]),np.interp(cy_[q_],ax0[:,0],ax0[:,2]);px_=(x0_+np.outer(np.sin(th_),rs)-lo[0])/vx;pz_=(z0_+np.outer(np.cos(th_),rs)-lo[2])/vx;h_=mcf(s2[:,q_].astype('f4'),[px_,pz_],order=0)>.5
    fst=np.argmax(h_,1);any2=h_.any(1);af_=h_.copy()
    for t_ in range(len(th_)):
        if any2[t_]:
            g0=np.flatnonzero(~h_[t_,fst[t_]:]);Rm[q_,t_]=rs[min(fst[t_]+(g0[0] if len(g0) else len(rs)-fst[t_]-1),len(rs)-1)]
Rm=median_filter(Rm,size=(17,13),mode='wrap');X_g,Z_g=np.meshgrid(cx_,cz_,indexing='ij');thin=np.zeros_like(s2)
for q_ in range(dim[1]):
    x0_,z0_=np.interp(cy_[q_],ax0[:,0],ax0[:,1]),np.interp(cy_[q_],ax0[:,0],ax0[:,2]);ta=np.degrees(np.arctan2(X_g-x0_,Z_g-z0_))%360;thin[:,q_]=s2[:,q_]&(np.hypot(X_g-x0_,Z_g-z0_)>np.interp(ta,np.r_[np.degrees(th_),360],np.r_[Rm[q_],Rm[q_,0]])+.0045)
fat=edt(~(edt(s2)*vx>.0068))*vx<.0085;thin&=~fat
if who=='e':thin&=~WIN
np.savez_compressed(who+'-thin.npz',t=(np.clip(gf(binary_dilation(thin,iterations=2).astype('f4'),1.)*1.6,0,1)*255).astype('u1'),lo=lo,vx=vx);print('thin',thin.sum(),'of',s2.sum());cv2.imwrite('/tmp/thin3.jpg',np.hstack([np.rot90(np.clip(thin.sum(2)*20,0,255)),np.rot90(np.clip(thin.sum(0).T*20,0,255))]).astype('u1'));print('cubes',len(v),len(f))
f=f[:,::-1]
fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);vol=(v[f[:,0]]*fn).sum()/6
if vol<0:f=f[:,::-1]
# what nobody sees (inner side against the skull) goes
allv=np.vstack([v,Q]);allf=np.vstack([f,Fs+len(v)]);s=np.zeros(len(allf),bool)
v2,f2=fs.simplify(v.astype('f4'),f.astype('i4'),target_count=60000,agg=2);al=np.vstack([v2,Q]);af=np.vstack([f2,Fs+len(v2)]);s=seen(al,af,90,1100)[:len(f2)]
E=np.zeros(len(v2));np.add.at(E,f2[s].ravel(),1);k=(E[f2]>0).any(1);f2=f2[k];print('seen',s.mean().round(2),len(f2))
# small loose bits
from scipy.sparse.csgraph import connected_components as cco
ed=np.r_[f2[:,[0,1]],f2[:,[1,2]]];nc,l=cco(coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),(len(v2),)*2),False);ct=np.bincount(l[f2[:,0]],minlength=nc);f2=f2[ct[l[f2[:,0]]]>300];print('pieces',(ct>120).sum(),np.sort(ct)[-6:])
u,ix=np.unique(f2,return_inverse=True);v2=v2[u];f2=ix.reshape(-1,3)
v3,f3=fs.simplify(v2.astype('f4'),f2.astype('i4'),target_count=P_['n'],agg=3);print('final',len(v3),len(f3))
ho=np.flatnonzero(hv[:n0]);d_,i_=cKDTree(Q[ho]).query(v3,k=6);w=1/(d_+1e-3)**2;w/=w.sum(1,keepdims=True);i_=ho[i_]
o=len(Q);g=lambda a:(a[i_]*w.reshape(*w.shape,*([1]*(a.ndim-1)))).sum(1)
D['F']['head']=Fs;D['F']['hair']=f3+o;D['FHi']=np.asarray(D['FHi'])[~kf] if 'FHi' in D else None
D['Q']=np.vstack([Q,v3]);D['rest']=np.vstack([D['rest'],v3]);D['W']=np.vstack([D['W'],g(D['W'])]);D['COL']=np.vstack([D['COL'],g(D['COL'])]);D['part']=np.r_[D['part'],np.zeros(len(v3),D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(v3))]
for k_ in('floor','sat','braid'):
    if k_ in D and D[k_] is not None:D[k_]=np.r_[D[k_],np.zeros(len(v3),bool)]
D['hair0']=o
if who=='e':
    # ears of one plain form each
    import ear as EAR;eV,eF=EAR.both()
    D['F']['head']=Fs[:0];D['FHi']=D['FHi'][:0];Fs=Fs[:0];D['F']['cap']=D['F']['cap'][:0]
    o2=len(D['Q']);W2=np.zeros((len(sv),D['W'].shape[1]));hd_=ss(1.392,1.412,sv[:,1]);W2[:,D['name'].index('Head')]=1;D['F']['skull']=sf+o2;D['Q']=np.vstack([D['Q'],sv]);D['rest']=np.vstack([D['rest'],sv]);D['W']=np.vstack([D['W'],W2]);D['COL']=np.vstack([D['COL'],np.tile([226,190,178.],(len(sv),1))]);D['part']=np.r_[D['part'],np.full(len(sv),7,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(sv))]
    for k_ in('floor','sat','braid'):D[k_]=np.r_[D[k_],np.zeros(len(sv),bool)]
    o2=len(D['Q']);D['F']['ear']=eF+o2;W2=np.zeros((len(eV),D['W'].shape[1]));W2[:,D['name'].index('Head')]=1;D['Q']=np.vstack([D['Q'],eV]);D['rest']=np.vstack([D['rest'],eV]);D['W']=np.vstack([D['W'],W2]);D['COL']=np.vstack([D['COL'],np.tile([240,205,193.],(len(eV),1))]);D['part']=np.r_[D['part'],np.full(len(eV),15,D['part'].dtype)];D['clean']=np.r_[D['clean'],np.zeros(len(eV))]
    for k_ in('floor','sat','braid'):D[k_]=np.r_[D[k_],np.zeros(len(eV),bool)]
if who=='e':
    # collar and neck to the painting's measures, and the ragged rim of the generated collar gone
    th=np.linspace(0,2*np.pi,33)[:-1];put=lambda key,rows:np.vstack([np.c_[cx0+rx*np.sin(th),yf+(yb-yf)*(1-np.cos(th))/2,cz+rz*np.cos(th)] for yf,yb,rx,rz,cx0,cz in rows])
    u4=np.unique(D['F']['collar']);T=put(4,[(1.318,1.318,.062,.056,.006,-.008),(1.336,1.338,.0500,.047,.0055,-.002),(1.352,1.358,.0445,.0425,.0045,.002),(1.368,1.382,.0410,.0400,.0035,.005),(1.3840,1.4040,.0395,.0385,.003,.0065)]);T[128,1]-=.0035;T[[127+32,129],1]-=.001;assert len(u4)==len(T);D['Q'][u4]=T;D['rest'][u4]=T
    u5=np.unique(D['F']['neck']);T=put(5,[(1.350,1.350,.0335,.0335,.001,.001),(1.385,1.385,.0340,.0340,.001,.001),(1.412,1.412,.0345,.0345,.001,.0),(1.440,1.440,.035,.036,.001,-.001)]);D['Q'][u5]=T;D['rest'][u5]=T
    fb=D['F']['body'];qb=D['Q'];cut=(np.hypot(qb[:,0]-.004,qb[:,2]-.002)<.0525)&(qb[:,1]>1.337)&~D['braid'];kb_=~cut[fb].all(1);print('collar faces off',(~kb_).sum());D['F']['body']=fb=fb[kb_]
    # open rims above the chest run smooth
    e_=np.sort(np.r_[fb[:,[0,1]],fb[:,[1,2]],fb[:,[2,0]]],1);ue,ct_=np.unique(e_,axis=0,return_counts=True);be=ue[ct_==1];hi=(qb[:,1]>1.28);be=be[hi[be].all(1)];nb={}
    for a_,b_ in be:nb.setdefault(a_,[]).append(b_);nb.setdefault(b_,[]).append(a_)
    ids=np.array([k_ for k_ in nb if len(nb[k_])==2]);n1=np.array([nb[k_][0] for k_ in ids]);n2=np.array([nb[k_][1] for k_ in ids]);print('rim',len(ids))
    for _ in range(25):
        m_=.5*(qb[n1]+qb[n2]);qb[ids]=qb[ids]*.45+m_*.55
    D['rest'][ids]=qb[ids]
pickle.dump(D,open(who+'-rig.pkl','wb'))
P=np.vstack([D['Q']]);AF=np.vstack([Fs,D['F']['hair']]+([D['F']['skull']] if 'skull' in D['F'] else []));C=np.where((np.arange(len(P))[:,None]>=o)&(np.arange(len(P))[:,None]<o+len(v3)),[215,205,208],np.where(np.arange(len(P))[:,None]>=o,[210,160,150.],[236,200,188.])).astype(float)
c=(0,1.47,0) if who=='e' else (0,1.55,0)
cv2.imwrite('/tmp/o.jpg',np.hstack([plot(P,AF,C,v_,R=.2,c=c,S=620) for v_ in(0,45,90)]))
