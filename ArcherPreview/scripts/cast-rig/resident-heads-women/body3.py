# body3.py : Jena's body made whole and round. Her left shoulder, bodice and arm had the old plait, its ribbon and its end melted into them: they are the right ones in the mirror now, held as her left ones were. Then corners become curves: the
#  triangles that stand farthest from the smooth surface are divided (Phong: a new corner lies where the planes at both ends meet it). Hands stay as they are. w/herbalist-full.pkl -> w/herbalist-b3.pkl
from base import *
import pickle
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
D=pickle.load(open(HERE+'/w/herbalist-full.pkl','rb'));b=D['parts']['body'];names=[x.replace('mixamorig:','') for x in D['names']];nJ=len(names);WANT=int(sys.argv[1]) if len(sys.argv)>1 else 21500;CUT=1.212
P=b['P'].astype(float);N=b['N'].astype(float);U=b['U'].astype(float);F=b['F'].astype(int);W=np.zeros((len(P),nJ));np.add.at(W,(np.repeat(np.arange(len(P)),4),b['J'].ravel()),b['W'].ravel());
# corners a hair's breadth apart are one (a line across her skirt was never sewn)
pr_=cKDTree(P).query_pairs(3e-4,output_type='ndarray');_,g_=cc(coo_matrix((np.ones(len(pr_)),(pr_[:,0],pr_[:,1])),shape=(len(P),)*2),False);c_=np.bincount(g_);P=np.stack([np.bincount(g_,P[:,i])/c_ for i in range(3)],1)[g_];Wm=np.zeros((len(c_),nJ));np.add.at(Wm,g_,W);W=(Wm/c_[:,None])[g_]
# the herbs in her pocket stand before the belt: they are not cut with it
cl=samp(cv2.imread(HERE+'/w/herbalist-body2.png'),U[F].mean(1))[:,::-1].astype(float);herb=(cl[:,1]>cl[:,2]+15)&(cl[:,1]>cl[:,0]-4)&(P[F][...,2].mean(1)>.17)&(P[F][...,1].mean(1)>.98);print('herbs: triangles',int(herb.sum()))
A=np.c_[P,N,U,W]
def clip(A,F,ax,v,sign):
    # what lies on one side of a plane; the triangles on it are cut
    d=(A[:,ax]-v)*sign;z_=np.abs(d)<4e-4;A=A.copy();A[z_,ax]=v;d=np.where(z_,0,d);s=d[F];keep=(s>=0).all(1);cut=~keep&(s>0).any(1);out=[F[keep]];new=[];base=len(A);mem={}
    def at(i,j):
        k=(min(i,j),max(i,j))
        if k not in mem:t=d[k[0]]/(d[k[0]]-d[k[1]]);x=A[k[0]]*(1-t)+A[k[1]]*t;x=x.copy();x[ax]=v;mem[k]=base+len(new);new.append(x)
        return mem[k]
    ad=[]
    for f in F[cut]:
        poly=[]
        for q in range(3):
            i,j=f[q],f[(q+1)%3]
            if d[i]>=0:poly.append(i)
            if d[i]*d[j]<0:poly.append(at(i,j))
        for q in range(1,len(poly)-1):ad.append((poly[0],poly[q],poly[q+1]))
    A=np.concatenate([A,np.array(new)]) if new else A;F=np.concatenate(out+([np.array(ad)] if ad else []));u=np.unique(F);to=np.full(len(A),-1);to[u]=np.arange(len(u));return A[u],to[F]
def comps(A,F):
    _,w=weld(A[:,:3],2e-6);G=w[F];e=np.concatenate([G[:,[0,1]],G[:,[1,2]]]);n,c=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(w.max()+1,)*2),False);return c[G[:,0]]
pick=lambda A,F,t:(lambda f:(lambda u:(A[u],np.searchsorted(u,f)))(np.unique(f)))(F[t])
HA,HF=pick(np.c_[P,N,U,W],F,herb);F=F[~herb]
# ---- right half: whole; what of it goes into the mirror
R_,Rf=clip(A,F,0,0.,-1);Up,Uf=clip(R_,Rf,1,CUT-.004,1);Lo,Lf=clip(R_,Rf,1,CUT-.004,-1);k=comps(Lo,Lf);m=Lo[Lf][...,:3].mean(1);hand=np.isin(np.array(names,object)[Lo[Lf][:,0,8:].argmax(1)],['RightHand']);arm=np.unique(k[hand&(m[:,0]<-.33)]);print('arm pieces below the belt',len(arm));isarm=np.isin(k,arm)
# the arm hangs free of the skirt below that height: it goes along
LA,LAf=pick(Lo,Lf,isarm);LS,LSf=pick(Lo,Lf,~isarm)
# ---- left half below the belt, without its arm
L_,Lef=clip(A,F,0,0.,1);LL,LLf=clip(L_,Lef,1,CUT,-1);k=comps(LL,LLf);m=LL[LLf][...,:3].mean(1);dom=np.array(names,object)[LL[LLf][:,0,8:].argmax(1)];hand=np.array(['LeftHand' in str(x) for x in dom])&(m[:,0]>.33);arm=np.unique(k[hand]);small=np.array([(k==q).sum() for q in range(k.max()+1)]);drop=np.isin(k,arm)|((m[:,1]>.95)&(m[:,0]>.21)&(m[:,2]<.09)&np.isin(dom,['LeftArm','LeftForeArm','LeftShoulder']));LL,LLf=pick(LL,LLf,~drop);print('left arm and what hung on it: triangles',int(drop.sum()))
join=lambda L:(np.concatenate([a for a,_ in L]),np.concatenate([f+o for (a,f),o in zip(L,np.cumsum([0]+[len(a) for a,_ in L])[:-1])]))
mirror=np.concatenate([np.ones(len(Uf),bool),np.ones(len(LAf),bool),np.zeros(len(LSf)+len(LLf),bool)]);A,F=join([(Up,Uf),(LA,LAf),(LS,LSf),(LL,LLf),(HA,HF)]);mirror=np.r_[mirror,np.zeros(len(HF),bool)];print('base triangles',len(F),'of them mirrored',int(mirror.sum()))
# ---- round
domv=A[:,8:].argmax(1);isH=np.array(['Hand' in x for x in names])[domv]
def topo(A,F):
    f,w=weld(A[:,:3],2e-6);G=w[F];K=w.max()+1;fn=np.cross(A[F[:,1],:3]-A[F[:,0],:3],A[F[:,2],:3]-A[F[:,0],:3]);ar=np.linalg.norm(fn,axis=1);fu=fn/(ar[:,None]+1e-15);return f,w,G,K,fu,ar
def smooth_normals(A,F,crease=48):
    # each corner of each triangle: the mean of the triangles round it that do not turn away more than the crease; places once per corner (weights by angle)
    f,w,G,K,fu,ar=topo(A,F);p=A[F][...,:3];an=np.zeros((len(F),3))
    for q in range(3):a=p[:,(q+1)%3]-p[:,q];c=p[:,(q+2)%3]-p[:,q];an[:,q]=np.arccos(np.clip((a*c).sum(1)/(np.linalg.norm(a,axis=1)*np.linalg.norm(c,axis=1)+1e-15),-1,1))
    co=G.ravel();tr=np.repeat(np.arange(len(F)),3);o=np.argsort(co);co_,tr_,an_=co[o],tr[o],an.ravel()[o];st=np.searchsorted(co_,np.arange(K+1));out=np.zeros((len(F),3,3));cs=np.cos(np.radians(crease))
    for t in range(len(F)):
        for q in range(3):
            a,z=st[G[t,q]],st[G[t,q]+1];nb=tr_[a:z];ok=(fu[nb]@fu[t])>cs;v=(fu[nb][ok]*an_[a:z][ok][:,None]).sum(0);out[t,q]=v/(np.linalg.norm(v)+1e-15)
    return out,w,G
for it in range(3):
    CN,w,G=smooth_normals(A,F);n=len(F);E=np.concatenate([G[:,[0,1]],G[:,[1,2]],G[:,[2,0]]]);es=np.sort(E,1);key=es[:,0]*(w.max()+1)+es[:,1];uq,inv,cnt=np.unique(key,return_inverse=True,return_counts=True)
    pa=np.concatenate([A[F[:,q],:3] for q in range(3)]);pb=np.concatenate([A[F[:,(q+1)%3],:3] for q in range(3)]);na=np.concatenate([CN[:,q] for q in range(3)]);nb=np.concatenate([CN[:,(q+1)%3] for q in range(3)])
    for V_,q_ in((na,pa),(nb,pb)):z0=(np.abs(q_[:,0])<1e-7)&(q_[:,1]>CUT);V_[z0,0]=0;V_[z0]/=np.linalg.norm(V_[z0],axis=1,keepdims=True)+1e-12
    mid=(pa+pb)/2;dz=-.5*(((mid-pa)*na).sum(1)[:,None]*na+((mid-pb)*nb).sum(1)[:,None]*nb);ln=np.linalg.norm(pb-pa,axis=1);big=np.linalg.norm(dz,axis=1);dz*=np.minimum(1,.11*ln/np.maximum(big,1e-9))[:,None]
    disp=np.zeros((len(uq),3));np.add.at(disp,inv,dz);disp/=cnt[:,None]
    # an open edge (hem, collar) runs on as a curve of its own
    op=cnt[inv]==1;Vp=np.zeros((w.max()+1,3));Vp[w]=A[:,:3];nx={};[nx.setdefault(a,[]).append(z) for a,z in E[op]];pv={};[pv.setdefault(z,[]).append(a) for a,z in E[op]]
    mid0=(np.abs(pa[:,0])<1e-7)&(np.abs(pb[:,0])<1e-7)
    for i in np.flatnonzero(op&~mid0):
        a,z=E[i];p_=pv.get(a,[]);q_=nx.get(z,[])
        if len(p_)==1 and len(q_)==1:
            d1=Vp[a]-Vp[p_[0]];d2=Vp[q_[0]]-Vp[z];e=Vp[z]-Vp[a];c=lambda x,y:(x@y)/(np.linalg.norm(x)*np.linalg.norm(y)+1e-12)
            if min(c(d1,e),c(d2,e))>.5:v_=(-Vp[p_[0]]+Vp[a]+Vp[z]-Vp[q_[0]])/16;disp[inv[i]]=v_*min(1,.07*np.linalg.norm(e)/(np.linalg.norm(v_)+1e-12))
            else:disp[inv[i]]=0
        else:disp[inv[i]]=0
    onx=np.zeros(len(uq),bool);onx[inv[(np.abs(pa[:,0])<1e-7)&(np.abs(pb[:,0])<1e-7)]]=1;disp[onx,0]=0
    # the cut at the belt stays where it is
    iscut=np.zeros(len(uq),bool);iscut[inv[op&(np.abs(pa[:,1]-pb[:,1])<1e-6)&(np.abs(pa[:,1]-CUT)<.0045)]]=1;disp[iscut]=0
    ph=isH[np.concatenate([F[:,0],F[:,1],F[:,2]])]|isH[np.concatenate([F[:,1],F[:,2],F[:,0]])];hh=np.zeros(len(uq),bool);hh[inv[ph]]=1
    my=(pa[:,1]+pb[:,1])/2;pri=np.linalg.norm(disp,axis=1)[inv];wt=np.where(my>1.0,1.5,np.where(my>.86,1.2,1.))*np.where(my<.28,.45,1.);armv=np.isin(np.array(names,object)[A[np.concatenate([F[:,0],F[:,1],F[:,2]]),8:].argmax(1)],['RightArm','RightForeArm','RightShoulder']);wt=np.where(armv,1.7,wt)
    # long edges first of all where the outline turns
    pr=np.zeros(len(uq));np.maximum.at(pr,inv,pri*wt);pr[hh]=0;pr[pr<.00022]=0
    mirE=np.concatenate([mirror]*3);cost=np.zeros(len(uq));np.add.at(cost,inv,np.where(mirE,2,1));o=np.argsort(-pr);o=o[pr[o]>0];room=WANT-(n+mirror.sum());
    if it<2:room*=.62 if it==0 else .8
    cs=np.cumsum(cost[o]);take=o[cs<=room];sp=np.zeros(len(uq),bool);sp[take]=1
    if not sp.any():break
    # new corners: one for each side of a seam of the picture
    s3=sp[inv].reshape(3,n).T;mem={};new=[];base=len(A);vid=inv.reshape(3,n).T
    def mk(i,j,e):
        k_=(min(i,j),max(i,j))
        if k_ not in mem:x=(A[i]+A[j])/2;x[:3]+=disp[e];mem[k_]=base+len(new);new.append(x)
        return mem[k_]
    nf=[];nm=[]
    for t in range(n):
        a,b_,c=F[t];s=s3[t];m0=mirror[t]
        if not s.any():nf.append((a,b_,c));nm.append(m0);continue
        e0=mk(a,b_,vid[t,0]) if s[0] else None;e1=mk(b_,c,vid[t,1]) if s[1] else None;e2=mk(c,a,vid[t,2]) if s[2] else None;T=[]
        if s.all():T=[(a,e0,e2),(e0,b_,e1),(e2,e1,c),(e0,e1,e2)]
        elif s.sum()==1:T=[(a,e0,c),(e0,b_,c)] if s[0] else [(a,b_,e1),(a,e1,c)] if s[1] else [(a,b_,e2),(e2,b_,c)]
        else:
            L=lambda i,j:np.linalg.norm((A[i] if i<base else new[i-base])[:3]-(A[j] if j<base else new[j-base])[:3])
            if not s[2]:T=[(e0,b_,e1)]+([(a,e0,e1),(a,e1,c)] if L(a,e1)<L(e0,c) else [(a,e0,c),(e0,e1,c)])
            elif not s[0]:T=[(e1,c,e2)]+([(b_,e1,e2),(b_,e2,a)] if L(b_,e2)<L(e1,a) else [(b_,e1,a),(e1,e2,a)])
            else:T=[(e2,a,e0)]+([(c,e2,e0),(c,e0,b_)] if L(c,e0)<L(e2,b_) else [(c,e2,b_),(e2,e0,b_)])
        nf+=T;nm+=[m0]*len(T)
    A=np.concatenate([A,np.array(new)]);F=np.array(nf);mirror=np.array(nm);domv=A[:,8:].argmax(1);isH=np.array(['Hand' in x for x in names])[domv];print('round',it,'edges divided',int(sp.sum()),'triangles',len(F),'with the mirror',len(F)+int(mirror.sum()),'farthest step mm %.1f'%(np.linalg.norm(disp[sp],axis=1).max()*1000))
CN,w,G=smooth_normals(A,F,55)
# corners by place, normal and picture
P=A[F][...,:3].reshape(-1,3);N=CN.reshape(-1,3);U=A[F][...,6:8].reshape(-1,2);W=A[F][...,8:].reshape(-1,nJ);on0=(np.abs(P[:,0])<1e-7)&np.repeat(mirror,3);N[on0,0]=0;N/=np.linalg.norm(N,axis=1,keepdims=True)
pickle.dump(dict(P=P,N=N,Uold=U,W=W,mirror=mirror,names=names),open(HERE+'/w/herbalist-b3.pkl','wb'));print('done',len(P)//3)
