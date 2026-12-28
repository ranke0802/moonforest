# graft.py NAME [--stand-in] : the generated head on the old shoulders. Its size and place from the eyes and the chin of the old one; nothing of it is bent or thinned here.
# The old head, hair and neck go; what is open between the new neck and the shoulders is closed by one smooth skin that starts and ends in the direction of both. -> w/NAME-net.pkl
from base import *
from cast import person
import pickle,triangle
from collections import defaultdict
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
from scipy.interpolate import RBFInterpolator
who=sys.argv[1];C=person(who,'--stand-in' in sys.argv);O=HERE+'/w/'+who;UP=C.get('up',0)   # up: how much lower one sits than the others stand, metres
B=part(C['dump'],0);H=Head(C['head']);n_,o_=C['new'],C['old'];S=(o_['eye']-o_['chin'])/(n_['eye']-n_['chin'])*C.get('size',1);t=np.radians(n_.get('turn',0));Rt=np.array([[np.cos(t),0,np.sin(t)],[0,1,0],[-np.sin(t),0,np.cos(t)]])
raw=H.P@Rt.T;N=H.N@Rt.T;F=H.F.copy();U=H.U;at=np.array([o_['mid']-n_['mid']*S,o_['eye']-n_['eye']*S,o_['front']-n_['front']*S+C.get('ahead',0)]);put=lambda p:p*S+at
print('scale %.4f'%S,'place',at.round(4),'top %.3f'%(raw[:,1].max()*S+at[1]),'old top %.3f'%B.P[:,1].max(),'| wide %.3f old %.3f'%(np.ptp(raw[:,0])*S,np.ptp(B.P[B.P[:,1]>o_['chin']][:,0])))
# ---- the neck of the new one, cut: only the piece that hangs together with its lowest place under the cut; tips of hair there stay
zc,yc=C['cut'];f=raw[:,1]-np.interp(raw[:,2],zc,yc);f[np.abs(f)<2e-4]=2e-4;_,inv=weld(raw);FF=inv[F];low=f[F]<0;some=low.any(1);idx=np.flatnonzero(some);ed={};pr=[]
for q in idx:
    for a,b in((0,1),(1,2),(2,0)):
        if low[q][a] or low[q][b]:
            k=tuple(sorted((FF[q][a],FF[q][b])))
            if k in ed:pr.append((ed[k],q))
            else:ed[k]=q
pr=np.array(pr);_,co=cc(coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(len(F),)*2),False);st=co[idx[np.argmin(raw[F[idx]][...,1].min(1))]];stump=some&(co==st)
keepF=[tuple(q) for q in F[~stump]];org=list(np.flatnonzero(~stump));nP,nN,nU=[],[],[];base=len(raw);made={}
def mid(a,b):
    k=(a,b) if a<b else (b,a)
    if k not in made:u=f[k[0]]/(f[k[0]]-f[k[1]]);v=N[k[0]]*(1-u)+N[k[1]]*u;made[k]=base+len(nP);nP.append(raw[k[0]]*(1-u)+raw[k[1]]*u);nN.append(v/np.linalg.norm(v));nU.append(U[k[0]]*(1-u)+U[k[1]]*u)
    return made[k]
for ti in np.flatnonzero(stump):
    q=F[ti];o=[]
    for i in range(3):
        a,b=q[i],q[(i+1)%3]
        if f[a]>0:o.append(a)
        if (f[a]>0)!=(f[b]>0):o.append(mid(a,b))
    for i in range(1,len(o)-1):keepF.append((o[0],o[i],o[i+1]));org.append(ti)
raw=np.concatenate([raw,nP]) if nP else raw;N=np.concatenate([N,nN]) if nP else N;U=np.concatenate([U,nU]) if nP else U;F=np.array(keepF);V=put(raw);new=np.arange(len(raw))>=base
# ---- the old body without its head
col=np.median(tones(B),1)[:,::-1];Q=B.P[B.F].astype(float);m=Q.mean(1);_,iB=weld(B.P);G=iB[B.F];ed=defaultdict(list)
for q,g in enumerate(G):
    for a,b in((0,1),(1,2),(2,0)):ed[tuple(sorted((g[a],g[b])))].append(q)
hair=C['tail'](col,m);seen=set(np.flatnonzero(C['seed'](col,m)).tolist());stk=list(seen)
while stk:
    q=stk.pop();g=G[q]
    for a,b in((0,1),(1,2),(2,0)):
        for u in ed[tuple(sorted((g[a],g[b])))]:
            if u not in seen and hair[u]:seen.add(u);stk.append(u)
tail=np.zeros(len(B.F),bool);tail[list(seen)]=1;tail|=C['traces'](tones(B)[...,::-1],m) if 'traces' in C else False;zd,yd=C['drop'];headw=(B.W*np.isin(B.J,[k for k,n in enumerate(B.names) if n.endswith(':Head') or 'HeadTop' in n or n=='headfront'])).sum(1)
r_=np.hypot(m[:,0]-C['axis'][0],m[:,2]-C['axis'][1]);gone=tail|(Q[...,1].max(1)>np.interp(m[:,2],zd,yd))&((r_<C.get('column',.075))|((m[:,1]>o_['chin']-.01)&((r_<.13)|(headw[B.F].max(1)>.3)|(m[:,1]>o_['chin']+.06)))|(headw[B.F].min(1)>.5))
if 'stay' in C:gone&=~(C['stay'](col)|(C['stay'](tones(B)[...,::-1].reshape(-1,3)).reshape(len(m),-1).mean(1)>.45))   # a scarf stands higher than where the neck is cut
# skin and cloth that looked inward under the old hair
nz=np.cross(Q[:,1]-Q[:,0],Q[:,2]-Q[:,0]);nz/=np.linalg.norm(nz,axis=1,keepdims=True)+1e-12;dv=m-[C['axis'][0],np.min(yd)-.07,C['axis'][1]];dv/=np.linalg.norm(dv,axis=1,keepdims=True);gone|=((nz*dv).sum(1)<-.1)&(m[:,1]>np.min(yd)-.045)&(r_<.105)&(m[:,2]<-.04)&(col@LUM[::-1]>140)
# what is left standing alone (chips of hair, slivers): only the piece that is the body stays; and corners that hang on one other alone
def alone(g):
    e=np.concatenate([G[~g][:,[0,1]],G[~g][:,[1,2]]]);_,c=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(iB.max()+1,)*2),False);tc=c[G[:,0]];big=np.bincount(tc[~g]).argmax();return g|((tc!=big)&(m[:,1]>1.2+UP))
for _ in range(4):
    gone=alone(gone);cnt=defaultdict(int)
    for g in G[~gone]:
        for a,b in((0,1),(1,2),(2,0)):cnt[tuple(sorted((g[a],g[b])))]+=1
    # (a triangle with two open sides near the neck is a tooth of the edge)
    zone=np.flatnonzero(~gone&(m[:,1]>1.40+UP)&(r_<.115));tooth=[q for q in zone if sum(cnt[tuple(sorted((G[q][a],G[q][b])))]==1 for a,b in((0,1),(1,2),(2,0)))>=2]
    if not tooth:break
    gone[tooth]=1
clip=np.zeros(0,int)
if C.get('clip'):
    # his own neck stays as high as the cut goes, not only as far as its long triangles end under it: those that cross are cut there
    f_=B.P[:,1]-np.interp(B.P[:,2],zd,yd);f_=np.where(np.abs(f_)<3e-4,-3e-4,f_);lw=f_[B.F]<0;sk_=(col[:,0]-col[:,2]>38)&(col[:,0]>105);cand=np.flatnonzero(gone&lw.any(1)&sk_&(r_<C.get('column',.075)+.02)&~tail);nm=len(B.names);WD=np.zeros((len(B.P),nm));np.add.at(WD,(np.repeat(np.arange(len(B.P)),4),B.J.ravel()),B.W.ravel());xP,xN,xU,xW=[],[],[],[];n0=len(B.P);cutF=[]
    def at_(a,b):
        if tuple(B.P[a])>tuple(B.P[b]):a,b=b,a
        u=f_[a]/(f_[a]-f_[b]);xP.append(B.P[a]*(1-u)+B.P[b]*u);v=B.N[a]*(1-u)+B.N[b]*u;xN.append(v/np.linalg.norm(v));xU.append(B.U[a]*(1-u)+B.U[b]*u);xW.append(WD[a]*(1-u)+WD[b]*u);return n0+len(xP)-1
    for ti in cand:
        q=B.F[ti];o=[]
        for i in range(3):
            a_,b_=q[i],q[(i+1)%3]
            if f_[a_]<0:o.append(a_)
            if (f_[a_]<0)!=(f_[b_]<0):o.append(at_(a_,b_))
        for i in range(1,len(o)-1):cutF.append((o[0],o[i],o[i+1]))
    if cutF:
        xW=np.array(xW);jj=np.argsort(-xW,1)[:,:4];ww=np.take_along_axis(xW,jj,1);ww/=ww.sum(1,keepdims=True);jj[ww==0]=0;B.P=np.concatenate([B.P,np.array(xP,'f4')]);B.N=np.concatenate([B.N,np.array(xN,'f4')]);B.U=np.concatenate([B.U,np.array(xU,'f4')]);B.J=np.concatenate([B.J,jj]);B.W=np.concatenate([B.W,ww.astype('f4')]);B.F=np.concatenate([B.F,np.array(cutF,'i4')]);gone=np.r_[gone,np.zeros(len(cutF),bool)];_,iB=weld(B.P);print('old neck cut across:',len(cand),'triangles ->',len(cutF))
BF=B.F[~gone]
def loops(T,ids):
    nx=defaultdict(list);es={}
    for g,o in zip(ids[T],T):
        for a,b in((0,1),(1,2),(2,0)):es[g[a],g[b]]=(o[a],o[b])
    rim=[(a,b) for a,b in es if (b,a) not in es]
    for a,b in rim:nx[a].append(b)
    out=[]
    while any(nx.values()):
        s=next(k for k,v in nx.items() if v);L=[];k=s
        while nx[k]:b=nx[k].pop();L.append(es[k,b][0]);k=b
        out.append((np.array(L),k==s))
    return out
_,iN=weld(V);ring=[L for L,c in loops(F,iN) if new[L].mean()>.6];rims=[L for L,c in loops(BF,iB) if B.P[L][:,1].min()>1.38+UP and np.hypot(B.P[L][:,0]-C['axis'][0],B.P[L][:,2]-C['axis'][1]).max()<.13]
print('new neck: stump',stump.sum(),'rings',[len(x) for x in ring],'y',V[ring[0]][:,1].min().round(4),V[ring[0]][:,1].max().round(4),'| old: gone',gone.sum(),'of',len(B.F),'open edges',[(len(x),B.P[x][:,1].min().round(3),B.P[x][:,1].max().round(3)) for x in rims])
ring=max(ring,key=len)
if 'stay' in C:print('edge of the cloth, degrees: height mm',' '.join('%d:%d'%q for q in sorted((int(np.degrees(np.arctan2(B.P[i,0]-C['axis'][0],B.P[i,2]-C['axis'][1]))),int(B.P[i,1]*1000)) for L in rims for i in L)))
pickle.dump(dict(C={k:v for k,v in C.items() if not callable(v)},S=S,at=at,V=V,N=N,U=U,F=F,org=np.array(org),raw=raw,ring=ring,rims=rims,BF=BF,gone=gone,Rt=Rt,cut=new,body={k:getattr(B,k) for k in 'PNUJWF'}),open(O+'-net.pkl','wb'))
def loose(P,N_,U_,F_,tex):x=M_();x.P,x.N,x.U,x.F,x.tex=P,N_,U_,F_,tex;return x
if '--look' in sys.argv:
    b=loose(B.P,B.N,B.U,BF,B.tex);h=loose(V,N,U,F,cv2.resize(H.tex,(1024,1024),interpolation=cv2.INTER_AREA));a=(0,1.5,0);r=[view([b,h],y,p,.34,a,600,light=.12) for y,p in((0,0),(90,0),(180,0),(-140,20))];r[0]=lined(r[0],.34,a);r[1]=lined(r[1],.34,a);q=[view([b],y,p,.34,(0,1.45,0),600,light=.12) for y,p in((0,20),(90,0),(180,20),(0,85))];grid([r,q],O+'-graft.jpg')
if '--loops' in sys.argv:
    for L,c in loops(BF,iB):
        p=B.P[L]
        if p[:,1].min()>1.40 and abs(p[:,0]).max()<.16 and p[:,2].min()>-.2:print(len(L),c,' '.join('(%d,%d,%d)'%tuple(q) for q in (p*1000).round().astype(int)[:40]))
