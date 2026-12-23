# hand.py : her hands, modelled: wrist, palm, four fingers and a thumb as rounded bones run together; the painter knows the creases and the nails.
import numpy as np
W=np.array([.2145,.874,.001]);DOWN=np.array([-.035,-1.,.05]);DOWN/=np.linalg.norm(DOWN)
AC=np.array([.10,0,1.]);AC-=AC@DOWN*DOWN;AC/=np.linalg.norm(AC);OUTW=np.cross(DOWN,AC);OUTW/=np.linalg.norm(OUTW);OUTW*=np.sign(OUTW[0])   # along the fingers, toward the thumb, the back of the hand
B=np.stack([OUTW,DOWN,AC])                                            # local rows: x back of the hand, y down the fingers, z thumb side; millimetres
S=1.0
def rot(a):c,s=np.cos(a),np.sin(a);return np.array([[c,-s],[s,c]])
def finger(base,lens,rad,curl,fan):
    # curl bends toward the palm (-x) as it goes down (+y); fan leans it along z
    p=[np.array(base,float)];a=0.
    for l,c in zip(lens,curl):
        a+=np.radians(c);p.append(p[-1]+l*np.array([-np.sin(a),np.cos(a)*np.cos(np.radians(fan)),np.sin(np.radians(fan))]))
    return np.array(p),np.array(rad,float)
FINGERS=[finger((1.4,66,17.6),(33,22,17),(7.0,6.2,5.5,4.4),(7,17,11),2.2),
         finger((2.4,69,5.8),(37,25,18),(7.2,6.3,5.6,4.5),(9,18,12),.4),
         finger((1.7,67.5,-6.0),(34,23.5,17),(6.8,6.0,5.3,4.3),(11,20,12),-1.4),
         finger((.2,61.5,-17.0),(27,18,14.5),(6.1,5.3,4.7,3.8),(13,22,13),-3.6)]
THUMB=(np.array([[-3.,12,11.5],[-8.,37,24.5],[-11.,62,31.],[-11.5,84,30.]]),np.array([9.6,8.2,6.8,4.9]))
def cone(p,a,b,ra,rb,flat=None):
    e=b-a;L=np.linalg.norm(e);e=e/L;q=p-a;t=np.clip(q@e/L,0,1);return np.linalg.norm(q-t[:,None]*L*e,axis=1)-(ra+(rb-ra)*t),t
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def chain(p,F):
    P,R=F;d=np.full(len(p),1e9);s=np.zeros(len(p));L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    for i in range(len(P)-1):
        di,t=cone(p,P[i],P[i+1],R[i],R[i+1]);k=di<d;s=np.where(k,(L[i]+t*(L[i+1]-L[i]))/L[-1],s);d=np.where(d>1e8,di,smin(d,di,1.6))
    return d,s
def palm(p):
    # a rounded slab, broader at the knuckles, hollow in the palm
    y=p[:,1];w=np.interp(y,[-34,-14,0,14,34,58,76],[15.5,15.5,17.0,20.0,23.4,25.0,24.4]);h=np.interp(y,[-34,-14,0,14,34,58,76],[13.5,12.4,11.6,11.4,11.2,10.0,8.2]);x0=np.interp(y,[-34,0,40,76],[0,0,-.6,.6]);z0=np.interp(y,[-34,0,30,76],[0,.0,1.5,.3])
    q=np.sqrt(((p[:,0]-x0)/h)**2+((p[:,2]-z0)/w)**2.);d=(q-1)*np.minimum(h,w)*np.interp(q,[.6,1.,1.6],[1.,1.0,1.25]);e=np.maximum((y-75)*.75,-34-y);h_=np.clip(.5+.5*(d-e)/9.,0,1);return e+(d-e)*h_+9.*h_*(1-h_)
def parts(p):return palm(p),[chain(p,F) for F in FINGERS],chain(p,THUMB)
def sdf(p):
    a,f,t=parts(p);d=a;
    for i,(q,s) in enumerate(f):d=smin(d,q,5.5) if i==0 else np.where(True,smin(d,q,np.interp(p[:,1],[64,84],[7.5,.8])),d)
    return smin(d,t[0],np.interp(p[:,1],[30,62],[9.,1.5]))
local=lambda P:(P-W)@B.T*1000/S
world=lambda q:q*S/1000@B+W
def mesh(n=1150):
    from skimage.measure import marching_cubes
    import fast_simplification as fs
    v=.85;lo,hi=np.array([-52,-30,-42.]),np.array([24,162,52.]);d=((hi-lo)/v).astype(int);g=np.stack(np.meshgrid(*[lo[k]+v*np.arange(d[k]) for k in range(3)],indexing='ij'),-1).reshape(-1,3);D=np.concatenate([sdf(q) for q in np.array_split(g,24)]).reshape(d)
    q,f,_,_=marching_cubes(D.astype('f4'),0.);q=q*v+lo;f=f[(q[f][:,:,1]>-27).all(1)]
    nn=np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]);c=q[f].mean(1);e=1e-2;gr=np.stack([sdf(c+np.eye(3)[k]*.5)-sdf(c-np.eye(3)[k]*.5) for k in range(3)],1);f=f if (nn*gr).sum()>0 else f[:,::-1]
    u,i=np.unique(f,return_inverse=True);q=q[u];f=i.reshape(-1,3);q2,f2=fs.simplify(q.astype('f4'),f.astype('i4'),target_reduction=1-n/len(f),agg=6);print('hand faces',len(f),len(f2))
    # back onto the form
    for _ in range(3):
        dd=sdf(q2);gr=np.stack([sdf(q2+np.eye(3)[k]*.4)-sdf(q2-np.eye(3)[k]*.4) for k in range(3)],1);gr/=np.maximum(np.linalg.norm(gr,axis=1,keepdims=True),1e-6);q2=q2-gr*dd[:,None]*.8
    return world(q2),f2
def both(n=1150):
    V,F=mesh(n);det=np.linalg.det(B)
    if det<0:pass
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);vol=(V[F[:,0]]*fn).sum()
    c=V.mean(0);
    if ((V[F].mean(1)-c)*fn).sum()<0:F=F[:,::-1]
    return np.vstack([V,V*[-1,1,1]]),np.vstack([F,F[:,::-1]+len(V)])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
LINE=np.array([92,86,142.]);PINK=np.array([170,176,238.]);NAIL=np.array([205,208,246.])
def paint(p,n,tone):
    q=local(p*np.where(p[:,:1]<0,[-1,1,1],[1,1,1]));nl=(n*np.where(p[:,:1]<0,[-1,1,1],[1,1,1]))@B.T;tone=np.asarray(tone,float);a,f,t=parts(q);col=np.tile(tone,(len(p),1));mix=lambda w,c:col*(1-w[:,None])+np.asarray(c)*w[:,None]
    D=np.stack([d for d,_ in f],1);o=np.sort(D,1);gap=o[:,1]-o[:,0];y=q[:,1]
    # soft shade: the palm side and under the fingers
    col=mix(.34*ss(.15,-.75,nl[:,0]),tone*np.array([.80,.83,.90]))
    # creases between neighbouring fingers, from the knuckles down
    col=mix(.80*np.exp(-(gap/1.05)**2)*ss(66,78,y)*(o[:,0]<2.),LINE)
    # the thumb against the palm
    e=np.abs(t[0]-np.minimum(a,o[:,0]));col=mix(.60*np.exp(-(e/1.0)**2)*ss(46,60,y)*(t[0]<2.5),LINE)
    # a little colour at knuckles and tips
    for (d,s),F in zip(f,FINGERS):
        near=d<np.minimum(o[:,0]+.01,2.);col=mix(.26*near*ss(.80,1.,s),PINK)
        # the nail: on the back of the last bone
        P,R=F;ax=P[3]-P[2];L=np.linalg.norm(ax);ax/=L;bk=np.array([1.,0,0]);bk-=bk@ax*ax;bk/=np.linalg.norm(bk);sd=np.cross(ax,bk);r=q-P[2];u,w=(r@ax-L*.72)/5.4,(r@sd)/3.5;rr=np.hypot(u,w);on=near*(r@bk>1.5);col=mix(.85*on*ss(1.05,.9,rr),NAIL);col=mix(.34*on*np.exp(-((rr-1.02)/.10)**2),LINE)
        for j in(1,2):col=mix(.20*near*np.exp(-((r@ax+ (0 if j==2 else 1e3))/1.0)**2)*(nl[:,0]>.2),LINE)
    P,R=THUMB;ax=P[3]-P[2];L=np.linalg.norm(ax);ax/=L;bk=np.array([.55,0,.83]);bk-=bk@ax*ax;bk/=np.linalg.norm(bk);sd=np.cross(ax,bk);r=q-P[2];u,w=(r@ax-L*.72)/6.6,(r@sd)/4.8;rr=np.hypot(u,w);on=(t[0]<1.)*(r@bk>2.);col=mix(.26*(t[0]<1.)*ss(.82,1.,t[1]),PINK);col=mix(.85*on*ss(1.05,.9,rr),NAIL);col=mix(.34*on*np.exp(-((rr-1.02)/.10)**2),LINE)
    return col
if __name__=='__main__':
    import cv2,time
    t0=time.time();V,F=both();print(len(V),len(F),V.min(0).round(4),V.max(0).round(4),round(time.time()-t0,1));np.savez('hand-mesh.npz',V=V,F=F);k=3600
    vn=np.zeros_like(V);tr=V[F];nn=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]);[np.add.at(vn,F[:,q],nn) for q in range(3)];vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-12)
    rng=np.random.RandomState(0);i=rng.randint(len(F)//2,size=1500000);r=rng.rand(len(i),2);f=r.sum(1)>1;r[f]=1-r[f];w=np.c_[1-r.sum(1),r][...,None];p=(tr[i]*w).sum(1);n=(vn[F[i]]*w).sum(1);c=paint(p,n,[200,212,247]);o=[]
    for dg in(90,45,0,-45,-90):
        a=np.radians(dg);C=V[:len(V)//2].mean(0);q=p-C;x=((q[:,0]*np.cos(a)-q[:,2]*np.sin(a))*k+190).astype(int);y=(330-q[:,1]*k).astype(int);d=q[:,0]*np.sin(a)+q[:,2]*np.cos(a);ok=(x>=0)&(x<380)&(y>=0)&(y<680);s=np.argsort(d[ok]);im=np.full((680,380,3),235,'u1');lt=.86+.14*np.clip((n@np.array([np.sin(a)+.3,.5,np.cos(a)]))/1.2,-1,1);im[y[ok][s],x[ok][s]]=(c*lt[:,None]).clip(0,255)[ok][s];o.append(im)
    cv2.imwrite('/tmp/hand.png',np.hstack(o))
