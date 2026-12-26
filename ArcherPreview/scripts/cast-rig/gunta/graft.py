# graft.py : the generated head, as it is (its own size, turned and thinned nowhere), on the coachman's shoulders.
# The old head, hat, hair and neck go; the neck of the new one is cut where the collar takes it in and sewn to the skin that is left there, so that nothing can open. -> net.pkl
from body import *
import pickle
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
H=Head('/home/claude/gunta/head/gunta-head-tripo.glb');S,EYE,Z0=.344,1.5585,.015;Y0=EYE-.5095*S;put=lambda p:p*S+[-.003,Y0,Z0]
raw=H.P.astype(float);F=H.F;N=H.N.astype(float);U=H.U.astype(float)
_,first,inv=np.unique(np.round(raw*1e5).astype(int),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();FF=inv[F];q=raw[first]
# ---- where the neck is cut (height over depth), and what hangs under that cut as one piece with the stump
zc=[-.45,-.17,-.10,0,.06,.10,.13,.5];yc=[.225,.222,.215,.200,.165,.120,.088,.085];f=raw[:,1]-np.interp(raw[:,2],zc,yc);f[np.abs(f)<2e-4]=2e-4
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
low=(f[F]<0);some=low.any(1);idx=np.flatnonzero(some);ed={};pr=[]
for t in idx:
    for a,b in((0,1),(1,2),(2,0)):
        if not(low[t][a] or low[t][b]):continue
        k=tuple(sorted((FF[t][a],FF[t][b])))
        if k in ed:pr.append((ed[k],t))
        else:ed[k]=t
pr=np.array(pr);_,co=cc(coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(len(F),)*2),False);seed=FF[idx][:, 0][np.argmin(q[FF[idx][:,0]][:,1])];st=co[idx[np.argmin(q[FF[idx][:,0]][:,1])]]
stump=np.zeros(len(F),bool);stump[idx[co[idx]==st]]=1;print('stump',stump.sum(),'others under the cut (hair tips)',(some&~stump).sum(),'highest',raw[F[stump]][...,1].max().round(3))
keepF=[t for t in F[~stump]];nP,nN,nU=[],[],[];base=len(raw);made={};cut=[]
def mid(a,b):
    k=(a,b) if a<b else (b,a)
    if k not in made:
        t=f[k[0]]/(f[k[0]]-f[k[1]]);n=N[k[0]]*(1-t)+N[k[1]]*t;made[k]=base+len(nP);nP.append(raw[k[0]]*(1-t)+raw[k[1]]*t);nN.append(n/np.linalg.norm(n));nU.append(U[k[0]]*(1-t)+U[k[1]]*t)
    return made[k]
for t in F[stump]:
    o=[];
    for i in range(3):
        a,b=t[i],t[(i+1)%3]
        if f[a]>0:o.append(a)
        if (f[a]>0)!=(f[b]>0):o.append(mid(a,b))
    if len(o)>=3:
        for i in range(1,len(o)-1):keepF.append((o[0],o[i],o[i+1]))
        e=[v for v in o if v>=base]
        if len(e)==2:cut.append((e[0],e[1]) if o.index(e[1])==(o.index(e[0])+1)%len(o) else (e[1],e[0]))
raw2=np.concatenate([raw,nP]);N2=np.concatenate([N,nN]);U2=np.concatenate([U,nU]);F2=np.array(keepF,int);print('face triangles kept',len(F2),'cut edges',len(cut))
key=lambda v:tuple(np.round(raw2[v]*1e5).astype(int));nx={key(a):(b,a) for a,b in cut};s0=key(cut[0][0]);ring=[];k=s0
while True:
    b,a=nx[k];ring.append(a);k=key(b)
    if k==s0 or k not in nx or len(ring)>len(cut):break
print('ring',len(ring),'closed',k==s0);A=np.array(ring);V=put(raw2)
# ---- the old body without its head
Z=np.load('/home/claude/gunta/g/cls.npz');sk,hf=Z['sk'],Z['hf'];cm=np.median(cols(B),1);cream=(cm@[.114,.587,.299]>150)&(cm[:,2]-cm[:,1]<27)&(cm[:,2]-cm[:,0]<62);Q=B.P[B.F].mean(1)
rm=(hf>.775)&~cream|(Q[:,1]>1.49)|((sk>.5)&(np.abs(Q[:,0])<.1)&(Q[:,1]>1.415));tp=B.P[B.F]*1000;rm|=(tp[...,1].max(1)>1453)&(np.hypot(tp[...,0]-4,tp[...,2]-4).max(1)<76);BF=B.F[~rm]   # and the last tips of the old hair in the collar
_,f2,i2=np.unique(np.round(B.P*1e5).astype(int),axis=0,return_index=True,return_inverse=True);i2=i2.ravel();G_=i2[BF];es=set();own={}
for t,o in zip(G_,BF):
    for a,b in((0,1),(1,2),(2,0)):es.add((t[a],t[b]));own[t[a],t[b]]=(o[a],o[b])
rim=[(a,b) for a,b in es if (b,a) not in es];print('old rim',len(rim))
pickle.dump(dict(V=V,raw=raw2,N=N2,U=U2,F=F2,A=A,BF=BF,rim=[own[e] for e in rim],removed=B.F[rm]),open('/home/claude/gunta/g/net.pkl','wb'))
if __name__=='__main__':
    c=np.array([.004,0,.006]);R=B.P[[own[e][0] for e in rim]].astype(float)
    print('new ring mm: x',(V[A][:,0]*1000).min().round(),(V[A][:,0]*1000).max().round())
    an=lambda p:np.degrees(np.arctan2(p[:,2]-c[2],p[:,0]-c[0]))
    for d in range(-180,180,20):
        a=V[A][np.abs((an(V[A])-d+180)%360-180)<10];r=R[np.abs((an(R)-d+180)%360-180)<10];h=lambda p:(np.hypot(p[:,0]-c[0],p[:,2]-c[2]).mean()*1000).round() if len(p) else None;y=lambda p:[(p[:,1].min()*1000).round(),(p[:,1].max()*1000).round()] if len(p) else None
        print(d,'new r',h(a),y(a),'old r',h(r),y(r),len(r))
