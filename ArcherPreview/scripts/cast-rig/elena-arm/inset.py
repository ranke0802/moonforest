# inset.py cp : 자세들에서 안감이 겉을 뚫고 나온 만큼 안감 점을 안으로 (최대 1.6cm) -> n/inset.npy (더해 간다)
import sys;cpn=sys.argv[1];sys.path.insert(0,'/home/claude/joints/arm/n');sys.argv=['x']
from drape import *
from build import *
g=B(sys.argv[1] if 0 else 'n/_plain') if 0 else None
M=np.concatenate([np.fromfile(c_+'.bin','f4').reshape(-1,len(P),3) for c_ in cpn.split(',')]);kk=np.flatnonzero(cap&used_(I));X=P[kk]
Ic=I[cap[I].all(1)]
def hit(o,d,F):
    A_=P[F[:,0]];e1=P[F[:,1]]-A_;e2=P[F[:,2]]-A_;fi=np.full(len(o),-1);tt=np.full(len(o),9.)
    for i in range(len(o)):
        h=np.cross(d[i],e2);a=(e1*h).sum(1);ff=1/np.where(abs(a)>1e-12,a,1);s_=o[i]-A_;u_=ff*(s_*h).sum(1);q=np.cross(s_,e1);w=ff*(q@d[i]);t=ff*(e2*q).sum(1);m=(abs(a)>1e-12)&(u_>=-.02)&(w>=-.02)&(u_+w<=1.02)&(t>5e-4)
        if m.any():t=np.where(m,t,9);fi[i]=t.argmin();tt[i]=t.min()
    return fi,tt
c=np.c_[X[:,0]*.55,X[:,1],0*X[:,0]-.014];d=unit(X-c);fo,to=hit(X,d,Ic);fi_,ti=hit(X,-d,Ic);need=np.zeros(wd.max()+1)
S=lambda F,Y:(Y[F[:,0]],unit(np.cross(Y[F[:,1]]-Y[F[:,0]],Y[F[:,2]]-Y[F[:,0]])))
R0=lambda F:np.sign((S(F,P)[1]*(P[F].mean(1)-np.c_[P[F].mean(1)[:,0]*.55,P[F].mean(1)[:,1],0*F[:,0]-.014])).sum(1))
inn=(fo>=0)&(to<.022);out=(fi_>=0)&(ti<.022)&~inn;print('안감 점',inn.sum(),'겉 점',out.sum());w1=np.zeros(inn.sum());sg1=R0(Ic[fo[inn]]);w2=np.zeros(out.sum());sg2=R0(Ic[fi_[out]])
for Y in M:
    p,n=S(Ic[fo[inn]],Y);w1=np.maximum(w1,((Y[kk[inn]]-p)*n).sum(1)*sg1+.002)
    p,n=S(Ic[fi_[out]],Y);w2=np.maximum(w2,-((Y[kk[out]]-p)*n).sum(1)*sg2+.002)
np.maximum.at(need,wd[kk[inn]],w1)
for a in range(3):np.maximum.at(need,wd[Ic[fi_[out]][:,a]],w2)
fc=P[Ic].mean(1);fdv=unit(fc-np.c_[fc[:,0]*.55,fc[:,1],0*fc[:,0]-.014]);_,ft=hit(fc,fdv,Ic);isout=np.zeros(wd.max()+1,bool);isout[wd[kk[~inn]]]=1;isout[wd[Ic[ft>.022]]]=1;np.save('n/isout.npy',isout);print('겉 면',(ft>.022).sum(),'/',len(Ic));need[isout]=0
print('비친 만큼 cm: 안감',np.percentile(w1*100,[50,90,99,100]).round(2),'겉',np.percentile(w2*100,[50,90,99,100]).round(2));old=np.load('n/inset.npy') if os.path.exists('n/inset.npy') else np.zeros_like(need)+0
new=np.minimum(old+need.clip(0),.013);np.save('n/inset.npy',new)
# 안감 면(안쪽을 보고, 바로 바깥에 겉이 있는 면)이 안으로 넣은 뒤에도 겉보다 밖에 서면 걷는다. 겉 면이 두 쪽 다 그려지므로 구멍이 나지 않는다
nf=np.cross(P[Ic[:,1]]-P[Ic[:,0]],P[Ic[:,2]]-P[Ic[:,0]]);inw=(nf*fdv).sum(1)<0;fi2,ft2=hit(fc,fdv,Ic);cand=np.flatnonzero(inw&(ft2<.03));G=Ic[fi2[cand]];sgG=R0(G);D0=np.zeros(len(cand));add=np.zeros(len(P));dv=np.zeros((len(P),3));dv[kk]=d;extra=(new-old)[wd]
bar=np.array([[1,1,1],[4,1,1],[1,4,1],[1,1,4]],float);bar/=bar.sum(1,keepdims=True)
for Y in M:
    p,n=S(G,Y);C4=np.einsum('sk,fkb->fsb',bar,Y[Ic[cand]]);s4=((C4-p[:,None])*n[:,None]).sum(2)*sgG[:,None];D0=np.maximum(D0,(s4-(extra[Ic[cand]]@bar.T)*.8).max(1)+.0008)
bad=Ic[cand[D0>0]];print('안감 면',len(cand),'그중 비쳐서 걷는 면',len(bad));np.save('n/dropped.npy',np.unique(np.vstack([bad]+([np.load('n/dropped.npy')] if os.path.exists('n/dropped.npy') else [])),axis=0))
