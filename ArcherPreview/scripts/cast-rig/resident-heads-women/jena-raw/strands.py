# strands.py NAME stage [--look] : the drawing in the hair: strands that run along the locks, the locks' shade and their shine, painted on the sheet of the thinned head (w/NAME-STAGE.pkl/.png). Hair alone changes; the face and what is not hair do not.
#  Where the hair runs is read from the dense net: a lock is bent across and straight along itself. Streams of noise along that give lines that begin and end like strokes. -> w/NAME-STAGE-drawn.png
from base import *
import pickle,time
from scipy.spatial import cKDTree
try:from people import P as PEOPLE
except ImportError:PEOPLE={}
who,stage=sys.argv[1:3];C=PEOPLE.get(who) or __import__('cast').CAST[who];O=HERE+'/w/'+who;D=dict(drawn=1.,**{});D.update(C.get('hairdraw',{}));t0=time.time();tick=lambda s:print('%5.1fs'%(time.time()-t0),s,flush=True)
full=pickle.load(open(O+'-full.pkl','rb'));H=full['parts']['head'];q=pickle.load(open(O+'-%s.pkl'%stage,'rb'));h=q['parts']['head'];pic=cv2.imread(O+'-%s.png'%stage);T=pic.shape[0]
# ---- the dense net, one corner a place; which of it is hair
P0=H['P'].astype(float);f,w=weld(P0,2e-6);V=P0[f];n=len(f);G=w[H['F']];ok=(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,2]!=G[:,0]);G=G[ok];fn=np.cross(V[G[:,1]]-V[G[:,0]],V[G[:,2]]-V[G[:,0]]);ar=np.linalg.norm(fn,axis=1);N=np.zeros((n,3));np.add.at(N,w,H['N']);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
hk=np.isin(h['kind'],['front hair','its inside','back hair ']);
# ---- texels: where they lie
_,Q,B=ras(np.c_[h['U']*T,np.zeros(len(h['U']))],h['F'],T,T);hit=Q>=0;F=h['F'];X=np.zeros((T,T,3));NX=np.zeros((T,T,3));X[hit]=(h['P'][F[Q[hit]]].astype(float)*B[hit][...,None]).sum(1);NX[hit]=(h['N'][F[Q[hit]]].astype(float)*B[hit][...,None]).sum(1);NX/=np.linalg.norm(NX,axis=-1,keepdims=True)+1e-9
# tips of locks that lie before the eyes were counted to the face: hair all the same, as far as the lock goes on and has its colour (brows and lashes hang together with no lock)
ct_=np.stack([samp(pic,(h['U'][F]*np.array(z)[None,:,None]).sum(1)) for z in((1/3,)*3,(.7,.15,.15),(.15,.7,.15),(.15,.15,.7))],1).astype(float);md=np.median(ct_[hk].reshape(-1,3),0);like=(np.abs(ct_-md).max(-1)<C.get('tipdiff',42)).mean(1)>=.75;_,wq=weld(h['P'],2e-6);Gq=wq[F];on=hk.copy();v_=np.zeros(wq.max()+1,bool)
for _ in range(60):
    v_[Gq[on].ravel()]=1;a_=on|(h['kind']=='face')&like&v_[Gq].any(1)
    if (a_==on).all():break
    on=a_
if C.get('browskip'):   # brows that a lock touches stay brows
    rw=(h['P'][F].mean(1)-q['at'])/q['S'];[on.__iand__(~((((rw[:,0]-x)/rx)**2+((rw[:,1]-y)/ry)**2<1)&~hk)) for x,y,rx,ry in C['keep'][:2]]
if who=='herbalist':
    # a lock's tip before the eye that had taken a lash's colour: it stands off the face; a scrap of hair colour that hangs together with no lock is skin
    import lashes as LS_
    H_=Head(HERE+'/'+C['head']);sf,_h=LS_.surface(H_.P,H_.U,H_.F,H_,O,C);rw=(h['P'][F].mean(1)-q['at'])/q['S'];dz=(rw[:,2]-LS_.many(sf,rw[:,0],rw[:,1]))*q['S'];ne=LS_.near(C,rw[:,0],rw[:,1]);add=(~on)&(h['kind']=='face')&(dz>.0022)&(ne<1.35)&(rw[:,1]>.44);on|=add;print('tips by depth',int(add.sum()))
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc_
    g_=Gq[on];e_=np.concatenate([g_[:,[0,1]],g_[:,[1,2]]]);_,l_=cc_(coo_matrix((np.ones(len(e_)),(e_[:,0],e_[:,1])),shape=(wq.max()+1,)*2),False);n_=np.bincount(l_[g_[:,0]],minlength=l_.max()+1);sm_=np.flatnonzero(on)[n_[l_[g_[:,0]]]<40];sm_=sm_[rw[sm_,2]>-.05];on[sm_]=0;scrap=sm_;print('scraps',len(sm_));_=0
print('tips of locks among the face: triangles',int((on&~hk).sum()));hk=on
rgb=pic[...,::-1].astype(float);hair=hit&hk[np.maximum(Q,0)]&(~C['other'](rgb) if C.get('other') else True);
nodraw=C.get('nodraw') or (C.get('other') and (lambda c:c[:,2]>c[:,1]-14))
if nodraw:   # a bow in the hair, triangle by triangle: its colour is not one of hair
    U=h['U'][F];ct=np.median(np.stack([samp(pic,(U*np.array(b)[None,:,None]).sum(1)) for b in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1)[:,::-1].astype(float);bow=nodraw(ct);_,wt=weld(h['P'],2e-6);GT=wt[F]
    for _ in range(3):v_=np.zeros(wt.max()+1);np.add.at(v_,GT[bow].ravel(),1);bow|=(v_[GT]>0).sum(1)==3
    hair&=~bow[np.maximum(Q,0)]
hair&=~(cv2.dilate((hit&~hk[np.maximum(Q,0)]).astype('u1'),np.ones((3,3)))>0)|~hit
hv=np.zeros(n,bool);d,i=cKDTree(X[hair][::5]).query(V,distance_upper_bound=.006);hv=np.isfinite(d);tick('hair texels %d corners %d of %d'%(hair.sum(),hv.sum(),n))
# ---- the way the hair runs: at each corner the change of the normal over the places near by (6 and 11 mm), least along the lock
iv=np.flatnonzero(hv);t=cKDTree(V);Te=np.zeros((n,3,3));area=np.zeros(n);[np.add.at(area,G[:,k],ar/6) for k in range(3)]
for r in(.005,.010,.018):
    for v,nb in zip(iv,t.query_ball_point(V[iv],r)):
        nb=np.array(nb);nb=nb[(N[nb]@N[v]>.2)]
        if len(nb)<6:continue
        x=V[nb]-V[v];dn=N[nb]-N[v];nn=N[v];a=np.cross(nn,[0,1,0] if abs(nn[1])<.9 else [1,0,0]);a/=np.linalg.norm(a);b=np.cross(nn,a);A=np.stack([x@a,x@b],1);D_=np.stack([dn@a,dn@b],1);W=area[nb]*np.exp(-(x**2).sum(1)/(.6*r)**2);M=(A*W[:,None]).T@A+np.eye(2)*1e-12;S=np.linalg.solve(M,(A*W[:,None]).T@D_);S=(S+S.T)/2;e,E=np.linalg.eigh(S);k=np.argsort(np.abs(e));al=(np.abs(e[k[1]])-np.abs(e[k[0]]))/(np.abs(e).sum()+15);d3=E[0,k[0]]*a+E[1,k[0]]*b;Te[v]+=max(al,0)*np.outer(d3,d3)*(1 if r<.015 else .6)
tick('locks read')
# a hint where nothing is said: hair falls (or runs to its knot)
K=C.get('knot');g=(np.array([0,-1,0])[None] if K is None else (lambda z:z/np.linalg.norm(z,axis=1,keepdims=True))(np.array(K)-V));g=np.broadcast_to(g,V.shape);g=g-(g*N).sum(1,keepdims=True)*N;Te+=.05*g[:,:,None]*g[:,None,:]
nbr=t.query(V[iv],k=26,distance_upper_bound=.014)
for it in range(D.get('even',9)):
    d_,j=nbr;m=np.isfinite(d_);j=np.where(m,j,0);c_=np.clip((N[iv][:,None]*N[j]).sum(-1),0,1)**2*m*hv[j]*np.exp(-(np.where(m,d_,1)/.007)**2);Z=(Te[j]*c_[...,None,None]).sum(1)/np.maximum(c_.sum(1),1e-9)[:,None,None];Te2=Te.copy();Te2[iv]=.35*Te[iv]+.65*Z;Te=Te2
Pn=np.eye(3)[None]-N[:,:,None]*N[:,None,:];Te=Pn@Te@Pn;e,E=np.linalg.eigh(Te);R=E[:,:,2];sg=np.sign((R*g).sum(1));R*=np.where(sg==0,1,sg)[:,None];tick('evened')
# ---- a cloud of places on the hair, half a millimetre apart, and streams through it
rng=np.random.default_rng(3);hg=hv[G].all(1);st=D.get('cloud',.0007);k=rng.poisson(ar[hg]/2/st**2);i=np.repeat(np.flatnonzero(hg),k);u=rng.random((len(i),2));fl=u.sum(1)>1;u[fl]=1-u[fl];bc=np.c_[1-u.sum(1),u]
CP=(V[G[i]]*bc[...,None]).sum(1);CN=(N[G[i]]*bc[...,None]).sum(1);CN/=np.linalg.norm(CN,axis=1,keepdims=True)+1e-9
def vec(tr,x,nx,k=5):
    # the direction at any place, signs made alike
    dd,j=tr.query(x,k=k,workers=-1);W=np.exp(-(dd/.004)**2)*np.clip((nx[:,None]*N[iv][j]).sum(-1),.02,1);Z=(Te[iv][j]*W[...,None,None]).sum(1);y=(R[iv][j]*W[...,None]).sum(1)
    for _ in range(4):y=np.einsum('nij,nj->ni',Z,y);y/=np.linalg.norm(y,axis=1,keepdims=True)+1e-12
    return y
tv=cKDTree(V[iv]);CR=vec(tv,CP,CN);tc=cKDTree(CP);tick('cloud %d'%len(CP))
# where each place goes in one step, forwards and back: the nearest place of the cloud there, on the same side of the hair
step=D.get('step',.0016)
def hop(s):
    d_,j=tc.query(CP+CR*step*s,k=4,workers=-1);bad=(CN[:,None]*CN[j]).sum(-1)<.35;c=np.where(bad,9,np.linalg.norm(CP[j]-(CP+CR*step*s)[:,None],axis=-1));b=c.argmin(1);r=np.arange(len(CP));o=j[r,b];stop=c[r,b]>.0022;return np.where(stop,r,o)
fw,bw=hop(1),hop(-1);tick('steps')
def grid_noise(cell,seed):
    q=np.floor(CP/cell).astype(np.int64);return np.random.default_rng(seed).random(1<<20)[((q[:,0]*73856093)^(q[:,1]*19349663)^(q[:,2]*83492791))&((1<<20)-1)]
def stream(x,k):
    a=x.copy();y=x.copy();F_=np.arange(len(x));B_=F_.copy();c=1.
    for s in range(k):F_=fw[F_];B_=bw[B_];wt=.5+.5*np.cos(np.pi*(s+1)/(k+1));y+=wt*(a[F_]+a[B_]);c+=2*wt
    return y/c
def even_(x):o=np.argsort(np.argsort(x));return o/len(x)       # equal shares: 0..1
near1=tc.query(CP,k=7,workers=-1)[1]
fine=even_(stream(stream(grid_noise(.0015,1),int(.045/step)),int(.022/step))[near1].mean(1));mid=even_(stream(grid_noise(.0030,2),int(.045/step))[near1].mean(1));wide=even_(stream(grid_noise(.0085,4),int(.060/step))[near1].mean(1));tick('streams')
# ---- how deep it lies between the locks: shade
from groove import field
Va=V[G].astype(float);ff=O+'-deep.npz'
sub=np.flatnonzero(rng.random(len(CP))<.25)
deep={r:field(Va,ar/2,CP[sub],CN[sub],r,s).astype(float) for r,s in((.006,.0012),(.014,.0026),(.032,.0055))};ts=cKDTree(CP[sub]);js=ts.query(CP,k=6,workers=-1)[1];deep={r:v[js].mean(1) for r,v in deep.items()}
for r in deep:deep[r]=stream(deep[r],int((.010 if r<.03 else .014)/step))
tick('shade read')
# ---- onto the sheet
xt,nt=X[hair],NX[hair];dd,j=tc.query(xt,k=6,workers=-1);W=np.exp(-(dd/.0009)**2)*(np.clip((nt[:,None]*CN[j]).sum(-1),.01,1))+1e-12;W/=W.sum(1,keepdims=True);g_=lambda v:(v[j]*W).sum(1)
L=dict(fine=g_(fine),mid=g_(mid),wide=g_(wide),d6=g_(deep[.006]),d14=g_(deep[.014]),d32=g_(deep[.032]),run=(CR[j]*W[...,None]).sum(1))
np.savez(O+'-%s-lines.npz'%stage,hair=hair,scrap=(hit&np.isin(Q,scrap)) if who=='herbalist' else np.zeros_like(hair),x=xt.astype('f4'),n=nt.astype('f4'),**{k:v.astype('f4') for k,v in L.items()});tick('done')
