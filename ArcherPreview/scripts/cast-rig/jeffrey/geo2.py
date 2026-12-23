# geo2.py : the generated head as it is, at his size and place. Nothing is moved, smoothed or thinned but: the cap under the neck is opened and the neck
# goes on down inside the scarf; the hair (never a triangle that shows skin) may lose triangles as long as no place moves more than 1 mm.
from gh import *
import pickle,subprocess
from scipy.spatial import cKDTree
S,EYE,MID,Z0,eye=.305,1.675,-.004,.012,.4575
H=Head('/home/claude/faces/ghead.glb');raw=H.P.astype(float);V=raw*S+[MID,EYE-eye*S,Z0];N=H.N.astype(float);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;U=H.U.astype(float);F=H.F
_,first,inv=np.unique(np.round(raw*1e5).astype(int),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();FF=inv[F];q=raw[first]
fn=np.cross(raw[F[:,1]]-raw[F[:,0]],raw[F[:,2]]-raw[F[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;c=raw[F].mean(1)
# the cap: the triangles that look down at the very bottom, grown from its middle
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
low=(fn[:,1]<-.55)&(c[:,1]<.075);idx=np.flatnonzero(low);ed={};pr=[]
for t in idx:
    for a,b in((0,1),(1,2),(2,0)):
        k=tuple(sorted((FF[t][a],FF[t][b])))
        if k in ed:pr.append((ed[k],t))
        else:ed[k]=t
pr=np.array(pr);_,co=cc(coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(len(F),)*2),False);big=np.bincount(co[idx]).argmax();cap=np.zeros(len(F),bool);cap[idx[co[idx]==big]]=1;print('cap',cap.sum(),'of low',low.sum())
F1,FF1=F[~cap],FF[~cap]
# the rounded lip where his neck was cut off (the last 6 mm above the cap, inside the scarf) goes with the cap: the neck runs on straight from there
capp=q[np.unique(FF[cap])];cnt={}
for t in FF1:
    for a,b_ in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):cnt[a,b_]=1
rimp=np.array(sorted({a for a,b_ in cnt if (b_,a) not in cnt}));dl=cKDTree(q[rimp]).query(q)[0];lip=(dl[FF1]<.021).any(1)&(raw[F1].mean(1)[:,1]<.11);print('lip',lip.sum());F1,FF1=F1[~lip],FF1[~lip]
im=cv2.imread('own.png');b=[(1/3,1/3,1/3),(.7,.15,.15),(.15,.7,.15),(.15,.15,.7),(.48,.48,.04),(.04,.48,.48),(.48,.04,.48)];col=np.stack([samp(im,(U[F1]*np.array(w)[None,:,None]).sum(1).astype('f4')[None])[0] for w in b],1).astype(float);lum=col@np.array([.114,.587,.299]);rat=(col[...,2]+4)/(col[...,0]+4)
skin=((lum>95)|(rat>1.95)).any(1);c1=raw[F1].mean(1)
face=skin|((c1[:,2]>.10)&(c1[:,1]<.62)&(c1[:,1]>.10)&(np.abs(c1[:,0])<.24));print('triangles',len(F1),'with skin or on the face',face.sum())
lockp=np.zeros(len(first),bool);lockp[FF1[face].ravel()]=1;lock=lockp[inv]
# hair only
hair=F1[~face];use=np.unique(hair);to=np.full(len(V),-1);to[use]=np.arange(len(use));A=np.c_[N[use],U[use]]
np.array([len(use),len(hair),5],'<u4').tofile('h.bin')
with open('h.bin','ab') as f:f.write(V[use].astype('<f4').tobytes()+A.astype('<f4').tobytes()+to[hair].astype('<u4').tobytes()+np.array([.0016,.0016,.0016,.004,.004],'<f4').tobytes()+lock[use].astype('<u4').tobytes())
print(subprocess.run(['node','dec2.mjs','h.bin','h.out',sys.argv[1] if len(sys.argv)>1 else '.0007'],capture_output=True,text=True));h2=use[np.fromfile('h.out','<u4').reshape(-1,3)]
G=np.concatenate([F1[face],h2]).astype(int);print('now',len(G),'triangles; face untouched',face.sum(),'hair',len(hair),'->',len(h2))
# neck on down: from the open rim, by places
E={}
for t in FF1:
    for a,b_ in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):E[a,b_]=1
rim={a:b_ for a,b_ in E if (b_,a) not in E};left=dict(rim);loops=[]
while left:
    L=[next(iter(left))]
    while L[-1] in left:
        b_=left.pop(L[-1])
        if b_==L[0]:break
        L.append(b_)
    loops.append(L)
L=max(loops,key=len);print('open ends',sorted(len(l) for l in loops))
print('rim',len(L),'of',len(rim),'heights',V[first][L][:,1].min().round(3),V[first][L][:,1].max().round(3),V[first][L].min(0).round(3),V[first][L].max(0).round(3))
pickle.dump(dict(V=V,N=N,U=U,G=G,first=first,inv=inv,rim=np.array(L),nface=int(face.sum()),F1=F1,face=face,raw=raw),open('geo2.pkl','wb'))
