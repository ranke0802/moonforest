# Finer cloth: edges of the skirt longer than L are halved until none is; where it hangs nothing changes (the new corners lie on the old faces).
import numpy as np,sys
from cloth import P,J,W,I,UV,inv,Q,w,nm
L=float(sys.argv[1]) if len(sys.argv)>1 else .034
N=np.fromfile('NORMAL.bin','i1').reshape(len(P),-1)[:,:3].astype(float)
nj=len(nm);full=np.zeros((len(P),nj));np.add.at(full,(np.repeat(np.arange(len(P)),4),J.ravel()),W.ravel())
A=[P.copy(),N.copy(),UV.copy(),full];weld=list(inv);tri=I.tolist();nw=len(Q);wsk=list(w)
P_=[*P];N_=[*N];U_=[*UV];F_=[*full];wpos=[*Q]
def flag(t):return min(wsk[v] for v in t)>0 and min(P_[v][1] for v in t)<.925
rounds=0
while rounds<6:
    mid={};wm={};out=[];ch=0
    long=set()
    for t in tri:
        if not flag(t):continue
        for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):
            if np.linalg.norm(P_[a]-P_[b])>L:long.add((min(weld[a],weld[b]),max(weld[a],weld[b])))
    if not long:break
    def m(a,b):
        k=(min(a,b),max(a,b))
        if k in mid:return mid[k]
        W2=(min(weld[a],weld[b]),max(weld[a],weld[b]))
        if W2 not in wm:
            wm[W2]=len(wpos);wpos.append((P_[a]+P_[b])/2)
        i=len(P_);P_.append((P_[a]+P_[b])/2);n=N_[a]+N_[b];N_.append(n/max(1e-9,np.linalg.norm(n))*127);U_.append((U_[a]+U_[b])/2);F_.append((F_[a]+F_[b])/2);weld.append(wm[W2]);wsk.append((wsk[a]+wsk[b])/2);mid[k]=i;return i
    for t in tri:
        s=[(min(weld[a],weld[b]),max(weld[a],weld[b])) in long for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0]))];k=sum(s)
        if k==0:out.append(t);continue
        if k==3:x,y,z=m(t[0],t[1]),m(t[1],t[2]),m(t[2],t[0]);out+= [[t[0],x,z],[x,t[1],y],[z,y,t[2]],[x,y,z]];continue
        if k==1:
            r=s.index(True);a,b,c=t[r],t[(r+1)%3],t[(r+2)%3];x=m(a,b);out+=[[a,x,c],[x,b,c]];continue
        r=s.index(False);a,b,c=t[r],t[(r+1)%3],t[(r+2)%3] # a-b whole; b-c, c-a halved
        x,y=m(b,c),m(c,a);out.append([y,x,c])
        if np.linalg.norm(P_[a]-P_[x])<np.linalg.norm(P_[b]-P_[y]):out+=[[a,b,x],[a,x,y]]
        else:out+=[[a,b,y],[b,x,y]]
    print('round',rounds,'edges',len(long),'triangles',len(tri),'->',len(out));tri=out;rounds+=1
P2,N2,U2,F2=map(np.array,(P_,N_,U_,F_));o=np.argsort(-F2,1)[:,:4];w4=np.take_along_axis(F2,o,1);lost=1-w4.sum(1);w4/=w4.sum(1,keepdims=True)
print('corners',len(P),'->',len(P2),'welded',len(wpos),'most weight left out',lost[len(P):].max().round(3))
wi=np.floor(w4*255+1e-6).astype(int);r=255-wi.sum(1);fr=np.argsort(-(w4*255-wi),1)
for i in range(len(wi)):
    for k in range(r[i]):wi[i,fr[i,k%4]]+=1
o[wi==0]=0
np.savez('fine.npz',P=P2.astype('f4'),N=np.round(N2).clip(-127,127).astype('i1'),UV=np.round(U2*65535).astype('u2'),J=o.astype('u1'),W=wi.astype('u1'),I=np.array(tri),weld=np.array(weld),Q=np.array(wpos),wsk=np.array(wsk),old=len(P))
