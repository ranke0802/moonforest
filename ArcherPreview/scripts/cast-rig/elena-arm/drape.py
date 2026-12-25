# drape.py : 위팔의 방향(들림 15도 x 방위 15도)마다 망토 관절의 자리를 푼다: 소매와 몸통 밖에 있고, 늘어나지 않고, 이웃과 고르게, 아래로 처지게. -> n/drape.npz
import sys,os,json,time;sys.path.insert(0,'/home/claude/joints/arm');sys.path.insert(0,'/home/claude/joints/arm/n');os.chdir('/home/claude/joints/arm')
import build as BD
from build import *
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.spatial.transform import Rotation as Ro
z=np.load('n/prep.npz');P,I,cap,l_,v_,ok_,Wo=z['P'],z['I'],z['cap'],z['l'],z['v'],z['ok'],z['W'];env=lambda k,d:float(os.environ.get(k,d))
COLS=np.array([20,48,70,92,114,137,160.]);ROWR=np.array([.34,.67,1.]) if env('R3',1) else np.array([.5,1.]);nc,nr=len(COLS),len(ROWR);J_=nc*nr
LIFT=np.arange(0,166,15.);AZ=np.arange(-120,181,15.);dirs_=np.array([(a,b_) for a in LIFT for b_ in AZ]);ND=len(dirs_)
ND_=lambda sg:np.stack([np.sin(np.radians(dirs_[:,0]))*np.cos(np.radians(dirs_[:,1]))*sg,-np.cos(np.radians(dirs_[:,0])),np.sin(np.radians(dirs_[:,0]))*np.sin(np.radians(dirs_[:,1]))],1)
def quad(d):return np.c_[d,d**2,d[:,[0]]*d[:,[1]],d[:,[1]]*d[:,[2]],np.ones(len(d))]
def data():
    D=[json.load(open('n/clips.json')),json.load(open('n/stage2.json')),json.load(open('n/ride.json'))];nm=D[0]['names'];lab=[r[0] for d in D for r in d['rows']];M=np.array([r[1] for d in D for r in d['rows']]).reshape(-1,len(nm),4,4);return nm,lab,M@np.linalg.inv(M[:,[0]])
def armof(s,nm,R):
    a=nm.index(s+'Arm');A=b.bind[b.ix[s+'Arm']][:3,3];E=b.bind[b.ix[s+'ForeArm']][:3,3];h=lambda p,m:np.einsum('a,nab->nb',np.r_[p,1],m)[:,:3];An=h(A,R[:,a]);d=unit(h(E,R[:,a])-An);return A,E,An,d
def twist_of(s,nm,R):
    a=nm.index(s+'Arm');A=b.bind[b.ix[s+'Arm']][:3,3];E=b.bind[b.ix[s+'ForeArm']][:3,3];u=unit(E-A);M3=R[:,a,:3,:3].transpose(0,2,1);M3=M3/np.linalg.norm(M3,axis=1,keepdims=True);d=M3@u;cr=np.cross(np.repeat(u[None],len(d),0),d);sn=np.linalg.norm(cr,axis=1);sw=Ro.from_rotvec(cr/np.maximum(sn,1e-9)[:,None]*np.arctan2(sn,d@u)[:,None]);q=(sw.inv()*Ro.from_matrix(M3)).as_quat();t=2*np.arctan2(q[:,:3]@u,q[:,3]);return np.arctan2(np.sin(t),np.cos(t))
def used_(I):
    u=np.zeros(len(P),bool);u[I.ravel()]=1;return u
def outer(V,Ic,cand):
    from room import ray
    c=np.c_[V[cand,0]*.55,V[cand,1],0*cand-.014];d=V[cand]-c;d[:,1]+=.25*np.linalg.norm(d,axis=1);d=unit(d);return ray(V[cand]+d*.0015,d,V,Ic)>.025
wd=weld(P)
def layout(s,sg):   # 점마다 관절의 몫
    k=np.flatnonzero(cap&used_(I)&(P[:,0]*sg>0));X=P[k];th=np.degrees(np.arctan2(np.abs(X[:,0]),X[:,2]+.014))
    # 목 언저리: 망토 아닌 점과 이어진 윗단. 밑단: 둘레마다 가장 낮은 점
    capw=np.zeros(wd.max()+1,bool);capw[wd[cap]]=1;mix=I[(cap[I].any(1))&~cap[I].all(1)];q=np.unique(mix);q=q[~cap[q]];top=q[(P[q,1]>1.215)&(P[q,0]*sg>-.03)]
    tt=np.degrees(np.arctan2(np.abs(P[top,0]),P[top,2]+.014));ylow=np.interp(tt,[0,45,60,120,135,180],[1.235,1.24,1.30,1.30,1.235,1.21]);top=top[P[top,1]>ylow]
    hem=[];bins=np.arange(0,181,10)
    for a in bins:
        m=np.abs(th-a)<9
        if m.any():hem.append(X[m][X[m][:,1].argmin()])
    hem=np.array(hem);hs=np.linspace(0,len(hem)-1,120);hem=np.stack([np.interp(hs,np.arange(len(hem)),hem[:,c]) for c in range(3)],1)
    dn=cKDTree(P[top]).query(X,k=3)[0].mean(1);dh=cKDTree(hem).query(X)[0];off_=.012-.010*np.interp(th,[35,50,130,150],[0,1,1,0]);rho=(dn-off_).clip(0)/((dn-off_).clip(0)+dh+1e-6)
    rows=np.r_[0,ROWR];B=np.zeros((len(k),J_))
    ci=np.interp(th,COLS,np.arange(nc));c0=np.minimum(np.floor(ci).astype(int),nc-2);cf=ci-c0;cf=cf*cf*(3-2*cf)*.5+cf*.5
    ri=np.interp(rho,rows,np.arange(nr+1));r0=np.minimum(np.floor(ri).astype(int),nr-1);rf=ri-r0
    back=1-.5*ss(150,180,th) # 뒤 가운데는 두 쪽이 만난다: 옛 살대로 가슴이 잡는다
    for r_,w_ in((r0,1-rf),(r0+1,rf)):
        m=r_>0
        for c_,g_ in((c0,1-cf),(c0+1,cf)):np.add.at(B,(np.flatnonzero(m),(c_*nr+r_-1)[m]),(w_*g_*back)[m])
    ou=outer(P,I[cap[I].all(1)],k);io=np.flatnonzero(ou);dd,jj=cKDTree(X[io]).query(X,k=5);gg=1/(dd+.002)**2;gg/=gg.sum(1,keepdims=True);Bs=np.einsum('nk,nkj->nj',gg,B[io][jj]);inn=~ou&(dd[:,0]<.03);B[inn]=Bs[inn]
    # 관절의 자리: 그 몫이 큰 점들의 가운데
    C=(B**2).T@X/np.maximum((B**2).sum(0),1e-9)[:,None]
    F4=np.c_[B,1-B.sum(1)];o_=np.argsort(-F4,1)[:,4:];np.put_along_axis(F4,o_,0,1);F4/=F4.sum(1,keepdims=True);B=F4[:,:-1]
    return k,X,th,rho,B,C,P[top]
def solve(s,Lt,sg,IT):
    global ND
    nm,lab,R=data();A,E,An,d=armof(s,nm,R);co=np.linalg.lstsq(quad(d),An-A,rcond=None)[0]
    dn=ND_(sg);dA=quad(dn)@co;occ=np.zeros(ND);kn=np.argmax(d@dn.T,1);np.add.at(occ,kn,1)
    # 없는 방향은 어깨 자리도 조심스럽게: 가까운 있는 방향의 값
    hv=np.flatnonzero(occ>0);nr_=hv[np.argmax(dn@dn[hv].T,1)];far=np.degrees(np.arccos((dn*dn[nr_]).sum(1).clip(-1,1)));g=np.exp(-(far/25)**2)[:,None];dA=dA*g+dA[nr_]*(1-g);dA=dA.clip([-.02,-.03,-.05],[.02,.05,.06])
    wd_=np.where(occ>0,1.,np.where(far<20,.6,.15));AA=A+dA;SEL=np.flatnonzero(far<23)
    tw=twist_of(s,nm,R);wk=np.exp(-(np.degrees(np.arccos((dn@d.T).clip(-1,1)))/9.)**2)+1e-9*np.exp(-np.degrees(np.arccos((dn@d.T).clip(-1,1)))/9.);wk/=wk.sum(1,keepdims=True)
    mc,ms=wk@np.cos(tw),wk@np.sin(tw);TWm=np.arctan2(ms,mc);TWs=np.minimum(np.sqrt(np.maximum(0,-2*np.log(np.hypot(mc,ms).clip(1e-3,1)))),.8);kd_=wk@(An-A);has=np.exp(-(far/10)**2)[:,None];dA=dA*(1-has)+kd_*has;AA=A+dA;print('비틀림 평균(도)',np.degrees(TWm[occ>0]).round().astype(int)[::6],'퍼짐',np.degrees(TWs[occ>0]).round().astype(int)[::6])
    dA_all=dA;occ_all=occ;dn,dA,occ,wd_,AA=dn[SEL],dA[SEL],occ[SEL],wd_[SEL],AA[SEL];TWm,TWs=TWm[SEL],TWs[SEL];DD=dirs_[SEL];ND=len(SEL);back_=np.full(len(dirs_),-1);back_[SEL]=np.arange(ND)
    k,X0,th,rho,B0,C,topP=layout(s,sg);k_own,B_own=k,B0;fx=np.unique(I[np.isin(I,k).any(1)&~cap[I].all(1)]);fx=np.setdiff1d(fx,k);fx=fx[~np.isin(l_[fx],(1,33))];k=np.r_[k,fx];X0=P[k];B0=np.vstack([B0,np.zeros((len(fx),J_))]);out0=outer(P,I[np.isin(I,k).all(1)],k)
    q=wd[k];uq,first,inv=np.unique(q,return_index=True,return_inverse=True);X=X0[first];B=B0[first];n=len(X);on=np.zeros(n,bool);on[inv[out0]]=1
    idx=np.full(len(P),-1);idx[k]=inv;F=idx[I[(idx[I]>=0).all(1)]];Ed=np.unique(np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0);Ed=Ed[Ed[:,0]!=Ed[:,1]];L0=np.linalg.norm(X[Ed[:,0]]-X[Ed[:,1]],axis=1);Ed,L0=Ed[L0>2e-3],L0[L0>2e-3]
    print(s,'점',n,'바깥',on.sum(),'면',len(F),'모서리',len(Ed),'관절',J_,'방향',ND)
    u=unit(E-A);f=np.array([0,0,1.]);f=unit(f-(f@u)*u);o=np.cross(f,u);o*=np.sign(o[0]*sg)
    ph_=np.linspace(-np.pi,np.pi,73);rt=np.array([r[0] for r in ROWS]+[27.]);Rg=np.stack([radius(r[1],ph_) for r in ROWS]+[radius((3.7,3.7,4.5,3.7),ph_)])
    def Rs(t,ph):
        i=np.clip(np.searchsorted(rt,t)-1,0,len(rt)-2);g=np.clip((t-rt[i])/(rt[i+1]-rt[i]),0,1);j=(ph+np.pi)/(2*np.pi)*72;j0=np.clip(np.floor(j).astype(int),0,71);h=j-j0;return (Rg[i,j0]*(1-h)+Rg[i,j0+1]*h)*(1-g)+(Rg[i+1,j0]*(1-h)+Rg[i+1,j0+1]*h)*g
    # 팔이 넘어간 회전 (바인드의 팔 방향 -> d), 열 벡터 규약
    cr=np.cross(np.repeat(u[None],ND,0),dn);sn=np.linalg.norm(cr,axis=1);cs=dn@u;SW=Ro.from_rotvec(cr/np.maximum(sn,1e-9)[:,None]*np.arctan2(sn,cs)[:,None]);SM_=SW.as_matrix()
    # 처음 자리: 옆 기둥은 팔을 따라, 앞뒤는 덜
    side=np.exp(-((COLS-92)/38.)**2);sh=np.array([side[c]*(.35+.65*ROWR[r]) for c in range(nc) for r in range(nr)])
    ang=np.arctan2(sn,cs);cap_ang=np.minimum(ang,1.75);Rj=np.stack([Ro.from_rotvec(cr/np.maximum(sn,1e-9)[:,None]*(cap_ang*h)[:,None]).as_matrix() for h in sh],1)
    Tj=np.einsum('djab,djb->dja',Rj,(C-A)[None].repeat(ND,0))+AA[:,None]*sh[None,:,None]+A*(1-sh)[None,:,None]-C
    WF=os.environ.get('WARM');
    if WF and os.path.exists(WF+Lt+'.npz'):w0_=np.load(WF+Lt+'.npz');Rj=w0_['R'][SEL];Tj=w0_['T'][SEL];print('이어서',np.abs(w0_['C']-C).max())
    qb=X-A;tb=100*qb@u;qb=qb-(qb@u)[:,None]*u;eb=unit(qb)
    pts=np.r_[0*X];onF=on[F].all(1);Fo=F[onF];ar=np.linalg.norm(np.cross(X[Fo[:,1]]-X[Fo[:,0]],X[Fo[:,2]]-X[Fo[:,0]]),axis=1)*5000;br=[]
    for f_,a_ in zip(Fo,ar):
        for w_ in ([(1/3,1/3,1/3)] if a_<1.2 else [(.6,.2,.2),(.2,.6,.2),(.2,.2,.6),(.5,.5,0),(0,.5,.5),(.5,0,.5)] if a_<6 else [(i/4,j/4,1-i/4-j/4) for i in range(5) for j in range(5-i) if max(i,j,4-i-j)<4]):
            q_=np.zeros(n);np.add.at(q_,f_,w_);br.append(q_)
    br=np.unique(np.round(np.array(br),4),axis=0);print('면 속 표본',len(br));S=csr_matrix(np.vstack([np.eye(n),br]).astype('f4'));Xs=S@X;onS=np.r_[on,np.ones(len(br),bool)];ebS=unit(S@eb)
    # 몸통
    TR=I[np.isin(l_[I[:,0]],(11,16))];bar=np.array([[1,1,1],[4,1,1],[1,4,1],[1,1,4],[2,2,.2],[.2,2,2],[2,.2,2]],float);bar/=bar.sum(1,keepdims=True);TP=np.einsum('sk,fkb->fsb',bar,P[TR]).reshape(-1,3);nT=np.cross(P[TR[:,1]]-P[TR[:,0]],P[TR[:,2]]-P[TR[:,0]]);nT=unit(nT);cT=P[TR].mean(1)*[1,0,1]-np.array([0,0,-.005]);nT*=np.sign((nT*cT).sum(1,keepdims=True));TN=np.repeat(nT,len(bar),0);kd=cKDTree(TP)
    GF='n/bodygrid.npz';g0,gh=np.array([-.36,.86,-.30]),.006;gn=np.array([121,96,100])
    if os.path.exists(GF):SG=np.load(GF)['g']
    else:
        gx=np.stack(np.meshgrid(*[np.arange(m)*gh for m in gn],indexing='ij'),-1).reshape(-1,3)+g0;dd,qq=kd.query(gx,k=3,distance_upper_bound=.07);q2=qq.clip(0,len(TP)-1);gg=1/(np.where(np.isfinite(dd),dd,1)+1e-3)**2;gg/=gg.sum(1,keepdims=True);nn=(TN[q2]*gg[:,:,None]).sum(1);s_=(((gx[:,None]-TP[q2])*TN[q2]).sum(2)*gg).sum(1);s_[~np.isfinite(dd[:,0])]=.07;SG=np.c_[s_,unit(nn)*np.isfinite(dd[:,:1])].astype('f4').reshape(*gn,4);np.savez_compressed(GF,g=SG)
    g0f=g0.astype('f4')
    def body(Y):
        Y=Y.astype('f4');i=np.rint((Y-g0f)/gh).astype(int).clip(0,gn-1);v=SG[i[...,0],i[...,1],i[...,2]];n_=v[...,1:];return v[...,0]+((Y-(i.astype('f4')*np.float32(gh)+g0f))*n_).sum(-1),n_
    b0,_=body(Xs);b0=np.minimum(b0,env('BM',.009))
    r0dep=None
    MO,MI=env('MO',.9),env('MI',.35);marg=np.where(onS,np.interp(100*(Xs-A)@u,[1,8],[.5,MO]),MI)
    wrp=lambda x:(x+np.pi)%(2*np.pi)-np.pi;pp=Ro.from_rotvec(u*.3).apply(f);TS=np.sign(pp@o)
    NT=62;tb=np.arange(NT)*.5-4.25;pb=(np.arange(72)+.5)*2*np.pi/72-np.pi;Tb,Pb=np.meshgrid(tb,pb,indexing='ij');shr=np.interp(np.clip((Tb-1.5)/(100*np.linalg.norm(E-A)-4.5),0,1),[0,.25,.5,.75,1],[0,.15,.4,.7,1]);fd=np.interp(tb,[-4.2,-2.6],[0,1])
    CR=(np.maximum.reduce([Rs(np.repeat(Tb[None],ND,0),wrp(Pb[None]-TS*shr[None]*(TWm+q_*TWs)[:,None,None])) for q_ in(-1,0,1)])*fd[None,:,None]).astype('f4');FT4=fd.astype('f4');Di=np.arange(ND)[:,None];SM4=SM_.astype('f4');AA4=AA[:,None].astype('f4');u4,o4,f4_=u.astype('f4'),o.astype('f4'),f.astype('f4');marg4=marg.astype('f4');EB4=(env('EB',1.2)*ebS).astype('f4')
    def coll(Y):
        Y=Y.astype('f4');v=np.matmul(Y-AA4,SM4);t=100*(v@u4);w=v-(v@u4)[...,None]*u4;r=100*np.sqrt((w*w).sum(2))+1e-6;ph=np.arctan2(w@o4,w@f4_)
        ti=((t+4.5)*2).astype(int).clip(0,NT-1);pi_=((ph+np.pi)*(72/(2*np.pi))).astype(int).clip(0,71);rad=CR[Di,ti,pi_]+marg4*FT4[ti];dep=np.where(t<26,rad-r,0).clip(0)
        dr=w/(r[...,None]/100)+EB4;dr=dr-(dr@u4)[...,None]*u4;dr/=np.sqrt((dr*dr).sum(2))[...,None]+1e-6;return dep,np.matmul(dr,SM4.transpose(0,2,1))
    # 이웃 관절끼리 잇는 점: 두 관절 사이의 가운데와 거기서 3cm 떨어진 셋
    VA,VB,VP=[],[],[]
    id_=lambda c,r:c*nr+r
    for c in range(nc):
        for r in range(nr):
            a=id_(c,r)
            for bb,p in(([(id_(c+1,r),(C[a]+C[id_(c+1,r)])/2)] if c<nc-1 else [])+([(id_(c,r+1),(C[a]+C[id_(c,r+1)])/2)] if r<nr-1 else [])+([(-1,topP[np.linalg.norm(topP-C[a],axis=1).argmin()])] if r==0 else [])+([(-1,C[a]*[0,1,1]+[0,0,-.02])] if c==nc-1 else [])):
                for off in np.vstack([np.zeros(3),np.eye(3)*.03]):VA.append(a);VB.append(bb);VP.append(p+off)
    VA,VB,VP=np.array(VA),np.array(VB),np.array(VP);tet=np.vstack([np.zeros(3),np.eye(3)*.05])
    wv=np.where(VB<0,env('KP',.6),1.)
    # 방향의 이웃
    DI=back_.reshape(len(LIFT),len(AZ));De=np.vstack([np.c_[DI[:-1].ravel(),DI[1:].ravel()],np.c_[DI[:,:-1].ravel(),DI[:,1:].ravel()]]);sl=np.r_[np.ones(DI[:-1].size),1/np.maximum(np.sin(np.radians(np.repeat(LIFT,len(AZ)-1))),.12)];ok2=(De>=0).all(1);De,sl=De[ok2],sl[ok2]
    CW,KS,KE,KD,KG,KR=env('CW',60),env('KS',12),env('KE',.7),env('KD',.35),env('KG',.03),env('KR',.01);cm=100.
    mR=np.zeros((ND,J_,6));vR=np.zeros((ND,J_,6));lr0=env('LR',.25);t0=time.time()
    D3=wd_[:,None,None].astype('f4');f4='f4';WB=(B[:,:,None]*(X[:,None]-C[None])).reshape(n,J_*3).astype(f4);Bf=B.astype(f4);X0w=(X*(1-B.sum(1))[:,None])[None].astype(f4);EI=csr_matrix((np.r_[np.ones(len(Ed)),-np.ones(len(Ed))].astype(f4),(np.r_[np.arange(len(Ed)),np.arange(len(Ed))],np.r_[Ed[:,0],Ed[:,1]])),shape=(len(Ed),n));EIT=EI.T.tocsr();ST_=S.T.tocsr()
    def cr3(a,b_):return np.stack([a[...,1]*b_[...,2]-a[...,2]*b_[...,1],a[...,2]*b_[...,0]-a[...,0]*b_[...,2],a[...,0]*b_[...,1]-a[...,1]*b_[...,0]],-1)
    spm=lambda Mx,Y:(Mx@Y.transpose(1,0,2).reshape(Y.shape[1],-1)).reshape(-1,ND,3).transpose(1,0,2)
    for it in range(IT):
        # y = X w0 + Σ w (R (X-c) + c + t)
        Yv=np.matmul(WB,Rj.transpose(0,1,3,2).reshape(ND,J_*3,3).astype(f4))+np.matmul(Bf,(C[None]+Tj).astype(f4))+X0w
        Ys=spm(S,Yv);G=np.zeros_like(Ys)
        dep,dr=coll(Ys);Ec=(dep**2).sum();G-=2*CW*dep[...,None]*dr*D3
        sd,sn_=body(Ys);lk=((b0-sd)*cm).clip(0);lk=np.where(B.sum(1)[None]>.02,lk[:,:n],0) if 0 else lk;Eb=(lk**2).sum();G-=2*CW*lk[...,None]*sn_*D3
        Gv=spm(ST_,G)
        e=spm(EI,Yv);L=np.linalg.norm(e,axis=2)+1e-9;st=(L-L0*np.where(L>L0,env('ST',1.06),.97))*cm;st=np.where((L>L0*env('ST',1.06)),st,np.where(L<L0*.97,env('KC',.12)*st,0));Es=(st**2).sum();ge=(2*KS*st/L)[...,None]*e*D3
        Gv=Gv+spm(EIT,ge)
        Gv[...,1]+=KG*20
        Gv=Gv.astype(f4);gT=np.matmul(Bf.T,Gv).astype(float);MM=np.matmul(WB.T,Gv).reshape(ND,J_,3,3);MM=np.matmul(Rj,MM);gW=np.stack([MM[...,1,2]-MM[...,2,1],MM[...,2,0]-MM[...,0,2],MM[...,0,1]-MM[...,1,0]],-1)
        # 이웃 관절
        qa=np.einsum('dvab,vb->dva',Rj[:,VA],VP-C[VA]);ya=qa+C[VA]+Tj[:,VA];mB=VB>=0;vb=VB.clip(0);qbv=np.einsum('dvab,vb->dva',Rj[:,vb],VP-C[vb]);yb=np.where(mB[None,:,None],qbv+C[vb]+Tj[:,vb],VP[None]);r_=(ya-yb)*cm;Ee=(r_**2).sum();gr=2*KE*r_*wv[None,:,None]*D3
        for (ix_,qq,sg_) in((VA,qa,1),(VB,qbv,-1)):
            m=ix_>=0;t_=cr3(qq[:,m],gr[:,m]*sg_);np.add.at(gT,(slice(None),ix_[m]),gr[:,m]*sg_);np.add.at(gW,(slice(None),ix_[m]),t_)
        # 방향의 이웃, 제자리
        qt=np.einsum('djab,kb->djka',Rj,tet);yt=qt+Tj[:,:,None];rd=(yt[De[:,0]]-yt[De[:,1]])*cm;gd=2*KD*rd*sl[:,None,None,None]*np.sqrt(wd_[De[:,0]]*wd_[De[:,1]])[:,None,None,None];gt=np.zeros_like(yt);np.add.at(gt,De[:,0],gd);np.add.at(gt,De[:,1],-gd);gt+=2*KR*(yt-tet)*cm*(wd_*np.interp(DD[:,0],[0,15,30,45],[40,40,8,1]))[:,None,None,None];gT+=gt.sum(2);gW+=cr3(qt,gt).sum(2)
        # 걸음: 옮김은 cm, 돌림은 0.1라디안 = 1cm
        g6=np.concatenate([gT/wd_[:,None,None],gW*10/wd_[:,None,None]],2);mR=.9*mR+.1*g6;vR=.98*vR+.02*g6**2;lr=lr0*(1 if it<IT*.5 else .35 if it<IT*.8 else .1);stp=lr*(mR/(1-.9**(it+1)))/(np.sqrt(vR/(1-.98**(it+1)))+1e-3)
        Tj=Tj-stp[...,:3]/100;Rj=Ro.from_rotvec((-stp[...,3:]*.1).reshape(-1,3)).as_matrix().reshape(ND,J_,3,3)@Rj
        if it%40==0 or it==IT-1:
            dd=(dep-marg).clip(0)*(onS)[None];hvv=occ>0;print(f'{it:4d} {time.time()-t0:4.0f}s 충돌 {Ec:.0f} 몸통 {Eb:.0f} 늘어남 {Es:.0f} 이웃 {Ee:.0f} | 있는 방향: 소매 속 {(dd[hvv]>.05).sum()/hvv.sum():.1f}점 깊이 {dd[hvv].max():.2f} 몸통 {lk[hvv].max():.2f} 늘어난 {((L-L0)[hvv]*cm).max():.1f}cm',flush=True)
    dd=(dep-marg).clip(0)*(onS)[None]
    hd=(dd*((occ>0)&(DD[:,0]<116))[:,None])
    for q_ in np.argsort(-hd.max(0))[:12]:
        i=hd[:,q_].argmax();print('   점',Xs[q_].round(3),'고정 몫',(S@(1-B.sum(1)))[q_].round(2),'t',(100*(Xs[q_]-A)@u).round(1),'깊이',hd[i,q_].round(2),'@',DD[i])
    for i in np.argsort(-dd.max(1)*(occ>0))[:10]:print('  들림',DD[i,0],'방위',DD[i,1],'프레임',int(occ[i]),'소매',dd[i].max().round(2),'몸통',lk[i].max().round(2))
    near_=[int(np.argmax(dn@v)) for v in ND_(sg)];Rj=Rj[near_];Tj=Tj[near_];dA=dA[near_];occ=occ_all;ND=len(dirs_)
    return dict(k=k_own,B=B_own,C=C,R=Rj,T=Tj,co=co,dA=dA,occ=occ,th=th,rho=rho)
if __name__=='__main__':
    res={}
    s,Lt,sg=dict(L=('Left','L',1),R=('Right','R',-1))[sys.argv[1]];r=solve(s,Lt,sg,int(env('IT',500)));np.savez(f'n/drape{Lt}.npz',dirs=dirs_,LIFT=LIFT,AZ=AZ,COLS=COLS,ROWR=ROWR,**r)
