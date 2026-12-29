# ribbon.py : the lower end of Jena's plait as in her portrait: a band round it, a bow of two loops and two ends, and under it the hair loose in five locks. It hangs in front of the sleeve, a finger's breadth clear of it, held by the arm it hangs from.
#  w/herbalist-b3.pkl -> w/herbalist-rb.pkl: bow (body's sheet), tail (the head's: the tile of the plait)
from base import *
import pickle
from scipy.spatial import cKDTree
from thinlib import apart
d=pickle.load(open('w/herbalist-b3.pkl','rb'));names=d['names'];m=d['mirror'];tri=d['P'].reshape(-1,3,3);wt=d['W'].reshape(-1,3,len(names));sw=[names.index(n.replace('Right','#').replace('Left','Right').replace('#','Left')) for n in names]
Tm=(tri[m]*[-1,1,1])[:,::-1];Wm=wt[m][:,::-1][:,:,sw];Tn=np.cross(Tm[:,1]-Tm[:,0],Tm[:,2]-Tm[:,0]);Tn/=np.linalg.norm(Tn,axis=1,keepdims=True)+1e-15;arm=(Tm[...,0].min(1)>.17)&(Tm[...,1].max(1)>1.0)
K=np.array([.2700,1.3480,.0290]);down=np.array([.24,-.94,.18]);down/=np.linalg.norm(down);out=np.array([.30,.12,.94]);out-=out@down*down;out/=np.linalg.norm(out);side=np.cross(down,out)   # to her left, outwards
if side[0]<0:side=-side
st=cKDTree(Tm[arm].mean(1))
def clear(c,r):
    # a middle line, held clear of the sleeve by r
    c=c.copy()
    for _ in range(6):
        dd,j=st.query(c,k=12);n=Tn[arm][j].mean(1);n/=np.linalg.norm(n,axis=1,keepdims=True);h=((c[:,None]-Tm[arm][j].mean(2))*Tn[arm][j]).sum(-1).min(1);c+=(np.maximum(r-h,0))[:,None]*(n*.5+out*.5)
        c[1:-1]=c[1:-1]*.6+.2*(c[2:]+c[:-2])
    return c
def tube(c,ax,ay,ring,close=(1,1)):
    # c: middle line; ax, ay: half axes as vectors for each step
    th=np.linspace(0,2*np.pi,ring+1);P=(c[:,None]+ax[:,None]*np.cos(th)[None,:,None]+ay[:,None]*np.sin(th)[None,:,None]);n=len(c)-1;i=np.arange(n)[:,None]*(ring+1)+np.arange(ring)[None,:];F=np.stack([i,i+1,i+ring+1,i+1,i+ring+2,i+ring+1],-1).reshape(-1,3);U=np.stack([np.broadcast_to(th/(2*np.pi),(n+1,ring+1)),np.broadcast_to(np.linspace(0,1,n+1)[:,None],(n+1,ring+1))],-1);return P.reshape(-1,3),F,U.reshape(-1,2)
def normals(P,F):
    _,w=weld(P,1e-7);fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N=np.zeros((w.max()+1,3));[np.add.at(N,w[F[:,i]],fn) for i in range(3)];return (N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-15))[w]
def fix(P,F,c):
    N=normals(P,F);mid=c[np.clip(cKDTree(c).query(P)[1],0,len(c)-1)]
    if ((P-mid)*N).sum()<0:F=F[:,[0,2,1]];N=-N
    return P,N,F
bow=[];tail=[]
# ---- the band
t=np.linspace(0,1,7);c=K+down[None]*((t-.5)*.026)[:,None];r=.0168+.0042*np.sin(np.pi*t);bow.append(('band',)+fix(*tube(c,side[None]*r[:,None]*1.08,out[None]*r[:,None],14)[:2],c)+(np.zeros((7*15)),))
# ---- the knot, and two loops: full near the middle, round at the end, one a little higher
kn=K+out*.021;t=np.linspace(0,1,7);c=kn+down[None]*((t-.5)*.021)[:,None];r=.0088*np.sin(np.pi*(.10+.80*t))**.7;bow.append(('knot',)+fix(*tube(c,side[None]*r[:,None]*1.15,out[None]*r[:,None]*.95,10)[:2],c)+(np.zeros(7*11),))
for sg,L,lift in((1,.056,.42),(-1,.048,.75)):
    dr=side*sg*np.cos(lift)-down*np.sin(lift);dr/=np.linalg.norm(dr);up=np.cross(out,dr);up/=np.linalg.norm(up);t=np.r_[0,np.linspace(.06,1,11)];w=np.interp(t,[0,.12,.45,.75,.92,1.],[.0052,.0085,.0185,.0205,.0150,.0010]);h=np.interp(t,[0,.12,.45,.75,.92,1.],[.0042,.0060,.0118,.0112,.0070,.0008]);c=kn+dr[None]*(L*t)[:,None]+out[None]*(.004*np.sin(np.pi*t)-.003*t)[:,None]+down[None]*(.012*t**2)[:,None];c=np.r_[c[:3],clear(c,.017)[3:]];P,F,_=tube(c,up[None]*w[:,None],out[None]*h[:,None],12);bow.append(('loop',)+fix(P,F,c)+(np.repeat(t,13),))
# ---- two ends, cut like a swallow's tail
for sg,L,sp in((1,.098,.50),(-1,.078,.34)):
    n=9;t=np.linspace(0,1,n);dr=down*np.cos(sp)+side*sg*np.sin(sp);c=kn+out*.0035-down*.002+dr[None]*(L*t)[:,None]+out[None]*(.006*np.sin(t*7+sg)*t+.004*t)[:,None];c=clear(c,.026);tg=np.gradient(c,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True);b=np.cross(tg,out);b/=np.linalg.norm(b,axis=1,keepdims=True);nn=np.cross(b,tg);tw=.35*np.sin(t*4)*sg;bb=b*np.cos(tw)[:,None]+nn*np.sin(tw)[:,None];nn=np.cross(bb,tg);nn*=np.sign((nn@out).mean());w=np.interp(t,[0,.15,1],[.0045,.0075,.0145]);th=.0013;rows=[]
    for i in range(n):
        cut=.013*(i==n-1);q=[c[i]-bb[i]*w[i],c[i]-tg[i]*cut+nn[i]*.0022*np.cos(t[i]*9),c[i]+bb[i]*w[i]];rows.append([q[0]+nn[i]*th,q[1]+nn[i]*th,q[2]+nn[i]*th,q[2]-nn[i]*th,q[1]-nn[i]*th,q[0]-nn[i]*th,q[0]+nn[i]*th])
    P=np.array(rows).reshape(-1,3);i=np.arange(n-1)[:,None]*7+np.arange(6)[None,:];F=np.stack([i,i+1,i+7,i+1,i+8,i+7],-1).reshape(-1,3);e=(n-1)*7;F=np.r_[F,[[e,e+5,e+1],[e+1,e+5,e+4],[e+1,e+4,e+2],[e+2,e+4,e+3]]];P,N,F=fix(P,F,c);bow.append(('end',P,N,F,np.repeat(t,7)))
# ---- the hair under it, five locks
rng=np.random.default_rng(4)
for i,(a,L,cu) in enumerate(((0.,.178,.010),(1.25,.160,-.012),(2.6,.166,.014),(3.8,.150,-.009),(5.1,.172,.012))):
    n=13;t=np.linspace(0,1,n);o=side*np.cos(a)+out*np.sin(a)*.72;sp=.0085+.0100*np.sin(np.pi*np.clip(t*1.05,0,1)**.75)-.004*t;c=K+down[None]*(.008+L*t)[:,None]+o[None]*sp[:,None]+out[None]*(.010*t)[:,None]+side[None]*(cu*np.sin(np.pi*(t*1.25-.25).clip(0))*t)[:,None];c=clear(c,.021);
    for _ in range(16):c[1:-1]=.5*c[1:-1]+.25*(c[2:]+c[:-2]);c[-1]=c[-2]+(c[-2]-c[-3])
    c=clear(c,.014);tg=np.gradient(c,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True);A=o-(tg@o)[:,None]*tg;A/=np.linalg.norm(A,axis=1,keepdims=True);B=np.cross(tg,A);r=.0152*np.interp(t,[0,.18,.45,.75,.92,1],[.72,1.,1.02,.72,.36,.03]);P,F,U=tube(c,A*r[:,None]*.66,B*r[:,None]*1.08,10);P,N,F=fix(P,F,c);U=np.c_[.14+.36*(1-np.abs(2*U[:,0]-1)),.10+.50*U[:,1],np.full(len(U),i%2)];tail.append((P,N,F,U))
def pack(L,k):
    o=0;Fo=[]
    for q in L:Fo.append(q[k]+o);o+=len(q[k-1])
    return np.concatenate(Fo)
# held by the arm as the sleeve at the band is, all of it alike: it turns with the upper arm and never folds
j=cKDTree(Tm[arm].mean(1)).query(K-out*.03,k=40)[1];w=Wm[arm][j].mean((0,1));w[w<.03]=0;w/=w.sum();print('held by',{names[i]:round(float(w[i]),2) for i in np.flatnonzero(w)})
def held(P,al):
    # down its length the hair goes with the sleeve it lies on: when her elbow bends, the sleeve's fullness moves, and the hair with it
    d_,j=st.query(P,k=60);g=np.exp(-(d_/(d_[:,:1]+.012))**2);v=(Wm[arm][j].mean(2)*g[...,None]).sum(1)/g.sum(1)[:,None];k=(ss(.10,.75,al)*.92)[:,None];v=w*(1-k)+v*k;j=np.argsort(-v,1)[:,:4];o=np.zeros_like(v);np.put_along_axis(o,j,np.take_along_axis(v,j,1),1);return o/o.sum(1,keepdims=True)
B=dict(P=np.concatenate([q[1] for q in bow]),N=np.concatenate([q[2] for q in bow]),F=pack(bow,3),along=np.concatenate([q[4] for q in bow]),part=np.concatenate([np.full(len(q[1]),q[0],object) for q in bow]),w=w,W=held(np.concatenate([q[1] for q in bow]),np.where(np.concatenate([np.full(len(q[1]),q[0],object) for q in bow])=='end',np.concatenate([q[4] for q in bow])*.75,0.)),K=K,kn=kn,down=down,out=out,side=side);H=dict(P=np.concatenate([q[0] for q in tail]),N=np.concatenate([q[1] for q in tail]),F=pack(tail,2),U=np.concatenate([q[3] for q in tail]),w=w,W=np.concatenate([(lambda C:np.repeat(held(C,np.linspace(0,1,len(C))),len(q[0])//13,0))(q[0].reshape(13,-1,3).mean(1)) for q in tail]))
for k,q in(('bow',B),('tail',H)):
    dd,jj=st.query(q['P'],k=12);h=((q['P'][:,None]-Tm[arm][jj].mean(2))*Tn[arm][jj]).sum(-1).min(1);print(k,'triangles',len(q['F']),'nearest to the sleeve mm %.1f'%(h.min()*1000),'in it',int((h<0).sum()))
pickle.dump(dict(bow=B,tail=H),open('w/herbalist-rb.pkl','wb'))
if '--look' in sys.argv:
    G=lambda P,N,F,c:(lambda x:(x.__dict__.update(P=P,N=N,F=F,U=np.zeros((len(P),2)),tex=np.full((8,8,3),c,'u1')),x)[1])(M_());S=G(Tm.reshape(-1,3),np.repeat(Tn,3,0),np.arange(len(Tm)*3).reshape(-1,3),(150,120,145));pl=pickle.load(open('w/herbalist-plait.pkl','rb'));o=[S,G(B['P'],B['N'],B['F'],(120,85,110)),G(H['P'],H['N'],H['F'],(130,175,215)),G(pl['P'],pl['N'],pl['F'],(130,175,215))]
    a=(.28,1.30,0);cv2.imwrite('/home/claude/agents/jenabody/ribbon.jpg',np.concatenate([view(o,v,p,.42,a,620,light=.55,back=.6) for v,p in((0,0),(40,0),(80,0),(130,0))],1))
