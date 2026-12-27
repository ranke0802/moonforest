import cv2
import sys,io,json
from glb import *;from seg import grow,u as FU,W as FW,c as FC,P as FP,T as FT
from PIL import Image
names=dict(hair='Warrior_Hair_Mesh',face='Warrior_Face_Mesh',earL='Warrior_Ear.L_Mesh',earR='Warrior_Ear.R_Mesh',neck='Warrior_Neck_Mesh')
M={k:mesh(v) for k,v in names.items()}
# 1 · which of the face's triangles are hair
s40=set(grow(40));s50=set(grow(50));lid={k for k in s50-s40 if -.0465<FC[k][0]<.05 and .840<FC[k][1]<.8625 and FC[k][2]>.075}
lid|={k for k in range(len(FT)) if .0155<abs(FC[k][0])<.0455 and .845<FC[k][1]<.8615 and FC[k][2]>.075};low_={k for k in range(len(FT)) if FC[k][1]<.8155};print('low',len(low_-s40));skin=np.array(sorted(s40|lid|low_));lump=np.array(sorted(set(range(len(FT)))-set(skin)));print('face',len(skin),'to hair',len(lump),'lid',len(lid))
# corners: position, part, uv, uv4, joints, weights
V=dict(P=[],uv=[],J=[],W=[]);TR=[];part=[]
def add(m,tri,pid,uvk,flat=None):
    base=sum(len(x) for x in V['P'])
    c=m['I'][tri].reshape(-1);V['P'].append(m['POSITION'][c]);V['J'].append(m['JOINTS_0'][c].astype(np.uint8));V['W'].append(m['WEIGHTS_0'][c])
    V['uv'].append(np.repeat(flat,3,0) if flat is not None else m[uvk][c]);TR.append(np.arange(len(c)).reshape(-1,3)+base);part.extend([pid]*len(tri))
h=M['hair'];HC=h['POSITION'][h['I']].mean(1);HU=h['TEXCOORD_0'][h['I']].mean(1)
HT=np.array(Image.open(io.BytesIO(image('V6_Hair_Evaluated_Colour'))).convert('RGB')).astype(np.float32);hs=HT.shape[0]
bary=np.array([(i,j,8-i-j) for i in range(9) for j in range(9-i)])/8.*.94+.02
tu=h['TEXCOORD_0'][h['I']];smp=np.einsum('bk,tkc->tbc',bary,tu);cx=np.clip((smp*hs).astype(int),0,hs-1);cl=HT[cx[...,1],cx[...,0]]
mean=np.median(cl.reshape(-1,3),0);dv=np.abs(cl-mean);chroma=(cl[...,0]-cl[...,2]);bad=((chroma>27)|(chroma<3)|(dv.max(-1)>34)).mean(1);print('hair colour',mean,'stained',(bad>.03).sum())
hm=cv2.GaussianBlur(HT,(0,0),3) if 'cv2' in globals() else HT;cen=hm[np.clip((HU[:,1]*hs).astype(int),0,hs-1),np.clip((HU[:,0]*hs).astype(int),0,hs-1)];clean=np.where((bad<=.0)&(np.abs(cen-mean).max(-1)<14)&(np.abs(cen[:,0]-cen[:,1]-13)<3.5)&(np.abs(cen[:,1]-cen[:,2]+1)<3))[0];print('clean',len(clean));U2=h['TEXCOORD_0'][h['I']].copy();cc=h['POSITION'][h['I']].mean(1)
avg=cl.mean(1)
def pick(x):
    d=((HC[clean]-x)**2).sum(1);o=np.argsort(d)[:60];w=1/(np.sqrt(d[o[:12]])+.002);want=(avg[clean[o[:12]]]*w[:,None]).sum(0)/w.sum();e=np.abs(cen[clean[o]]-want).max(1);return clean[o[np.argmin(e+np.sqrt(d[o])*60)]]
NEW={k:pick(HC[k]) for k in np.where(bad>.03)[0]}
for k,v in NEW.items():U2[k]=HU[v]
HU0=HU.copy()
add(h,np.arange(len(h['I'])),0,'TEXCOORD_0');V['uv'][-1]=U2.reshape(-1,2)
lc=FC[lump];near=np.array([pick(x) for x in lc]);add(M['face'],lump,0,None,HU[near])
add(M['face'],skin,1,'TEXCOORD_3')
for k,i in (('earL',2),('earR',2),('neck',3)):add(M[k],np.arange(len(M[k]['I'])),i,'TEXCOORD_2' if k=='neck' else 'TEXCOORD_0')
P=np.concatenate(V['P']).astype(np.float64);UV=np.concatenate(V['uv']).astype(np.float64);JO=np.concatenate(V['J']);WE=np.concatenate(V['W']).astype(np.float64);T=np.concatenate(TR);part=np.array(part)
for k in (13156,13158,13150):
    part[k]=0;c_=P[T[k]].mean(0);UV[T[k]]=HU[np.argmin(((HC-c_)**2).sum(1))]
# by hand, after a look at every corner beside the eyes (ids.py): what is skin after all, and one lock that is not
HN=len(h['I'])
for k in (4608,3027,4607,4606,12630,12631,12629,12706,12707):part[k]=1
def weld(P):
    w,i=np.unique(np.round(P,5),axis=0,return_inverse=True);i=i.ravel();q=np.zeros((len(w),3));n=np.bincount(i);[q.__setitem__((slice(None),k),np.bincount(i,P[:,k])/n) for k in range(3)];return q,i
Q,I=weld(P);print('welded',len(Q),'tri',len(T))
def tn(Q,t):
    n=np.cross(Q[t[:,1]]-Q[t[:,0]],Q[t[:,2]]-Q[t[:,0]]);l=np.linalg.norm(n,axis=1,keepdims=True);return n/(l+1e-15),l[:,0]
def angles(Q,t):
    a=[];
    for k in range(3):
        x=Q[t[:,(k+1)%3]]-Q[t[:,k]];y=Q[t[:,(k+2)%3]]-Q[t[:,k]];a.append(np.arccos(np.clip((x*y).sum(1)/(np.linalg.norm(x,axis=1)*np.linalg.norm(y,axis=1)+1e-15),-1,1)))
    return np.stack(a,1)
def vnorm(Q,t):
    n,_=tn(Q,t);a=angles(Q,t);N=np.zeros_like(Q)
    for k in range(3):np.add.at(N,t[:,k],n*a[:,k:k+1])
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-15)
# 2 · blunt ends of the locks: a short edge between two spiky corners becomes one point, a little farther out
TIP=float(sys.argv[1]) if len(sys.argv)>1 else .0056
def eyezone(p):return (np.abs(p[...,1]-.8505)<.0165)&(np.abs(p[...,0])<.0495)&(np.abs(p[...,0])>.0075)&(p[...,2]>.07)
hairV=np.zeros(len(Q),bool);hairV[I[T[part==0]].ravel()]=True;other=np.zeros(len(Q),bool);other[I[T[part!=0]].ravel()]=True
gone=0
for it in range(5):
    t=I[T];ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);T=T[ok];part=part[ok];t=I[T]
    a=angles(Q,t);S=np.zeros(len(Q));[np.add.at(S,t[:,k],a[:,k]) for k in range(3)];S=np.degrees(S)
    e=np.unique(np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),1),axis=0);nb={}
    for x,y in e:nb.setdefault(x,set()).add(y);nb.setdefault(y,set()).add(x)
    mp=np.arange(len(Q));used=set();n=0
    for x in np.argsort(S):
        if S[x]<=1 or x in used or not hairV[x] or other[x]:continue
        if S[x]>300:break
        C_=[x]+[y for y in sorted(nb[x],key=lambda y:np.linalg.norm(Q[y]-Q[x])) if np.linalg.norm(Q[y]-Q[x])<TIP and S[y]<335 and y not in used and hairV[y] and not other[y]][:3]
        if len(C_)<2:continue
        ring=set().union(*[nb[y] for y in C_])-set(C_)
        if len(ring)<2:continue
        mid=Q[C_].mean(0);out=mid-Q[list(ring)].mean(0);lo_=np.linalg.norm(out);out/=lo_+1e-12;reach=((Q[C_]-mid)@out).max()
        Q[x]=mid+out*(reach+.35*np.linalg.norm(Q[C_[1]]-Q[x]))
        for y in C_[1:]:mp[y]=x
        used|=set(C_)|ring;n+=1
    I=mp[I];gone+=n
    if not n:break
print('tips joined',gone)
t=I[T];ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);T=T[ok];part=part[ok]
# 3 · curved between the corners (PN triangles), split only where the eye can see it
TH=float(sys.argv[2]) if len(sys.argv)>2 else .00016
C=dict(I=I,uv=UV,J=JO,W=WE)
for level in range(3):
    t=I[T];N=vnorm(Q,t);e=np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),1);E,ei=np.unique(e,axis=0,return_inverse=True);ei=ei.ravel().reshape(3,-1).T
    a,b=E[:,0],E[:,1];d=Q[b]-Q[a];wa=(d*N[a]).sum(1,keepdims=True);wb=-(d*N[b]).sum(1,keepdims=True)
    disp=(-wa*N[a]-wb*N[b])/8.;L=np.linalg.norm(d,axis=1);m=np.linalg.norm(disp,axis=1);cap=np.minimum(1,.14*L/(m+1e-12));disp*=cap[:,None];m*=cap
    agree=(N[a]*N[b]).sum(1);disp[agree<-.2]=0;m[agree<-.2]=0
    still=eyezone(Q[a])&eyezone(Q[b])&other[np.minimum(a,len(other)-1)]&other[np.minimum(b,len(other)-1)];m[still]=0
    split=m>TH;mid=np.full(len(E),-1);mid[split]=len(Q)+np.arange(split.sum());Q=np.vstack([Q,(Q[a]+Q[b])[split]/2+disp[split]]);other=np.concatenate([other,other[a[split]]&other[b[split]]])
    nT=[];nP=[];ex=[];cnt=len(I);
    for k,(x,y,z) in enumerate(T):
        s=[mid[ei[k,0]],mid[ei[k,1]],mid[ei[k,2]]];q=[x,y,z];mm=[-1]*3
        for j in range(3):
            if s[j]>=0:mm[j]=cnt;ex.append((s[j],q[j],q[(j+1)%3]));cnt+=1
        n=sum(v>=0 for v in mm)
        if n==0:r=[(x,y,z)]
        elif n==3:r=[(x,mm[0],mm[2]),(mm[0],y,mm[1]),(mm[2],mm[1],z),(mm[0],mm[1],mm[2])]
        elif n==1:
            j=[v>=0 for v in mm].index(True);A,B,D=q[j],q[(j+1)%3],q[(j+2)%3];r=[(A,mm[j],D),(mm[j],B,D)]
        else:
            j=[v>=0 for v in mm].index(False);A,B,D=q[j],q[(j+1)%3],q[(j+2)%3];mB,mD=mm[(j+1)%3],mm[(j+2)%3];r=[(D,mD,mB),(A,B,mB),(A,mB,mD)]
        nT+=r;nP+=[part[k]]*len(r)
    if not ex:break
    ex=np.array(ex);I=np.concatenate([I,ex[:,0]]);UV=np.vstack([UV,(UV[ex[:,1]]+UV[ex[:,2]])/2])
    # weights: the mean of the two, over the joints of both
    ja,jb,wa_,wb_=JO[ex[:,1]],JO[ex[:,2]],WE[ex[:,1]]/2,WE[ex[:,2]]/2;nj=np.zeros((len(ex),4),np.uint8);nw=np.zeros((len(ex),4))
    for i in range(len(ex)):
        D={}
        for j_,w_ in list(zip(ja[i],wa_[i]))+list(zip(jb[i],wb_[i])):
            if w_>0:D[j_]=D.get(j_,0)+w_
        r=sorted(D.items(),key=lambda v:-v[1])[:4];s=sum(v[1] for v in r)
        for j,(j_,w_) in enumerate(r):nj[i,j]=j_;nw[i,j]=w_/s
    JO=np.vstack([JO,nj]);WE=np.vstack([WE,nw]);T=np.array(nT);part=np.array(nP);print('level',level,'split',split.sum(),'tri',len(T),np.bincount(part))
N=vnorm(Q,I[T])
np.savez('/tmp/head.npz',Q=Q,I=I,UV=UV,J=JO,W=WE,T=T,part=part,N=N)
