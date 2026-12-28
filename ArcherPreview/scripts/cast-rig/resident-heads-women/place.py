# place.py NAME [--look] : the generated head into the collar of the body that was there. Nothing is sewn where a collar stands round the neck: the neck goes down inside it. -> w/NAME-full.pkl, w/NAME-head.png (as build.py leaves them)
from base import *
from people import P as PEOPLE
import pickle,people
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
who=sys.argv[1];C=PEOPLE[who];O=HERE+'/w/'+who;B=part(C['dump'],0);H=Head(HERE+'/'+C['head']);S=C['S'];at=np.array(C['at']);nw=C['new'];raw,N,U,F=H.P.copy(),H.N.copy(),H.U.copy(),H.F.copy();pic=cv2.imread(O+'-paint.png');T=pic.shape[0]
col=np.median(np.stack([samp(H.tex,(U[F]*np.array(b)[None,:,None]).sum(1)) for b in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1)[:,::-1].astype(float);_,w=weld(raw,2e-6);G=w[F];K=w.max()+1
rec={}
if 'reshape' in C:raw,N,U,F,keep,rec=C['reshape'](people,raw,N,U,F,col,w,S,at);col=col[keep];_,w=weld(raw,2e-6);G=w[F];K=w.max()+1
from eyes import EYES,LASH
import lashes as LS
if LASH.get(who):raw=LS.flat(raw,U,F,H,O,C,S,at,EYES[who],LASH[who])
V=raw*S+at
# ---- the skin of face and neck, and the drawing's face over the generated one: one step of colour to the hands
hw=(B.W*np.isin(B.J,[k for k,n in enumerate(B.names) if n.endswith(':Head') or 'HeadTop' in n or n=='headfront'])).sum(1);J=len(B.names);HD,NK=B.names.index('mixamorig:Head'),B.names.index('mixamorig:Neck')
WB=np.zeros((len(B.P),J));np.add.at(WB,(np.repeat(np.arange(len(B.P)),4),B.J.ravel()),B.W.ravel())
a_=tones(B)[:,0][:,::-1];dm=np.array([x.replace('mixamorig:','') for x in B.names],object)[B.J[B.F[:,0],B.W[B.F[:,0]].argmax(1)]];ar=np.isin(dm,['LeftForeArm','RightForeArm','LeftHand','RightHand'])&(a_[:,0]-a_[:,2]>C.get('handskin',45))&(a_[:,0]>150)
m=raw[F].mean(1);h_=nw['eye']-nw['chin'];fc_=(np.abs(m[:,0]-nw['mid'])<.45*h_)&(m[:,1]>nw['chin']+.1*h_)&(m[:,1]<nw['eye']-.15*h_)&(m[:,2]>nw['front']-.6*h_);fs=samp(pic,U[F].mean(1))[:,::-1].astype(float)
print('skin R,G,B: hands',np.median(a_[ar],0).round(),int(ar.sum()),'face as made',np.median(fs[fc_],0).round());g=np.array(C.get('skin',(1,1,1)))
if (g!=1).any():
    pf=pic.astype(float);hm=np.load(O+'-hairmask.npy');sat=ss(.10,.30,(pf[...,2]-pf[...,0])/np.maximum(pf[...,2],1))*ss(120,170,pf[...,2])*(1-cv2.GaussianBlur(hm.astype('f4'),(0,0),1.));pic=(pf*(1+(g[::-1]-1)*sat[...,None])).clip(0,255).round().astype('u1')
if C.get('evenskin'):pic=LS.even(pic,H,O,C,S)
if 'blush' in C:pic=LS.blush(pic,H,O,C)
if 'touch' in C:pic=C['touch'](people,pic,H,O)
if LASH.get(who):pic=LS.draw(pic,H,O,C,S,at,EYES[who],LASH[who])
# round every island its colour goes on
from texmap import texmap
from scipy.ndimage import distance_transform_edt as edt
h_t=texmap(H,T)[0];d_t,i_t=edt(~h_t,return_indices=True);r_t=(~h_t)&(d_t<10);pic[r_t]=pic[i_t[0][r_t],i_t[1][r_t]]
# ---- the neck: below the cut nothing; what is above bends
skin=(col[:,0]>200)&(col[:,0]-col[:,2]>50);cx,cz=C['neckaxis'];low=C['neckcut'];r=np.hypot(m[:,0]-cx,m[:,2]-cz);neck=skin&(m[:,1]<nw['chin'])&(r<C.get('neckwide',.17));hmk=samp(np.load(O+'-hairmask.npy').astype('f4')[...,None],U[F].mean(1))[:,0]>.4;gone=(neck&(m[:,1]<low))|((m[:,1]<low+.03)&~hmk&~neck&(r<.27)&(col[:,2]<col[:,1]));F=F[~gone];col=col[~gone];neck=neck[~gone]
isn=np.zeros(K,bool);isn[w[F[neck]].ravel()]=1;nv=isn[w]
if 'slim' in C:   # inside the collar the neck is no wider than its hole
    y,k=C['slim'];s=np.interp(V[:,1],y,k)[nv];cX=at[0]+cx*S;cZ=at[2]+cz*S;V[nv,0]=cX+(V[nv,0]-cX)*s+np.interp(V[nv,1],y,C.get('shiftx',[0]*len(y)));V[nv,2]=cZ+(V[nv,2]-cZ)*s+np.interp(V[nv,1],y,C.get('shift',[0]*len(y)));V[nv,1]-=np.interp(V[nv,1],y,C.get('down',[0]*len(y)))
y0,y1=C['bend'];t=np.where(nv,ss(y0,y1,V[:,1]),1.);SP=B.names.index('mixamorig:Spine2');W=np.zeros((len(V),J));W[:,SP]=(1-t)**2;W[:,NK]=2*t*(1-t);W[:,HD]=t**2
# the neck inside the collar is held as the collar beside it is, or it would come through as she nods; from the collar's edge up it goes over to the head
if 'collar' in C:
    from scipy.spatial import cKDTree
    HT=[B.names.index(q) for q in('mixamorig:HeadTop_End','headfront')];WC=WB.copy();WC[:,HD]+=WC[:,HT].sum(1);WC[:,HT]=0;ax=C['axis'];y_,rr,up=C['collar'];Pb=B.P.astype(float);cb=samp(B.tex,B.U)[:,::-1].astype(float);on=(np.hypot(Pb[:,0]-ax[0],Pb[:,2]-ax[1])<rr)&(Pb[:,1]>y_-.10)&(Pb[:,1]<y_+.05)&C['iscloth'](cb);i=np.flatnonzero(on);i=np.concatenate([i,np.unique(B.F[on[B.F].all(1)])]);i=np.unique(i);t_=cKDTree(Pb[i]);rw=np.array(C.get('neckrows',[(.05,.24,.20),(.15,.22,.17),(.17,.17,.14),(.20,.13,.13),(.26,.10,.125),(.30,.07,.12)]));skinv=np.zeros(K,bool);skinv[w[F[skin[~gone]]].ravel()]=1;hq=np.zeros(K,bool);hq[w[F[~skin[~gone]]].ravel()]=1;v=np.flatnonzero(nv|((skinv&~hq)[w]&(raw[:,1]<rw[-1,0])&(raw[:,2]<np.interp(raw[:,1],rw[:,0],rw[:,1]))&(np.abs(raw[:,0]-cx)<np.interp(raw[:,1],rw[:,0],rw[:,2]))));dd,j=t_.query(V[v],k=5);g=1/(dd+.002)**2;g/=g.sum(1,keepdims=True);Wn=(WC[i][j]*g[...,None]).sum(1);edge=np.array([Pb[i][q][:,1].max() for q in j]);
    # how much is the head's: none below the collar's edge, all where the jaw begins, evenly between
    from scipy.sparse import coo_matrix as cm_
    fr=np.zeros(K,bool);fr[w[v]]=1;zero=np.zeros(K,bool);zero[w[v[V[v,1]<edge-.003]]]=1;x_=np.where(fr,0.,1.);e_=np.concatenate([w[F][:,[0,1]],w[F][:,[1,2]],w[F][:,[2,0]]]);A_=cm_((np.ones(2*len(e_)),(np.r_[e_[:,0],e_[:,1]],np.r_[e_[:,1],e_[:,0]])),shape=(K,K)).tocsr();dg=np.maximum(np.asarray(A_.sum(1)).ravel(),1);go_=fr&~zero
    for _ in range(300):x_=np.where(go_,(A_@x_)/dg,x_)
    s_=x_[w[v]][:,None];o=np.zeros((len(v),J));o[:,HD]=1;W[v]=Wn*(1-s_)+o*s_;print('neck held by the collar: corners',len(v),'collar corners',len(i))
# ---- the old body without its head
Q=B.P[B.F].astype(float);kill=C['kill'](tones(B)[...,::-1],Q.mean(1),Q,hw[B.F].min(1),hw[B.F].max(1));_,iB=weld(B.P);GB=iB[B.F]
for _ in range(2):
    e=np.concatenate([GB[~kill][:,[0,1]],GB[~kill][:,[1,2]]]);_,c=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(iB.max()+1,)*2),False);n_=np.bincount(c[GB[~kill][:,0]],minlength=c.max()+1);kill|=(n_[c[GB[:,0]]]<C.get('chips',25))&(Q[...,1].min(1)>1.3)
BF=B.F[~kill]
if 'cap' in C:
    # what stands open where the old hair was is closed, in the colour beside it
    from collections import defaultdict
    es={};g_=iB[BF]
    for g,o in zip(g_,BF):
        for a,b in((0,1),(1,2),(2,0)):es[g[a],g[b]]=(o[a],o[b])
    nx=defaultdict(list)
    for a,b in es:
        if (b,a) not in es and C['cap'](B.P[es[a,b][0]]) and C['cap'](B.P[es[a,b][1]]):nx[a].append(b)
    add=[];nP,nN,nU,nW,nJ=[],[],[],[],[];base=len(B.P);seen_=0
    while any(nx.values()):
        s=next(k for k,v in nx.items() if v);L=[];k=s
        while nx[k]:b=nx[k].pop();L.append(es[k,b][0]);k=b
        L.append(es_end:=L[0]) if k==s else None
        if len(L)<3:continue
        c_=B.P[L].mean(0);i=int(np.argmin(np.linalg.norm(B.P[L]-c_,axis=1)));at_=base+len(nP);nP.append(c_-np.array(C.get('capin',(0,.0,0))));nN.append([0,1,0]);nU.append(B.U[L[i]]);nW.append(B.W[L[i]]);nJ.append(B.J[L[i]]);seen_+=1
        tc=samp(B.tex,B.U[L]).astype(float);kp=(tc[:,1]-tc[:,0]>15);uv_=B.U[L][np.argmin(np.where(kp,np.abs(tc@LUM-150),999))]
        for q in range(len(L)-1):
            for g in(L[q+1],L[q]):nP.append(B.P[g]);nN.append(B.N[g]);nU.append(uv_);nW.append(B.W[g]);nJ.append(B.J[g])
            nU[at_-base]=uv_;add.append((base+len(nP)-2,base+len(nP)-1,at_))
    if add:B.P=np.concatenate([B.P,np.array(nP,'f4')]);B.N=np.concatenate([B.N,np.array(nN,'f4')]);B.U=np.concatenate([B.U,np.array(nU,'f4')]);B.W=np.concatenate([B.W,np.array(nW,'f4')]);B.J=np.concatenate([B.J,np.array(nJ)]);BF=np.concatenate([BF,np.array(add,'i4')]);WB=np.concatenate([WB,np.zeros((len(nP),J))]);np.add.at(WB,(np.repeat(np.arange(base,len(B.P)),4),B.J[base:].ravel()),B.W[base:].ravel());print('closed: openings',seen_,'triangles',len(add))
print('old head gone',int(kill.sum()),'of',len(B.F),'| new head',len(F),'top %.3f chin %.3f'%(V[np.unique(F)][:,1].max(),nw['chin']*S+at[1]))
for nm in('mixamorig:HeadTop_End','headfront'):WB[:,HD]+=WB[:,B.names.index(nm)];WB[:,B.names.index(nm)]=0
use=np.unique(BF);to=np.full(len(B.P),-1);to[use]=np.arange(len(use));four=lambda W:(lambda j:(lambda v:(np.where(v>0,j,0),v/v.sum(1,keepdims=True)))(np.take_along_axis(W,j,1)))(np.argsort(-W,1)[:,:4]);jb,wb=four(WB[use]);hu=np.unique(F);ht=np.full(len(V),-1);ht[hu]=np.arange(len(hu));jh,wh=four(W[hu]);z=np.zeros(len(hu),bool);cv2.imwrite(O+'-head.png',pic)
parts=dict(body=dict(P=B.P[use],N=B.N[use],U=B.U[use],J=jb,W=wb,F=to[BF],rim=np.zeros(len(use),bool)),head=dict(P=V[hu],N=N[hu],U=U[hu],J=jh,W=wh,F=ht[F],rim=z,seam=z.copy(),t=t[hu],raw=raw[hu]))
pickle.dump(dict(parts=parts,names=B.names,C=dict(head=HERE+'/'+C['head'],new=nw,dump=C['dump'],**rec),S=S,at=at),open(O+'-full.pkl','wb'));print({k:(len(p['P']),len(p['F'])) for k,p in parts.items()})
if '--look' in sys.argv:
    out=[]
    for k in('body','head'):x=M_();x.__dict__.update(parts[k]);x.tex=(cv2.imread(O+'-body.png',1) if os.path.exists(O+'-body.png') else B.tex) if k=='body' else pic;out.append(x)
    a=(at[0],1.6,.03);s=.46;R=[[view(out,y,q,s,a,560,light=.12) for y,q in((0,0),(45,0),(90,0),(-45,0))],[view(out,y,q,s,(at[0],1.55,.03),560,light=.12) for y,q in((180,0),(140,15),(-90,0),(0,30))]];R[0][0]=lined(R[0][0],s,a);R[0][2]=lined(R[0][2],s,(-.03,1.6));grid(R,O+'-place.jpg')
