# plait4.py : the plait from under the bow round her neck and over the left shoulder: plait.py's three strands along the new way; held by the head at the bow, by shoulder and arm where it lies. The left side of the bow leans on it. w/herbalist-full.pkl -> w/herbalist-full.pkl (bow), w/herbalist-plait4.pkl
from base import *
import pickle
from plait import *
from thinlib import seen,grow
if not os.path.exists('w/herbalist-full-raw.pkl') or '--fresh' in sys.argv:os.system('cp w/herbalist-full.pkl w/herbalist-full-raw.pkl')
d=pickle.load(open('w/herbalist-full-raw.pkl','rb'));names=d['names'];b=pickle.load(open('w/herbalist-b6.pkl','rb'))['parts']['body'];rb=pickle.load(open('w/herbalist-rb.pkl','rb'));f0=len(pickle.load(open('w/herbalist-l3.pkl','rb'))['F'])-len(rb['bow']['F']);BF=np.concatenate([b['F'][:f0],b['F'][f0+len(rb['bow']['F']):]]);BP=b['P'].astype(float)
P,N,U,F,K,SS=build(10,9);s,C,T,wd,dp=curve();L=s[-1];sv=SS*L
# ---- the bow: what of its left half would stand in the plait comes back out of it, softly
h=d['parts']['head'];hc=samp(cv2.imread('w/herbalist-head.png'),h['U'][h['F']].mean(1)).astype(float);HP=h['P'].astype(float);m=HP[h['F']].mean(1);_,w=weld(HP,2e-6);G=w[h['F']];bow=(hc[:,0]>hc[:,1]+3)&(m[:,2]<.03)&(m[:,1]<1.61)
for _ in range(3):v=np.zeros(w.max()+1);np.add.at(v,G[bow].ravel(),1);bow|=((v[G]>0).sum(1)==3)&(hc[:,0]>hc[:,1]-20)
ib=np.unique(h['F'][bow]);X=HP[ib].copy();tr=cKDTree(C);dr=np.array([.12,.05,-1.]);dr/=np.linalg.norm(dr);move=np.zeros(len(X));free=ss(.010,.024,X[:,0])
for _ in range(40):
    Y=X+dr*move[:,None];dd,j=tr.query(Y);z=Y-C[j];r=.5*(wd[j]*.5+dp[j]*.5)+.0025;need=np.where((dd<r)&(s[j]>.012),r-dd,0)+np.where((z@dr<0)&(dd<r),dd,0)*.5
    if need.max()<3e-4:break
    move+=np.minimum(need,.002)
g=np.exp(-(((X[:,None,:2]-X[None,:,:2])**2).sum(-1))/.016**2);mv=(g*np.maximum(move,0)[None]).max(1)*free;h['P'][ib]=(X+dr*mv[:,None]).astype(h['P'].dtype);print('bow leans out, mm: most %.1f'%(mv.max()*1000),'corners over 2 mm',int((mv>.002).sum()),'of',len(X));pickle.dump(d,open('w/herbalist-full.pkl','wb'))
# ---- weights
J=len(names);full=lambda p:(lambda W:(np.add.at(W,(np.repeat(np.arange(len(p['P'])),4),np.asarray(p['J']).astype(int).ravel()),np.asarray(p['W'],float).ravel()),W)[1])(np.zeros((len(p['P']),J)))
WB=full(b);up=np.unique(BF[(BP[BF].mean(1)[:,1]>1.25)&(BP[BF].mean(1)[:,0]>.02)]);tb=cKDTree(BP[up]);dd,j=tb.query(C,k=60);q=np.exp(-((dd-dd[:,:1])/.02)**2);Wc=(WB[up][j]*q[...,None]).sum(1)/q.sum(1)[:,None]
from scipy.ndimage import gaussian_filter1d as gf
hd=names.index('mixamorig:Head');nk=names.index('mixamorig:Neck');Wc[:,hd]=0;Wc[:,nk]*=.5;Wc[:,[i for i,n in enumerate(names) if 'LeftArm' in n or 'LeftForeArm' in n]]*=.0;Wc[:,[i for i,n in enumerate(names) if 'LeftShoulder' in n]]*=.6;Wc/=Wc.sum(1,keepdims=True);Wc=gf(Wc,18,axis=0,mode='nearest');H0,H1=.030,.150;k=ss(H1,H0,s)[:,None];o=np.zeros(J);o[hd]=1;Wc=Wc*(1-k)+o*k
W=np.stack([np.interp(sv,s,Wc[:,i]) for i in range(J)],1);ji=np.argsort(-W,1)[:,:4];wi=np.take_along_axis(W,ji,1);wi=np.where(wi<.004,0,wi);wi/=wi.sum(1,keepdims=True)
# ---- the small bow and the loose hair of the present body, turned to where the plait ends now
K1=C[-1]-T[-1]*.004;dn_=T[-1]*.35+np.array([.03,-1,.10])*.65;dn_/=np.linalg.norm(dn_);ou=np.array([.16,.05,1.]);ou-=ou@dn_*dn_;ou/=np.linalg.norm(ou);sd=np.cross(dn_,ou);sd*=np.sign(sd[0]);R0=np.stack([rb['bow'][k] for k in('down','out','side')]);R1=np.stack([dn_,ou,sd]);assert np.linalg.det(R0)*np.linalg.det(R1)>0
tr_=lambda P:(P-rb['bow']['K'])@R0.T@R1+K1;rn_=lambda N:N@R0.T@R1
end=Wc[-1];oe=np.argsort(-end)[:4];we=end[oe]/end[oe].sum();print('end held by',{names[i]:round(float(v),2) for i,v in zip(oe,we)});nb=len(rb['bow']['F']);vb=np.unique(b['F'][f0:f0+nb]);b['P'][vb]=tr_(b['P'][vb].astype(float));b['N'][vb]=rn_(b['N'][vb].astype(float));b['J'][vb]=oe;b['W'][vb]=we
tl=dict(rb['tail'])
# seven sides to a lock are enough for loose hair
def ring7(a,n=7):a=np.asarray(a,float).reshape(5,13,11,-1);x=np.linspace(0,10,n+1);i=np.minimum(x.astype(int),9);f=(x-i)[None,None,:,None];return (a[:,:,i]*(1-f)+a[:,:,i+1]*f).reshape(5*13*(n+1),-1)
f1=tl['F'][:1];sg=1 if (np.cross(*(tl['P'][f1[0,[1,2]]]-tl['P'][f1[0,0]]))@tl['N'][f1[0,0]])>0 else -1
i_=np.arange(12)[:,None]*8+np.arange(7)[None];q_=np.stack([i_,i_+1,i_+8,i_+1,i_+9,i_+8],-1).reshape(-1,3);tl={k:ring7(tl[k]) for k in('P','N','U')};tl['N']/=np.linalg.norm(tl['N'],axis=1,keepdims=True)+1e-9;tl['F']=np.concatenate([q_+k*104 for k in range(5)])
c0_=np.cross(tl['P'][tl['F'][:,1]]-tl['P'][tl['F'][:,0]],tl['P'][tl['F'][:,2]]-tl['P'][tl['F'][:,0]])
if (c0_*tl['N'][tl['F'][:,0]]).sum()<0:tl['F']=tl['F'][:,[0,2,1]]
tl['P']=tr_(tl['P']);tl['N']=rn_(tl['N']);tl['W']=np.tile(np.eye(J)[oe].T@we,(len(tl['P']),1));rb2=dict(bow=rb['bow'],tail=tl,K=K1,down=dn_,out=ou,side=sd);pickle.dump(rb2,open('w/herbalist-rb4.pkl','wb'));BD=pickle.load(open('w/herbalist-b6.pkl','rb'));BD['parts']['body']=b;pickle.dump(BD,open('w/herbalist-b7.pkl','wb'))
# ---- what nobody sees of it goes
FP=np.concatenate([F,BF+len(P),h['F']+len(P)+len(BP)]);AP=np.concatenate([P,BP,h['P']]);vis=seen(AP,FP,n=2200,span=.62,mid=np.array([.12,1.50,0]),yaws=36,pitch=(-50,-25,0,25,50))[:len(F)];keep=grow(P,F,vis>2,1);print('strands: triangles',len(F),'seen',int(keep.sum()));F,K=F[keep],K[keep];u=np.unique(F);to=np.full(len(P),-1);to[u]=np.arange(len(u))
pickle.dump(dict(P=P[u],N=N[u],U=U[u],J=ji[u],W=wi[u],F=to[F],strand=K,s=SS[u]),open('w/herbalist-plait4.pkl','wb'))
if '--look' in sys.argv:
    x=M_();x.__dict__.update(b);x.tex=cv2.imread('w/herbalist-p3.png');y=M_();y.P,y.N,y.F=P[u],N[u],to[F];y.U=np.zeros((len(u),2));y.tex=np.full((8,8,3),(130,175,215),'u1');z=M_();z.__dict__.update(h);z.tex=cv2.imread('w/herbalist-head.png');t=M_();t.__dict__.update(tl);t.U=np.zeros((len(t.P),2));t.tex=y.tex;o=[x,y,z,t];a=(.06,1.53,.04)
    grid([[view(o,yy,p,.66,a,640,light=.35,back=.7) for yy,p in V] for V in(((0,0),(45,0),(90,0)),((180,0),(135,10),(-135,0)),((-90,0),(160,35),(20,35)))],'/home/claude/agents/jenabody/first_look.jpg')
