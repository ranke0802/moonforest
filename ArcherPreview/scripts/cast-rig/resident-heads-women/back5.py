# back5.py : Jena's head with a full back (occiput.py): in front of the ears corner for corner what it was (w/herbalist-j4.pkl); behind them the net as it was thinned (w/herbalist-ht20000.pkl), so that locks keep their tips; the plait begins narrow, under a band of the ribbon,
#  and the bow sits on that. Triangles nobody sees go. -> w/herbalist-j5.pkl
from base import *
import pickle
import occiput as O
from scipy.spatial import cKDTree
from thinlib import seen,grow,apart
from plait import curve
d=pickle.load(open('w/herbalist-j4.pkl','rb'));h=d['parts']['head'];a=pickle.load(open('w/herbalist-ht20000.pkl','rb'))['parts']['head'];n0=len(a['P']);rb=pickle.load(open('w/herbalist-rb.pkl','rb'));nt=len(rb['tail']['P']);N1=len(h['P']);np_=N1-n0-nt
col=np.load('w/ht-cls.npy');Fa=a['F'];Ph=a['P'].astype(float);Pj=h['P'][:n0].astype(float);_,w=weld(Ph,2e-6);K=w.max()+1;G=w[Fa]
hv=np.zeros(K,bool);hv[G[col==0].ravel()]=1;ot=np.zeros(K,bool);ot[G[col==1].ravel()]=1;hair=(hv&~ot)[w];isbow=np.zeros(n0,bool);isbow[Fa[col==2].ravel()]=1
Q,_=O.field(Ph);k=(ss(.047,.005,Ph[:,2])*hair)[:,None];base=np.where((hair&(Ph[:,2]<.047))[:,None],Ph,Pj);P=base+(Q-Ph)*k
PA=dict(cut=.243);PA.update({x.split('=')[0]:float(x.split('=')[1]) for x in sys.argv[1:] if '=' in x})
# ---- the knot: where, and which way the plait leaves it
s_,C,T,wd,dp=curve();SB=.046;ib=np.abs(s_-SB).argmin();B0=np.array([.1045,1.6000,-.0250]);RB=.0258
Pp=h['P'][n0:N1-nt].astype(float);sp=cKDTree(C).query(Pp)[1];sv=s_[sp];q=Pp-C[sp]
# the first hand's breadth of the plait runs from where the locks meet
C1=C+(B0-C[ib])*(1-ss(SB,SB+.085,s_))[:,None];t0=C1[ib+22]-C1[ib-4];t0/=np.linalg.norm(t0);thin=.52+.48*ss(SB,SB+.055,sv);Pp=C1[sp]+q*thin[:,None]
# the bow comes to the band
bo=isbow;bc=np.array([.133,1.604,-.056]);dv=bc-B0;dv-=dv@t0*t0;dv/=np.linalg.norm(dv);inner=(P[bo]-B0)@dv;kn_=np.linalg.norm((P-bc)-((P-bc)@dv)[:,None]*dv,axis=1)[bo]<.012;sh=dv*(RB*1.04+.0015-np.percentile(inner[kn_],3))+(B0-bc-((B0-bc)@dv)*dv)*.6;P[bo]+=sh;print('bow moved mm',(sh*1000).round(1))
# ---- triangles: front as in j4 ; behind, those of the thinned net without the stump of the generated plait
kj=[tuple(x) for x in np.sort(h['F'],1).tolist()];inj=set(kj);m=Ph[Fa].mean(1);mP=P[Fa].mean(1);keep=np.array([tuple(x) in inj for x in np.sort(Fa,1).tolist()]);bk=(m[:,2]<.047)&(col==0);keep|=bk
ra=(O.ungather((Ph-O.AT)/O.S)[0])[Fa].mean(1);stump=(col==0)&(m[:,2]<.047)&(((ra[:,1]<PA['cut'])&(np.abs(ra[:,0]-.005)<.115)&(ra[:,2]<-.075))|(P[Fa][...,1].min(1)<1.553)&(mP[:,2]<.03)&(mP[:,0]>-.02));keep&=~stump;print('stump',int(stump.sum()))
# what comes to the band goes into it: narrower and narrower, and nothing further than its middle
hb=hair&(Ph[:,2]<.047)
for _ in range(3):
    x=P-B0;a_=x@t0;r_=x-a_[:,None]*t0;rn=np.linalg.norm(r_,axis=1)+1e-9;lim=np.interp(a_,[-.06,-.030,-.0095,.0],[.2,.046,RB*.84,RB*.5]);g=ss(.066,.034,rn)*hb*(a_>-.045)*(a_<.035);nr=np.where(rn>lim,lim,rn);P+=((nr/rn-1)*g)[:,None]*r_;P-=(np.maximum(a_-.001,0)*g)[:,None]*t0
x=P-B0;a_=x@t0;rn=np.linalg.norm(x-a_[:,None]*t0,axis=1);inb=hb&(a_>-.003)&(rn<RB*.95);keep&=~((col==0)&(m[:,2]<.047)&inb[Fa].all(1))
# the lower edge, where neck hair and plait were cut off: one line that runs up to the band. What hangs under it goes, what crosses it ends on it
on_=hb&(P[:,0]>-.066)&(P[:,2]<.040)&~(rn<RB*1.3);fl=np.interp(P[:,0],[-.066,-.050,.00,.045,.080,.105],[1.560,1.580,1.587,1.589,1.592,1.594]);un_=np.maximum(fl-P[:,1],0)*on_;P[:,1]+=un_;mq=P[Fa].mean(1);lq=np.interp(mq[:,0],[-.066,-.050,.00,.045,.080,.105],[1.560,1.580,1.587,1.589,1.592,1.594]);under=(col==0)&(m[:,2]<.060)&(mq[:,0]>-.066)&(mq[:,0]<.10)&(mq[:,1]<lq+.0008)&(np.linalg.norm((mq-B0)-((mq-B0)@t0)[:,None]*t0,axis=1)>RB*1.2);keep&=~under;print('under the line',int(under.sum()))
# ---- the band: a ring of ribbon, a little full, closed towards the head
th=np.linspace(0,2*np.pi,21);e1=dv;e2=np.cross(t0,e1);pr=[(.0035,.02),(.0030,.80),(-.0095,.90),(-.0100,.98),(-.0045,1.06),(.0045,1.06),(.0095,.97),(.0095,.70)];bp=np.array([[B0+t0*z+(e1*np.cos(v)+e2*np.sin(v))*RB*f for v in th] for z,f in pr]);nr_,ns=bp.shape[:2];bp=bp.reshape(-1,3);i=np.arange(nr_-1)[:,None]*ns+np.arange(ns-1)[None];bf=np.stack([i,i+1,i+ns,i+1,i+ns+1,i+ns],-1).reshape(-1,3)
f0=np.cross(bp[bf[:,1]]-bp[bf[:,0]],bp[bf[:,2]]-bp[bf[:,0]])
if ((bp[bf].mean(1)-B0)*f0).sum()<0:bf=bf[:,[0,2,1]]
def vn(P,F):_,z=weld(P,1e-7);f=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);n=np.zeros((z.max()+1,3));[np.add.at(n,z[F[:,q]],f) for q in range(3)];return (n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-15))[z]
# its colour: a plain place of the bow
t=np.flatnonzero(col==2);tx=cv2.imread('w/herbalist-j4.png');uv=a['U'][Fa[t]];cc=np.stack([samp(tx,(uv*np.array(z)[None,:,None]).sum(1)) for z in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1).astype(float);md=np.median(cc,(0,1));p_,q_=uv[:,1]-uv[:,0],uv[:,2]-uv[:,0];ua=np.abs(p_[:,0]*q_[:,1]-p_[:,1]*q_[:,0]);sc=np.abs(cc-md).max((1,2))-ua*2e4;b=uv[sc.argmin()];print('colour of the band',md[::-1].round());bu=np.tile(b.mean(0),(len(bp),1));te=h['U'][n0:N1-nt];tc=samp(tx,te).astype(float)@LUM;bu[:2*ns]=te[np.abs(tc-np.percentile(tc,12)).argmin()]
# the back of the bow: hidden where it was made, and left out; it is seen now. From the dense net, in the plain colour
fu=pickle.load(open('w/herbalist-full.pkl','rb'))['parts']['head'];fP,fF=fu['P'].astype(float),fu['F'];fc=samp(cv2.imread('w/herbalist-head.png'),fu['U'][fF].mean(1)).astype(float)[:,::-1];fm=fP[fF].mean(1);vb=(fc[:,2]>fc[:,1]+5)&(fm[:,2]<.03)&(fm[:,1]<1.63)&(fm[:,0]>.05);_,fw=weld(fP,2e-6);fG=fw[fF]
for _ in range(3):v_=np.zeros(fw.max()+1);np.add.at(v_,fG[vb].ravel(),1);vb|=((v_[fG]>0).sum(1)==3)&(fc[:,2]>fc[:,1]-20)
Tb=Ph[Fa[col==2]];miss=np.flatnonzero(vb)[apart(fm[vb],Tb)>.0007];print('bow: dense',int(vb.sum()),'missing',len(miss));bm=fP[fF[miss]].reshape(-1,3)+sh;bn=fu['N'][fF[miss]].reshape(-1,3).astype(float)
k_=np.flatnonzero(keep&(col==0));e_=np.concatenate([G[k_][:,[0,1]],G[k_][:,[1,2]]]);from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
_,cl=cc(coo_matrix((np.ones(len(e_)),(e_[:,0],e_[:,1])),shape=(K,K)),False);nn=np.bincount(cl[G[k_][:,0]],minlength=cl.max()+1);cr=(nn[cl[G[k_][:,0]]]<14)&(m[k_][:,2]<.047)&(m[k_][:,1]<1.64);keep[k_[cr]]=0;print('crumbs',int(cr.sum()))
# ---- normals behind: the generated ones, turned as the net turned
hf=col==0
def mean(X):f=np.cross(X[Fa[hf][:,1]]-X[Fa[hf][:,0]],X[Fa[hf][:,2]]-X[Fa[hf][:,0]]);n=np.zeros((K,3));[np.add.at(n,G[hf][:,q],f) for q in range(3)];return (n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-15))[w]
A_,B_=mean(Ph),mean(P);v=np.cross(A_,B_);c_=(A_*B_).sum(1)[:,None];Na=a['N'].astype(float);Nn=Na*c_+np.cross(v,Na)+v*((v*Na).sum(1)[:,None])/(1+np.maximum(c_,-.9));Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-12;Nh=h['N'][:n0].astype(float);bh=(hair&(Ph[:,2]<.047));Nh[bh]=Nn[bh]
# ---- weights: behind, the head's as thinned; knot, band and the first of the plait go with the head
J,W=h['J'].copy(),h['W'].astype(float).copy();J[:n0][bh]=a['J'][bh];W[:n0][bh]=a['W'][bh];HD=[i for i,x in enumerate(d['names']) if x=='mixamorig:Head'][0]
def tohead(J,W,k):
    F_=np.zeros((len(J),len(d['names'])));np.add.at(F_,(np.repeat(np.arange(len(J)),4),J.astype(int).ravel()),W.ravel());F_*=(1-k)[:,None];F_[:,HD]+=k;o=np.argsort(-F_,1)[:,:4];z=np.take_along_axis(F_,o,1);z=np.where(z<.004,0,z);return np.where(z>0,o,0),z/z.sum(1,keepdims=True)
ip=slice(n0,N1-nt);Jp,Wp=tohead(J[ip],W[ip],ss(SB+.125,SB+.010,sv));J[ip],W[ip]=Jp,Wp
Ps=np.concatenate([P,Pp,h['P'][N1-nt:],bp,bm]);Ns=np.concatenate([Nh,vn(Pp,pf:=h['F'][((h['F']>=n0)&(h['F']<N1-nt)).all(1)]-n0),h['N'][N1-nt:],vn(bp,bf),bn]);
pfN=Ns[n0:N1-nt];old=h['N'][n0:N1-nt];Ns[n0:N1-nt]=np.where(((pfN*old).sum(1)>.3)[:,None],pfN,old)
rest=h['F'][(h['F']>=n0).all(1)];sm=np.r_[np.full(n0,9.),sv,np.full(nt,9.)];rest=rest[~((sm[rest]<SB-.004).all(1))]
F=np.concatenate([Fa[keep],rest,bf+N1,np.arange(len(bm)).reshape(-1,3)+N1+len(bp)]);kind=np.concatenate([np.where(col[keep]==2,'face',a['kind'][keep]),np.full(len(rest),'back hair ',object),np.full(len(bf)+len(miss),'face',object)]);kl=np.concatenate([col[keep],np.full(len(rest),3),np.full(len(bf)+len(miss),2)])
U=np.concatenate([h['U'],bu,np.tile(b.mean(0),(len(bm),1))]);J=np.concatenate([J,np.tile([HD,0,0,0],(len(bp)+len(bm),1))]);W=np.concatenate([W,np.tile([1.,0,0,0],(len(bp)+len(bm),1))])
# ---- unseen triangles behind go (body and all that hangs before them counted)
bd=pickle.load(open('w/herbalist-b5.pkl','rb'))['parts']['body'];up=bd['P'][bd['F']].mean(1)[:,1]>1.45;PA_=np.concatenate([Ps,bd['P']]);FA=np.concatenate([F,bd['F'][up]+len(Ps)]);vis=seen(PA_,FA,n=1500,span=.42,mid=np.array([.03,1.68,.03]),yaws=36,pitch=(-60,-40,-20,0,20,45,75))[:len(F)];mz=Ps[F].mean(1);un=(vis<1)&(mz[:,2]<.045)&np.isin(kl,(0,2))&(mz[:,1]<1.80);un&=~grow(Ps,F,(vis>0)&(mz[:,2]<.06),1);print('never seen behind',int(un.sum()));F,kind,kl=F[~un],kind[~un],kl[~un]
us=np.unique(F);to=np.full(len(Ps),-1);to[us]=np.arange(len(us));h.update(P=Ps[us].astype('f4'),N=Ns[us].astype('f4'),U=U[us].astype(h['U'].dtype),J=J[us].astype(h['J'].dtype),W=W[us].astype(h['W'].dtype),F=to[F].astype(h['F'].dtype),kind=kind,rim=np.zeros(len(us),bool),raw=np.zeros((len(us),3)));d['new5']=dict(kl=kl,was=us,n0=n0,N1=N1,nt=nt);pickle.dump(d,open('w/herbalist-j5.pkl','wb'));os.system('cp w/herbalist-j4.png w/herbalist-j5.png')
# ---- the front: corner for corner
f=np.zeros(n0,bool);f[Fa[(m[:,2]>.047)&keep].ravel()]=1;f&=Ph[:,2]>=.047;print('ahead of the ears moved, most mm',np.linalg.norm(P[f]-Pj[f],axis=1).max()*1000,'faces kept',sum(1 for x in np.sort(Fa[m[:,2]>.047],1).tolist() if tuple(x) in inj),'| head triangles',len(F))
g0=np.linalg.norm(np.cross(Ph[Fa][:,1]-Ph[Fa][:,0],Ph[Fa][:,2]-Ph[Fa][:,0]),axis=1);g1=np.linalg.norm(np.cross(P[Fa][:,1]-P[Fa][:,0],P[Fa][:,2]-P[Fa][:,0]),axis=1);z=keep&bk;print('area against the painted net, 5 50 95%',np.percentile(g1[z]/np.maximum(g0[z],1e-15),(5,50,95)).round(2))
if '--look' in sys.argv:
    def g(F,c):y=M_();y.P,y.N,y.F=Ps[us],Ns[us],to[F];y.U=np.zeros((len(us),2));y.tex=np.full((8,8,3),c,'u1');return y
    o=[g(F[kl==i],c) for i,c in((0,(120,180,225)),(1,(200,220,255)),(2,(170,80,120)),(3,(110,170,215)))];y=M_();y.__dict__.update(bd);y.tex=np.full((8,8,3),190,'u1');o.append(y)
    grid([[view(o,yy,p,.24,t,620,light=.6,back=.55) for yy,p,t in((-110,0,(-.03,1.60,.0)),(-150,-10,(-.0,1.60,.0)),(60,0,(.08,1.60,.0)),(110,10,(.08,1.60,.0)),(180,0,(.05,1.60,.0)))],[view(o,yy,p,.40,(.02,1.68,.02),620,light=.6,back=.55) for yy,p in((90,0),(45,0),(-45,0),(135,0),(180,0))]],'/home/claude/agents/jenabody/clay7.jpg')
