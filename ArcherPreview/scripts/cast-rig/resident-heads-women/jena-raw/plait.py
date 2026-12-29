# plait.py [--look] : Jena's plait as three strands that really cross, in place of the lump of 330 triangles on her body. The lump stays as a dark core, drawn in to its middle (it closes the shoulder of her dress).
#  w/herbalist-full.pkl -> w/herbalist-plait.pkl: dict(P,N,J,W,F,s (0..1 along),strand,uv (u round 0..1, v in half turns),core: positions of the body)
from base import *
import pickle
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
def rows(d):
    # the old plait: triangles of the body, by colour, in one piece
    b=d['parts']['body'];P,F=b['P'].astype(float),b['F'];tex=cv2.imread(HERE+'/w/herbalist-body.png');m=P[F].mean(1);c=np.median(np.stack([samp(tex,(b['U'][F]*np.array(w)[None,:,None]).sum(1)) for w in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1)[:,::-1].astype(float)
    t=(c[:,0]>140)&(c[:,1]>c[:,2]+16)&(c[:,0]-c[:,2]>48)&(m[:,0]>.03)&(m[:,1]>1.29)&(m[:,1]<1.7);_,w=weld(P,2e-6);G=w[F];e=np.concatenate([G[t][:,[0,1]],G[t][:,[1,2]]]);n,c_=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(w.max()+1,)*2),False);l=c_[G[t][:,0]];big=np.bincount(l).argmax();i=np.flatnonzero(t)[l==big];o=np.zeros(len(F),bool);o[i]=1;return b,o,w,G
# the way of its middle, metres, and how wide and how deep it is there
# (the way is laid by way4.py: under the bow, round the collar, over the shoulder near the neck, down the front by its weight)
_w=np.load(HERE+'/w/way.npz') if os.path.exists(HERE+'/w/way.npz') else None
if _w is not None:WAY,WIDE,DEEP,LOOK=(_w[k] for k in('WAY','WIDE','DEEP','LOOK'))
def curve(n=400):
    from scipy.interpolate import CubicSpline
    L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(WAY,axis=0),axis=1))];s=np.linspace(0,L[-1],n);C=CubicSpline(L,WAY)(s);T=np.gradient(C,s,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);from scipy.interpolate import PchipInterpolator as PI;return s,C,T,PI(L,WIDE)(s),PI(L,DEEP)(s)
SHARP=1.55
LOBE=1.95      # one whole turn of a strand, in widths of the plait
FACE=np.array([.42,.10,.90])   # where its flat side looks
def strands(ring=12,step=.0085):
    s,C,T,w,dp=curve();L_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(WAY,axis=0),axis=1))];FACE=np.stack([np.interp(s,L_,LOOK[:,i]) for i in range(3)],1);ph=np.r_[0,np.cumsum(2*np.pi/(LOBE*.5*(w[1:]+w[:-1]))*np.diff(s))];out=[]
    Z=FACE-(T*FACE).sum(1)[:,None]*T;Z/=np.linalg.norm(Z,axis=1,keepdims=True);X=np.cross(T,Z)
    for k in range(3):
        a=ph+2*np.pi*k/3+.4;x=np.sin(a)*(w*.262);z=np.sin(2*a)*(dp*.150);c=C+X*x[:,None]+Z*z[:,None];t=np.gradient(c,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True)
        # across the strand: in the flat of the plait, and out of it. It is broad where it lies on top, and leans the way it goes
        A=np.cross(t,Z);A/=np.linalg.norm(A,axis=1,keepdims=True);B=np.cross(A,t);out.append((c,t,A,B,a,w*.262*1.30,dp*.33))
    return s,ph,out,(C,T,X,Z,w,dp)
def build(ring=12,turn=9):
    # turn: rings in half a turn; one ring lies on every whole half turn, where the drawing begins anew
    s,ph,S,fr=strands();P,U,F,K,SS,MM=[],[],[],[],[],[];th=np.linspace(0,2*np.pi,ring+1);base=0
    for k,(c,t,A,B,a,ra,rb) in enumerate(S):
        g_=np.pi/turn;j=np.arange(np.ceil(a[0]/g_),np.floor(a[-1]/g_)+1)*g_
        if j[0]-a[0]>.2*g_:j=np.r_[a[0],j]
        if a[-1]-j[-1]>.2*g_:j=np.r_[j,a[-1]]
        # the ring on a half turn twice: the end of one drawing, the beginning of the next
        v=[];h=[]
        for q in j:
            x=q/np.pi;w=abs(x-round(x))<1e-6;H=int(np.floor(x+1e-6))
            if w and len(v) and q!=j[-1]:v+=[(q,1.,H-1),(q,0.,H)]
            elif w and len(v):v.append((q,1.,H-1))
            else:v.append((q,x-H,H))
        v=np.array(v);at=np.interp(v[:,0],a,s);n=len(v)-1;g=lambda y:np.stack([np.interp(at,s,y[:,i]) for i in range(3)],1);c_,A_,B_=g(c),g(A),g(B);end=np.minimum(ss(-.004,.012,at),ss(-.004,.012,s[-1]-at))*.75+.25;r1,r2=np.interp(at,s,ra)*end,np.interp(at,s,rb)*end;co,si=np.cos(th),np.sin(th);sq=lambda y,e:np.sign(y)*np.abs(y)**e   # a little fuller than an ellipse
        P.append((c_[:,None]+A_[:,None]*(sq(co,.80)[None,:]*r1[:,None])[...,None]+B_[:,None]*(sq(si,SHARP)[None,:]*r2[:,None])[...,None]).reshape(-1,3));MM.append(np.repeat(c_,ring+1,0));U.append(np.stack([np.broadcast_to(th/(2*np.pi),(n+1,ring+1)),np.broadcast_to(v[:,1][:,None],(n+1,ring+1)),np.broadcast_to((v[:,2]%2)[:,None],(n+1,ring+1))],-1).reshape(-1,3));SS.append(np.repeat(at/s[-1],ring+1))
        r=np.flatnonzero(v[1:,2]==v[:-1,2]);i=r[:,None]*(ring+1)+np.arange(ring)[None,:];q=np.stack([i,i+ring+1,i+1,i+1,i+ring+1,i+ring+2],-1).reshape(-1,3)+base;F.append(q);K.append(np.full(len(q),k));base+=(n+1)*(ring+1)
    P,U,F,K,SS=map(np.concatenate,(P,U,F,K,SS));_,w=weld(P,1e-7);fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N=np.zeros((w.max()+1,3));[np.add.at(N,w[F[:,i]],fn) for i in range(3)];N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-15;N=N[w]
    # outward
    mid=np.concatenate(MM)
    if ((P-mid)*N).sum()<0:F=F[:,[0,2,1]];N=-N
    return P,N,U,F,K,SS
if __name__=='__main__':
    d=pickle.load(open(HERE+'/w/herbalist-full.pkl','rb'));b,old,w,G=rows(d);print('old plait: triangles',int(old.sum()));P,N,U,F,K,SS=build()
    # held as the old one was: the weights near by, evened
    J=len(d['names']);WB=np.zeros((len(b['P']),J));np.add.at(WB,(np.repeat(np.arange(len(b['P'])),4),b['J'].ravel()),b['W'].ravel());v=np.unique(b['F'][old]);t=cKDTree(b['P'][v]);s,C,T,wd,dp=curve();mid=np.stack([np.interp(SS*s[-1],s,C[:,i]) for i in range(3)],1);q=mid*.45+P*.55;dd=np.linalg.norm(q[:,None]-b['P'][v][None],axis=2);g=np.exp(-(dd/.022)**2)+1e-9;W=(g@WB[v])/g.sum(1,keepdims=True)
    # above the knot it is the head's alone
    hd=[i for i,x in enumerate(d['names']) if x=='mixamorig:Head'][0];k=ss(1.585,1.61,P[:,1])[:,None];o=np.zeros(J);o[hd]=1;W=W*(1-k)+o*k;ji=np.argsort(-W,1)[:,:4];wi=np.take_along_axis(W,ji,1);wi/=wi.sum(1,keepdims=True)
    # the lump, drawn in: corners that the dress shares stay
    B0=b['P'].astype(float).copy();o_=np.zeros(w.max()+1,bool);o_[G[old].ravel()]=1;cl=np.zeros(w.max()+1,bool);cl[G[~old].ravel()]=1;mv=(o_&~cl)[w];x=B0[mv];j=cKDTree(C).query(x)[1];core=B0.copy();core[mv]=C[j]+(x-C[j])*.22
    # what stands over the knot goes
    lost=old&(B0[b['F']][...,1].max(1)>1.562);print('core corners moved',int(mv.sum()),'over the knot, gone',int(lost.sum()))
    from thinlib import seen,grow
    # triangles nobody ever sees (inside, between the strands)
    oth=core;FP=np.concatenate([F,b['F'][~lost]+len(P)]);vis=seen(np.concatenate([P,core]),FP,n=2200,span=1.0,mid=np.array([.19,1.45,0]),yaws=36,pitch=(-50,-25,0,25,50))[:len(F)];keep=grow(P,F,vis>2,1)
    e=np.zeros(len(P),bool);e[F[keep].ravel()]=1;print('strands: triangles',len(F),'seen',int(keep.sum()));F,K=F[keep],K[keep];u=np.unique(F);to=np.full(len(P),-1);to[u]=np.arange(len(u))
    pickle.dump(dict(P=P[u],N=N[u],U=U[u],J=ji[u],W=wi[u],F=to[F],strand=K,s=SS[u],core=core,lost=lost,old=old),open(HERE+'/w/herbalist-plait.pkl','wb'));print('corners',len(u),'triangles',len(F))
    from dress import dress;dress(b,core,old)
    if '--look' in sys.argv:
        x=M_();x.__dict__.update(b);x.tex=cv2.imread(HERE+'/w/herbalist-body2.png');x.P=core;x.F=b['F'][~lost];y=M_();y.P,y.N,y.F=P[u],N[u],to[F];y.U=np.zeros((len(u),2));y.tex=np.full((8,8,3),(130,175,215),'u1');z=M_();h=pickle.load(open(HERE+'/w/herbalist-qht20000.pkl','rb'))['parts']['head'];z.__dict__.update(h);z.tex=cv2.imread(HERE+'/w/herbalist-ht20000.png');x0=M_();x0.__dict__.update(b);x0.tex=cv2.imread(HERE+'/w/herbalist-body.png')
        a=(.17,1.48,-.02);V=((0,0),(45,0),(90,0),(140,0),(180,0));grid([[view(o,yy,p,.5,a,520,light=.35,back=.8) for yy,p in V] for o in([x0,z],[x,y,z],[x,y])],'/home/claude/agents/heads/plait.jpg')
