# pack.py OUT.glb DATA.js : 풀린 자리(drapeL/R.npz)로 관절과 살 붙임을 새로 쓰고, 표를 자바스크립트 자료로 싼다
import sys,os,json,base64;sys.path.insert(0,'/home/claude/joints/arm');sys.path.insert(0,'/home/claude/joints/arm/n');os.chdir('/home/claude/joints/arm')
OUT_,DATA=sys.argv[1],sys.argv[2];sys.argv=['x'];KP=int(os.environ.get('PC','16'))
from drape import *
from scipy.spatial.transform import Rotation as Ro
OUT=OUT_;BD.OUT=OUT;NJ=BD.NEWJ;keepj=[q for q in NJ if not q['name'].startswith('arm_de')];NJ.clear();NJ.extend(keepj)
# u0..u3의 이름은 elena의 것으로 (arm-anatomy.js가 타락한 엘레나로 잘못 알지 않게)
base=b.J;J=list(base);map_={}
for q in NJ:
    old=q['name'];q['name']=old.replace('arm_u','sleeve_u');map_[BD.ix[old]]=len(J);J.append(q['name'])
W=np.zeros((len(P),len(J)+2*J_));W[:,:len(base)]=Wo[:,:len(base)]
for a,c in map_.items():W[:,c]=Wo[:,a]
assert abs(Wo[:,[i for i,n in enumerate(BD.J) if n.startswith('arm_de')]]).max()==0
touched=z['touched'].copy();N=z['N'];uvn=z['uv'];side={};L_=[]
TV=np.unique(I[np.isin(l_[I[:,0]],(11,16))]);tn=np.zeros((len(P),3));_f=I[np.isin(l_[I[:,0]],(11,16))];_n=np.cross(P[_f[:,1]]-P[_f[:,0]],P[_f[:,2]]-P[_f[:,0]]);_c=P[_f].mean(1)*[1,0,1]+[0,0,.005];_n*=np.sign((_n*_c).sum(1,keepdims=True))
for q_ in range(3):np.add.at(tn,_f[:,q_],_n)
tn=unit(tn)
def guard(C,sg):   # 관절마다 그 밑의 몸 한 점: [관절, 쉬는 틈, 법선(가슴 틀), (뼈, 몫, 그 뼈 안의 자리)...]
    out=[];bn=['Spine2','Spine1','Spine','cloth_waist','Hips']
    for j in range(J_):
        if j%nr<1 and j//nr<5 or j//nr in(2,3):continue
        for dy in((-.035,0,.035) if j//nr>4 else (0,)):
            d_=np.linalg.norm(P[TV]-C[j]-[0,dy,0],axis=1);v=TV[d_.argmin()];n=tn[v]*[1,0,1];n/=np.linalg.norm(n);gap=float((C[j]-P[v])@n);w=[(q,b.W[v][b.ix[q]]) for q in bn if b.W[v][b.ix[q]]>.04];tot=sum(x for _,x in w);row=[j,round(gap,4),*np.round(n,4).tolist()]
            for q,x in w:row+=[bn.index(q),round(float(x/tot),3),*np.round((np.linalg.inv(b.bind[b.ix[q]])@np.r_[P[v],1])[:3],5).tolist()]
            out.append(row)
    print('몸 점',len(out),'틈 cm',[round(r[1]*100,1) for r in out]);return out
capi=b.ix['cloth_cape'];chi=[b.ix[n] for n in('Spine2','Spine1','Spine')]
FULL=np.arange(-180,180,15.);full=np.array([(a,q) for a in LIFT for q in FULL])
for s,Lt,sg in(('Left','L',1),('Right','R',-1)):
    r=np.load(f'n/drape{Lt}.npz');k,B,C,R_,T_,dA=(r[x] for x in('k','B','C','R','T','dA'));occ=r['occ']
    kc=(b.W[k][:,capi]/np.maximum(b.W[k][:,[capi]+chi].sum(1),1e-6)).clip(0,1);kj=(B*b.W[k][:,[capi]]).sum(0)/np.maximum(B.sum(0),1e-6)*np.repeat([.4,.4,1,1,1,1,1],nr);kj=np.where(kj<.05,0,kj)
    ou=outer(P,I[cap[I].all(1)],k);io=np.flatnonzero(ou);dd_,jj=cKDTree(P[k][io]).query(P[k],k=5);gg=1/(dd_+.002)**2;gg/=gg.sum(1,keepdims=True);inn_=~ou&(dd_[:,0]<.035);kc=np.where(inn_,(gg*kc[io][jj]).sum(1),kc)
    j0=len(J)
    for j in range(J_):
        q=[];BD.J=J;BD.ix={n:i for i,n in enumerate(J)};BD.NEWJ=NJ;joint_name=f'drape_{Lt}{j//nr}{j%nr}'
        M=np.eye(4);M[:3,3]=C[j];Lm=np.linalg.inv(b.bind[b.ix['Spine2']])@M;NJ.append(dict(name=joint_name,parent='Spine2',t=Lm[:3,3].tolist(),r=Ro.from_matrix(Lm[:3,:3]).as_quat().tolist(),ibm=np.linalg.inv(M).T.ravel().tolist()));J.append(joint_name)
    th_=r['th'];m_=.5*ss(150,180,th_);far_=np.zeros((len(k),nr))
    for q_ in range(nr):far_[:,q_]=B[:,q_::nr].sum(1)/(1-m_)*m_
    OTH=globals().setdefault('OTH',[]);OTH.append((k,far_));rest_=(1-B.sum(1)-far_.sum(1)).clip(0);W[k]=0;W[k[:,None],np.arange(j0,j0+J_)[None]]=B;W[k,capi]=rest_*kc;W[k,chi[0]]=rest_*(1-kc);touched[k]=1
    # 표: 푼 방향은 그대로, 나머지는 가까운 방향에서 퍼뜨린다
    v=lambda D,sg_:np.stack([np.sin(np.radians(D[:,0]))*np.cos(np.radians(D[:,1]))*sg_,-np.cos(np.radians(D[:,0])),np.sin(np.radians(D[:,0]))*np.sin(np.radians(D[:,1]))],1)
    hv=np.flatnonzero(occ>0);dd=np.degrees(np.arccos((v(dirs_,sg)@v(dirs_[hv],sg).T).max(1).clip(-1,1)));good=np.flatnonzero(dd<23)
    Vf,Vg=v(full,sg),v(dirs_[good],sg);c_=Vf@Vg.T;near=good[c_.argmax(1)];fix=np.degrees(np.arccos(c_.max(1).clip(-1,1)))<1
    Q=Ro.from_matrix(R_[near].reshape(-1,3,3)).as_quat().reshape(len(full),J_,4);Q*=np.sign(Q[...,3:]+1e-12);Z=np.concatenate([T_[near]*10,Q[...,:3],Q[...,3:]-1],2).reshape(len(full),-1);Z=np.c_[Z,dA[near]*10]
    for _ in range(200):
        G=Z.reshape(len(LIFT),len(FULL),-1);H=(np.roll(G,1,1)+np.roll(G,-1,1)+np.r_[G[:1],G[:-1]]+np.r_[G[1:],G[-1:]])/4;Z=np.where(fix[:,None],Z,H.reshape(len(full),-1))
    Z=Z.reshape(len(LIFT),len(FULL),-1);Z[0]=Z[0].mean(0);Zf=Z.reshape(len(full),-1);mu=Zf[0].copy()
    U,S_,Vt=np.linalg.svd(Zf-mu,full_matrices=False);co=U[:,:KP]*S_[:KP];rec=co@Vt[:KP]+mu;e=np.abs(rec-Zf)[:,:J_*7].reshape(-1,J_,7)[...,:3].max()*100/10;print(s,'성분',KP,'자리 오차 최대 cm',e.round(2),'평균',np.abs(rec-Zf)[:,:J_*7].reshape(-1,J_,7)[...,:3].mean()*10)
    q16=lambda a:(lambda m:(base64.b64encode(np.round(a/m*32767).astype('<i2').tobytes()).decode(),float(m)))(np.abs(a).max())
    share=np.repeat([.8,1,1,1,1,1,.5],nr)*np.tile([1.45,1.15,1.],nc)
    side[Lt]=dict(lean=[round(float(x),3) for x in np.repeat([1,.8,.5,.4,.5,.9,1],nr)*0],body=guard(C,sg),shoulder=[round(float(x),5) for x in b.bind[b.ix[s+'Arm']][:3,3]-b.bind[b.ix['Spine2']][:3,3]],grid=q16(co),ways=q16(Vt[:KP]),mean=[round(float(x),5) for x in mu],trail=[round(float(x),3) for x in kj],share=[round(float(x),3) for x in share]);L_.append((k,B,C,R_,T_,dirs_,occ,J_))
# 등 한가운데는 두 쪽의 끝 기둥이 반씩 잡는다
for (k,far_),Lo in zip(OTH,'RL'):
    for q_ in range(nr):W[k,J.index(f'drape_{Lo}{nc-1}{q_}')]+=far_[:,q_]
# 어떤 방향에서 크게 늘어나는 이음 면은 걷는다
drop=np.zeros(len(I),bool);cp=np.zeros(len(P),bool)
for (k,*_ ) in L_:cp[k]=1
for (k,B,C,R_,T_,D_,occ,_),sg in zip(L_,(1,-1)):
    F=np.flatnonzero(np.isin(I,k).any(1));vs=np.unique(I[F]);pos=np.full(len(P),-1);pos[vs]=np.arange(len(vs));Bv=np.zeros((len(vs),J_));Bv[pos[k]]=B;X=P[vs];g_=np.flatnonzero(occ>0)
    Y=X[None]*(1-Bv.sum(1))[None,:,None]+np.einsum('nj,djab,njb->dna',Bv,R_[g_],X[:,None]-C[None],optimize=True)+np.einsum('nj,dja->dna',Bv,C[None]+T_[g_]);f=pos[I[F]];hi=np.zeros(len(F));hw=occ[g_]
    for a,c in((0,1),(1,2),(2,0)):hi=np.maximum(hi,(np.linalg.norm(Y[:,f[:,a]]-Y[:,f[:,c]],axis=2)-np.linalg.norm(X[f[:,a]]-X[f[:,c]],axis=1)).max(0))
    mixed=~cp[I[F]].all(1);from room import ray
    c3=P[I[F]].mean(1);b3=np.c_[c3[:,0]*.55,c3[:,1],0*c3[:,0]-.014];d3=unit(c3-b3);far=np.full(len(F),0.);q3=np.flatnonzero((hi>.025)&mixed);far[q3]=ray(c3[q3]+d3[q3]*.002,d3[q3],P,I[np.isin(l_[I[:,0]],(1,33),invert=True)]);low_=np.where(cp[I[F]],9,P[I[F]][:,:,1]).min(1)<1.2;thin=np.linalg.norm(np.cross(P[I[F]][:,1]-P[I[F]][:,0],P[I[F]][:,2]-P[I[F]][:,0]),axis=1)*5000<.6;bad=(hi>.02)&mixed&((far<.05)|low_&thin);print('겉이라 남긴 이음 면',((hi>.025)&mixed&~bad).sum(),'최대',hi[mixed&~bad].max().round(3));print('이음 면',mixed.sum(),'걷음',bad.sum(),'망토 면 늘어남>2.5cm',((hi>.025)&~mixed).sum());drop[F[bad]]=1
# 안감을 조금 안으로 (밑단 2cm는 그대로)
from room import ray
kk=np.flatnonzero(cp);Xk=P[kk];c4=np.c_[Xk[:,0]*.55,Xk[:,1],0*Xk[:,0]-.014];d4=unit(Xk-c4);t4=ray(Xk+d4*.0015,d4,P,I[cp[I].all(1)]);an=np.round(np.degrees(np.arctan2(Xk[:,0],Xk[:,2]))/12).astype(int);hemy={a:Xk[an==a,1].min() for a in np.unique(an)};up4=np.array([y-hemy[a] for y,a in zip(Xk[:,1],an)]);mv=np.zeros(wd.max()+1);np.maximum.at(mv,wd[kk],((t4<.016)&(up4>.02))*ss(.02,.045,up4)*float(os.environ.get('LI','.0055')));ov=np.zeros(wd.max()+1,bool);np.logical_or.at(ov,wd[kk],t4>.03);mv[ov]=0;mv[np.load('n/isout.npy')]=0;mv=np.maximum(mv,np.load('n/inset.npy')) if os.path.exists('n/inset.npy') else mv;P[kk]-=d4*mv[wd[kk]][:,None];print('안으로 민 안감 점',int((mv[wd[kk]]>0).sum()))
if os.path.exists('n/dropped.npy'):q9=np.load('n/dropped.npy');s9={tuple(f) for f in q9};m9=np.array([tuple(f) in s9 for f in I]);print('걷은 안감 면',m9.sum());drop|=m9
# 전에는 망토에 가려 있던 옆구리의 칠해진 그늘(그 밑의 맨 크림색과 톱니로 갈라져 보인다): 그 면들만 쓰지 않던 점으로 옮겨 달고 크림색 자리를 보게 한다. 몸의 점은 그대로
I=I[~drop];drop=np.zeros(len(I),bool);tri=np.array([(i/8,j/8,1-i/8-j/8) for i in range(9) for j in range(9-i)]);cf=P[I].mean(1);cq=np.flatnonzero((l_[I[:,0]]==0)&~cap[I].any(1)&(np.abs(cf[:,0])>.055)&(np.abs(cf[:,0])<.125)&(cf[:,1]>1.085)&(cf[:,1]<1.2)&(cf[:,2]<.09))
sq=(tri@uvn[I[cq]])%1;kq=T[(sq[...,1]*1023).astype(int),(sq[...,0]*1023).astype(int)];mq=kq.mean((1,2));shade=cq[(mq<196)&(kq.mean(2).min(1)>90)&((kq[...,2]-kq[...,0]).mean(1)<52)&((kq[...,2]>kq[...,1]+12).mean(1)>.9)]
vq=np.unique(I[shade]);usedO=np.zeros(len(P),bool);usedO[I.ravel()]=1;spare=np.flatnonzero(~usedO&(cap|np.isin(l_,(1,33))))[:len(vq)];print('그늘진 면',len(shade),'점',len(vq),'빈 점',(~usedO).sum());assert len(spare)==len(vq)
to=np.arange(len(P));to[vq]=spare;W[spare]=0;W[spare,:len(base)]=Wo[vq,:len(base)];P[spare]=P[vq];N[spare]=N[vq];uvn[spare]=uvn[[14480,14481,14482]].mean(0);touched[spare]=1;I[shade]=to[I[shade]];print('자리',sorted({(round(float(x),2),round(float(y),2)) for x,y,_ in cf[shade]}))
BD.P,BD.N,BD.uv,BD.W,BD.J,BD.touched,BD.I=P,N,uvn,W,J,touched,I;BD.NEWJ=NJ
# 망토의 법선은 그대로 둔다(모양이 그대로이므로)
BD.write()
open(DATA,'w').write('// Where the joints of the apprentice\'s short cape lie for each way her upper arm points (cape-drape.js reads it). Made by scripts/cast-rig/elena-arm/ (drape.py, pack.py):\n// for every 15 degrees of lift and of bearing the cloth was laid over the new sleeve: out of the arm and the body, not stretched, hanging. 16 bit numbers, base64.\n'
 f'export default Object.freeze({{lifts:{len(LIFT)},bearings:{len(FULL)},step:15,columns:{nc},rows:{nr},parts:{KP},\n bones:["Spine2","Spine1","Spine","cloth_waist","Hips"],\n'+''.join(f" {a}:Object.freeze({{gridMost:{d['grid'][1]:.6g},waysMost:{d['ways'][1]:.6g},mean:{json.dumps(d['mean'],separators=(',',':'))},shoulder:{json.dumps(d['shoulder'])},body:{json.dumps(d['body'],separators=(',',':'))},trail:{json.dumps(d['trail'],separators=(',',':'))},share:{json.dumps(d['share'],separators=(',',':'))},\n  grid:'{d['grid'][0]}',\n  ways:'{d['ways'][0]}'}}),\n" for a,d in side.items())+'});\n')
print(DATA,os.path.getsize(DATA))
