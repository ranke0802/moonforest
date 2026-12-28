# lashes.py : the lashes of a generated head came as combs of spikes with torn edges. flat(): what stands out round the eyes is laid onto the face; draw(): one smooth band along the lid, painted by place, so that no edge of the net shows in it.
#  even(): cheeks and jaw without the pale and dark lines that the generated picture has along its islands: each place the mean of the skin round it, in space, not in the picture.
from base import *
from texmap import texmap
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator as Pc
def _field(raw,F,keep,ey,N=900,span=.62,cy=None):
    k=N/span;a=np.stack([raw[:,0]*k+N/2,N/2-(raw[:,1]-cy)*k,raw[:,2]],1);Z,Q,_=ras(a,F[keep],N,N);ok=Q>=0;return Z,ok,k
def near(C,x,y,g=(1.35,1.75)):
    d=np.full(np.shape(x),9.)
    for a,b,rx,ry in C['eyes']:d=np.minimum(d,np.hypot((x-a)/(rx*g[0]),(y-b-.006)/(ry*g[1])))
    return d
def surface(raw,U,F,H,O,C):
    # depth of the face round the eyes without what stands out of it: skin and eyeball, bridged where only lash was
    nw=C['new'];u=nw['eye']-nw['chin'];hm=np.load(O+'-hairmask.npy').astype('f4')[...,None];m=raw[F].mean(1);c=np.stack([samp(H.tex,(U[F]*np.array(b)[None,:,None]).sum(1)) for b in((1/3,)*3,(.7,.15,.15),(.15,.7,.15),(.15,.15,.7))],1)@LUM;hair=samp(hm,U[F].mean(1))[:,0]>.4;light=c.min(1)>118;front=m[:,2]>nw['front']-.75*u;Z,ok,k=_field(raw,F,front&light&~hair,None,cy=nw['eye']);Z=np.where(ok,Z,0).astype('f4')
    v=np.zeros(Z.shape,'f4');z=np.zeros(Z.shape,'f4');w=ok.astype('f4')
    for s in(2,4,8,16,40):g=cv2.GaussianBlur(w,(0,0),s);a=np.clip(g*5,0,1)*(1-v);z+=cv2.GaussianBlur(Z*w,(0,0),s)/np.maximum(g,1e-4)*a;v+=a
    z/=np.maximum(v,1e-4)
    at=lambda x,y:cv2.remap(z,(np.atleast_1d(x)*k+Z.shape[1]/2-.5).astype('f4').reshape(1,-1),(Z.shape[0]/2-(np.atleast_1d(y)-nw['eye'])*k-.5).astype('f4').reshape(1,-1),cv2.INTER_LINEAR)[0]
    return at,hm
def many(f,x,y,n=30000):return np.concatenate([f(x[i:i+n],y[i:i+n]) for i in range(0,len(x),n)])
def flat(raw,U,F,H,O,C,S,at,eyes,L):
    f,hm=surface(raw,U,F,H,O,C);nw=C['new'];d=near(C,raw[:,0],raw[:,1]);z=many(f,raw[:,0],raw[:,1]);hv=samp(hm,U)[:,0];up=raw[:,2]-z;_,iv=weld(raw,2e-6);hl=np.zeros(iv.max()+1);np.maximum.at(hl,iv,hv)
    out=(d<1)&(up>.0008/S)&(up<np.where(hl[iv]<.4,.07,.022))&((hl[iv]<.4)|(up<L.get('gap',0)/S))&(raw[:,1]>nw['eye']-.08);k=ss(1.,.85,d)*out;r=raw.copy();r[:,2]=raw[:,2]*(1-k)+(z+.0003/S)*k;print('lashes laid onto the face: corners',int(out.sum()),'most mm %.1f'%((up*k).max()*S*1000));return r
def draw(pic,H,O,C,S,at,eyes,L):
    T=pic.shape[0];h,Q,p,n=texmap(H,T);f,_=surface(H.P,H.U,H.F,H,O,C);hm=np.load(O+'-hairmask.npy');nw=C['new'];d=near(C,p[...,0],p[...,1]);sel=h&(d<1.1)&(p[...,2]>nw['front']-.75*(nw['eye']-nw['chin']));q=p[sel].astype(float);dz=q[:,2]-many(f,q[:,0],q[:,1]);X=q[:,0]*S*1000+at[0]*1000;Y=q[:,1]*S*1000+at[1]*1000;c=pic[sel].astype(float);lk=hm[sel];free=~(lk&(dz>L.get('gap',.0035)/S))
    # plain skin round the eyes, for what the old lashes leave
    l=c@LUM;q_=(c[:,2]-c[:,0]>58)&(l>165)&~lk&(np.abs(dz)<.002/S);med=np.median(c[q_],0);dist=np.abs(c-med).max(1);sk=(np.abs(c-med).max(1)<24)&(c[:,2]-c[:,0]>50)&~lk;tr=cKDTree(np.c_[X,Y][sk]);need=np.zeros(len(X),bool);paint=c.copy();ink=np.array(L['ink'],float)[::-1]
    for up,low in eyes:
        up,low=np.array(up),np.array(low);lo,hi=up[0,0],up[-1,0];out=lo if abs(lo)>abs(hi) else hi;cx=np.clip(X,lo,hi);t=(cx-lo)/(hi-lo);to=1-t if out==lo else t   # to: 1 at the outer corner
        bow=np.minimum(1,4*t*(1-t));Tu=Pc(*up.T)(cx)-L['thin']*bow;B=Pc(*low.T)(cx);W=L['w']*(np.clip(np.sin(np.pi*np.clip(t,.015,.985)),0,1)**.30)*(.50+.50*ss(.05,.55,to));me=(X>lo-11)&(X<hi+11)&(Y<Tu+9)&(Y>B-5)&free
        edge=np.maximum(np.maximum(lo-X,X-hi),0);above=me&((Y>Tu-.1)|(edge>0));below=me&(Y<B+.2)&(edge<=0);old=(dist>26)&((l<150)|(c[:,2]-c[:,0]<44)&(l<205))
        ir=np.zeros(len(X),bool)
        w=me&((above|below)&old|above&((c[:,2]-c[:,0]<med[2]-med[0]-9)|(l>med@LUM+4))&(Y<Tu+7)&(edge<4)&(dist>10));need|=w
        # skin first
        if w.any():dd,i=tr.query(np.c_[X,Y][w],k=24);g=np.exp(-((dd-dd[:,:1])/1.2)**2);paint[w]=(c[sk][i]*(g/g.sum(1,keepdims=True))[...,None]).sum(1)
        # under the band the white of the eye goes on where a tooth of the old lash hung into it
        inside=me&(Y<=Tu-W)&(Y>B)&(edge<=0)
        # the band: soft edges of a sixth of a millimetre; a short stroke past the outer corner
        yc=Tu-W/2;a=ss(-.22,.22,W/2-np.abs(Y-yc))*(edge<=0);s=1 if out==hi else -1;ex=(X-out)*s;y0=(up[-1,1] if out==hi else up[0,1]);fl=np.clip(ex/4.2,0,1);yy=y0+.9*ex*.35+.5;ww=1.15*(1-fl);a=np.maximum(a,ss(-.2,.2,ww-np.abs(Y-yy))*(ex>-1.2)*(ex<4.2)*(ss(-1.2,0,ex)));a*=me
        # the lower lid: a hair line in its outer half
        lw=L['under']*(ss(.35,.95,to));a2=ss(-.18,.18,lw/2-np.abs(Y-B+.1))*(edge<=0)*me*.55;tone=ink*(1+.16*(1-ss(0,W+.01,Tu-Y)))[:,None];paint=paint*(1-a2[:,None])+ink*1.35*a2[:,None];paint=paint*(1-a[:,None])+tone*a[:,None]
    r=pic.astype(float);k=ss(1.1,.95,d[sel])[:,None]*free[:,None];r[sel]=c*(1-k)+paint*k;print('lash band drawn: texels',int((np.abs(paint-c).max(1)>8).sum()));return r.clip(0,255).round().astype('u1')
def even(pic,H,O,C,S):
    T=pic.shape[0];h,Q,p,n=texmap(H,T);hm=cv2.dilate(np.load(O+'-hairmask.npy').astype('u1'),np.ones((3,3)))>0;nw=C['new'];u=nw['eye']-nw['chin'];c=pic.astype(float);l=c@LUM;x,y,z=p[...,0]-nw['mid'],p[...,1],p[...,2];reg=h&(y<nw['eye']-.22*u)&(y>nw['chin']-.25*u)&(z>-.03)
    if 'nothair' in C:hm&=~C['nothair'](p)
    reg&=~hm&(c[...,2]>90)
    stay=np.minimum(np.hypot(x/(.40*u),(y-C['mouth'][0])/(.17*u)),np.hypot(x/(.24*u),(y-C['mouth'][1])/(.16*u)));k=ss(.95,1.2,stay)*reg;ref=np.median(l[reg]);ok=reg&(np.abs(l-ref)<C.get('evenband',20));i=np.flatnonzero(ok)[::7];P=p.reshape(-1,3)[i]*S*1000;V=c.reshape(-1,3)[i]
    # places 1.5 mm apart carry the mean; every texel reads the nearest of them
    g=np.unique(np.round(P/1.5).astype(int),axis=0)*1.5;t=cKDTree(P);d,j=t.query(g,k=160);w=np.exp(-(d/4.)**2)+1e-9;v=V[j];md=np.median(v,1,keepdims=True);w*=np.abs(v-md).max(-1)<12;G=(v*w[...,None]).sum(1)/w.sum(1)[:,None];s=np.flatnonzero(k.ravel()>0);d,j=cKDTree(g).query(p.reshape(-1,3)[s]*S*1000,k=8);w=np.exp(-(d/2.)**2)+1e-9;m=(G[j]*w[...,None]).sum(1)/w.sum(1)[:,None];r=c.reshape(-1,3).copy();kk=k.ravel()[s][:,None];r[s]=r[s]*(1-kk)+m*kk;print('even skin: texels',len(s));return r.reshape(T,T,3).clip(0,255).round().astype('u1')

def blush(pic,H,O,C):
    # the red of the cheeks, as the drawing has it: a soft oval under each eye
    h,Q,p,n=texmap(H,pic.shape[0]);hm=np.load(O+'-hairmask.npy');c=pic.astype(float);on=h&~hm&(c[...,2]>215)&(p[...,2]>C['new']['front']-.85*(C['new']['eye']-C['new']['chin']));k=np.zeros(h.shape)
    for x,y,rx,ry in C['blush']:k=np.maximum(k,np.exp(-(((p[...,0]-x)/rx)**2+((p[...,1]-y)/ry)**2)*1.1))
    k=(k*on)[...,None];return (c*(1+(np.array([.955,.961,1.0])-1)*k)).clip(0,255).round().astype('u1')
