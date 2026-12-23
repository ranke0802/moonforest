# cut.py who : the head alone: collar, hood and cloak off along a plane just over the body's own collar, the neck led on down inside it. Skin and hair told apart. -> reg/<who>-cut.npz
import sys,os,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import scipy.sparse as sp;from scipy.sparse.csgraph import connected_components as cc
H=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));who=sys.argv[1];D=np.load(f'{H}/reg/{who}-parts.npz');Q,I,sk,cl,lab,hsv=[D[k] for k in('Q','I','skin','cloth','lab','hsv')]
# plane: y0+slope*z ; axis of the neck; how wide the collar is; what stays below: the plait / the tail
SP={'e':dict(y0=1.3965,slope=-.24,ax=(.0,-.012),r=.072,low=1.362,keep=lambda c:(c[:,0]<-.040)&(c[:,2]>-.02)&(c[:,1]>1.340)),
    'j':dict(y0=1.462,slope=-.42,ax=(-.004,-.02),r=.2,low=1.40,keep=lambda c:(c[:,2]<-.085)&(c[:,1]>1.40))}[who]
def near(nq,I):
    e=np.sort(np.r_[I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]],1);t=np.tile(np.arange(len(I)),3);k=e[:,0]*nq+e[:,1];o=np.argsort(k,kind='stable');k,t=k[o],t[o];s=k[1:]==k[:-1];return t[:-1][s],t[1:][s]
a,b=near(len(Q),I);n=len(I);A=sp.coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),(n,n)).tocsr();dg=np.maximum(np.asarray(A.sum(1)).ravel(),1);ar=np.linalg.norm(np.cross(Q[I[:,1]]-Q[I[:,0]],Q[I[:,2]]-Q[I[:,0]]),axis=1)
c=Q[I].mean(1)
# skin by majority of the neighbours, then only its large pieces; holes in it (lash, iris, brow, mouth) are skin too
x=sk*2-1.
for _ in range(6):x=.5*x+.5*(A@x)/dg
S=x>0
def pieces(m):
    ix=np.flatnonzero(m);k,l=cc(A[ix][:,ix],False);w=np.bincount(l,ar[ix]);return ix,l,w
ix,l,w=pieces(S);S[:]=False;S[ix[w[l]>.03*w.max()]]=True
ix,l,w=pieces(~S);S[ix[w[l]<.004*w.max()]]=True
front={'e':(c[:,2]>.035)&(np.abs(c[:,0])<.058)&(c[:,1]>1.40)&(c[:,1]<1.50),'j':(c[:,2]>.03)&(np.abs(c[:,0])<.06)&(c[:,1]>1.46)&(c[:,1]<1.60)}[who]
# crown and back of the head are never skin
if who=='e':S&=~((c[:,1]>1.55)|((c[:,2]<-.045)&(c[:,1]>1.42))|((np.hypot(c[:,0],c[:,2]+.012)>.095)&(c[:,2]<.04)))
else:S&=~((c[:,1]>1.65)|((c[:,2]<-.075)&(c[:,1]>1.50))|((c[:,2]<-.040)&(np.hypot(c[:,0]+.004,c[:,2]+.02)>.052)&(c[:,1]<1.50)))
r=np.hypot(c[:,0]-SP['ax'][0],c[:,2]-SP['ax'][1]);under=c[:,1]<SP['y0']+SP['slope']*c[:,2]
if who=='e':
    ear=(np.abs(c[:,0])>.045)&(np.abs(c[:,0])<.088)&(c[:,1]>1.425)&(c[:,1]<1.505)&(c[:,2]>-.030)&(c[:,2]<.03);neck=(np.hypot(c[:,0],c[:,2]+.012)<.056)&(c[:,1]<1.47);S&=~((c[:,2]<.012)&~ear&~neck)
    S&=~((np.abs(c[:,0])>.07)&(c[:,1]<1.425))
print('triangles',n,'skin',S.sum())
# clip the neck cleanly at the plane
f=lambda q:q[:,1]-(SP['y0']+SP['slope']*q[:,2]);h=f(Q);drop=np.zeros(n,bool)
if who=='e':
    drop|=under&(r<SP['r'])&~SP['keep'](c);drop|=(c[:,1]<SP['low'])&~SP['keep'](c)
else:drop|=under&~SP['keep'](c);drop=(under&~((c[:,2]<-.066)&(c[:,1]>1.395)))|((cl>0)&(c[:,1]<1.50)&(c[:,2]>-.066))

near_=S&(np.abs(f(c))<.02)&(r<.085);th=np.arctan2(c[:,0]-SP['ax'][0],c[:,2]-SP['ax'][1]);bn=((th+np.pi)/(2*np.pi)*36).astype(int)%36;rmin=np.array([np.percentile(r[near_&(bn==k)],12) if (near_&(bn==k)).sum()>3 else np.nan for k in range(36)]);ok_=np.isfinite(rmin);rmin=np.interp(np.arange(36),np.flatnonzero(ok_),rmin[ok_],period=36);rmin=np.array([np.median(np.take(rmin,range(k-2,k+3),mode='wrap')) for k in range(36)]);print('neck radius by direction (mm)',(rmin[::3]*1e3).round().astype(int).tolist())
neckish=S&(r<rmin[bn]+.0045)
if who=='e':drop|=S&~neckish&(r<.075)&(c[:,1]<SP['y0']+SP['slope']*c[:,2]+.012)&(np.abs(c[:,0])<.07)
Q=list(map(tuple,Q));T=[];L=[];new={};rim={}
def cutp(i,j):
    k=(min(i,j),max(i,j))
    if k not in new:t=h[i]/(h[i]-h[j]);new[k]=len(Q);Q.append(tuple(np.array(Q[i])+(np.array(Q[j])-np.array(Q[i]))*t))
    return new[k]
for t in range(n):
    v=I[t]
    if neckish[t] and (h[v]<0).any():
        if (h[v]<0).all():continue
        p=[]
        for q in range(3):
            i,j=int(v[q]),int(v[(q+1)%3])
            if h[i]>=0:p.append(i)
            if (h[i]>=0)!=(h[j]>=0):p.append(cutp(i,j))
        for q in range(1,len(p)-1):T.append((p[0],p[q],p[q+1]));L.append(0)
    elif not drop[t]:T.append(tuple(int(q) for q in v));L.append(0 if S[t] else 1)
Q=np.array(Q);T=np.array(T);L=np.array(L)
# the neck led on: its rim drawn down and a little in
cutv=set(new.values());e={}
for t,la in zip(T,L):
    if la:continue
    for i,j in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):
        if i in cutv and j in cutv:e[(i,j)]=1
add=[(j,i) for (i,j) in e if (j,i) not in e];vs=sorted({q for k in add for q in k});print('neck rim',len(vs))
if vs:
    m=Q[vs].mean(0);rows=[dict(zip(vs,vs))]
    for d,s in((.012,.97),(.030,.90)):
        o={}
        for q in vs:o[q]=len(Q)+len(o)
        Q=np.vstack([Q,[m*[1,0,1]+(Q[q]-m*[1,0,1])*[s,1,s]-[0,d,0] for q in vs]]);rows.append(o)
    X=[]
    for a_,b_ in zip(rows,rows[1:]):
        for i,j in add:X+=[(a_[i],b_[j],a_[j]),(a_[i],b_[i],b_[j])]
    X=np.array(X);xn=np.cross(Q[X[:,1]]-Q[X[:,0]],Q[X[:,2]]-Q[X[:,0]]);out=((Q[X].mean(1)-m)*[1,0,1]*xn).sum(1)<0;X[out]=X[out][:,::-1];T=np.vstack([T,X]);L=np.r_[L,np.zeros(len(X),int)]
# crumbs
nq=len(Q);G=sp.coo_matrix((np.ones(2*len(T)),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),(nq,nq));k,l=cc(G,False);w=np.bincount(l[T[:,0]],minlength=k);ok=w[l[T[:,0]]]>150;T,L=T[ok],L[ok];u,inv=np.unique(T,return_inverse=True);Q=Q[u];T=inv.reshape(-1,3);print('left',len(T),'triangles, pieces',(w>60).sum(),'skin',(L==0).sum(),Q.min(0).round(3),Q.max(0).round(3))
np.savez(f'{H}/reg/{who}-cut.npz',Q=Q,I=T,L=L)
import cv2;sys.argv=['x'];from flows import see
fn=np.cross(Q[T[:,1]]-Q[T[:,0]],Q[T[:,2]]-Q[T[:,0]]);nn=fn/np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-12);col=np.where(L[:,None]==0,[150,180,250],[200,190,180]);o=[]
for y,p in((0,0),(-45,0),(-90,0),(45,0),(90,0),(180,0),(0,35),(0,-30)):
    t,p=np.radians(y),np.radians(p);k=1024/.36;cy={'e':1.485,'j':1.555}[who];R=np.array([[1,0,0],[0,np.cos(p),-np.sin(p)],[0,np.sin(p),np.cos(p)]])@np.array([[np.cos(t),0,np.sin(t)],[0,1,0],[-np.sin(t),0,np.cos(t)]]);A=np.array([[*R[0]*k,512],[*-R[1]*k,512]]);A[:,3]+=[-A[0,1]*cy,-A[1,1]*cy];Z,ID,B,d=see(Q,T,A);m=ID>=0;im=np.full((1024,1024,3),255.);im[m]=col[ID[m]]*(.55+.45*np.clip(nn[ID[m]]@d,-.4,1))[:,None];o.append(im.clip(0,255).astype('u1'))
cv2.imwrite(f'/tmp/heads/cut-{who}.jpg',cv2.resize(np.vstack([np.hstack(o[:4]),np.hstack(o[4:])]),None,fx=.47,fy=.47,interpolation=cv2.INTER_AREA),[1,88])
