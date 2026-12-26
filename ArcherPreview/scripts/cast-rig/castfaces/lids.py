# lids.py NAME… : a blink out of each face's own picture (user 2026-12-25: "클로즈업 하는 캐릭터는 생활반응 필요할 듯"). The eyes of the cast are painted on the face, so a lid
# is a thin sheet on it: the skin round the eye drawn over it, its lash line brought down. For faces that faces/people.py drew also a mouth that speaks.
#   dump.mjs MODEL DUMP/NAME first. Writes OUT/NAME.png (the atlas) and OUT/NAME.json (cells and nets as src/v03/face-sheet.js reads them); /tmp/lids-NAME.png to look at.
import sys,os,json
from flib import *
from people import PEOPLE
from scipy.interpolate import PchipInterpolator as Pc
OUT=os.environ.get('CAST_OUT','/home/claude/work/faces2/out')+'/';K=10
FRAMES=dict(low=.34,half=.68,closed=1.)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
G=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s) if s>0 else a.astype('f4')
def fill(im,good,reach=(1.2,3,8,20,45)):
    # what is asked for from what is known, the nearest first
    im=im.astype('f4');g=good.astype('f4');out=np.zeros_like(im);have=np.zeros(g.shape,'f4')
    for s in reach:
        w=G(g,s*K);q=G(im*g[...,None],s*K)/np.maximum(w,1e-6)[...,None];a=np.clip(w*6,0,1)*(1-have);out+=q*a[...,None];have+=a
    return out/np.maximum(have,1e-4)[...,None]
def own_picture(s,box,k,im,z):
    # Vivian: her model in the game has a smaller picture than the one she was made with, and her face is a blur on it. The sheet takes the first one's (picture: the dump of
    # Sources/actors/vivian/2026-12-01/vivian-original.glb), the same face in the same place.
    if 'picture' not in s:return im
    q,y=front(load(s['picture']),*box,k,zmin=s.get('zmin'),loose=True)[:2];both=np.isfinite(y)&np.isfinite(z);return np.where((both&(np.abs(np.where(both,y,0)-np.where(both,z,0))<5))[...,None],q,im)
def region(parts,s,x0,x1,y0,y1):
    im,*o=region_(parts,s,x0,x1,y0,y1);return (own_picture(s,(x0,x1,y0,y1),K,im,o[0]),*o)
def region_(parts,s,x0,x1,y0,y1):
    if 'near' in s:
        # a face in relief (lashes and lights stand out of it): the foremost surface no further than so many mm before the skin
        z=front(parts,x0,x1,y0,y1,K,zmin=s.get('zmin'),mats=s.get('mats'))[1];return front(parts,x0,x1,y0,y1,K,mats=s.get('mats'),back=False,under=G(np.where(np.isfinite(z),z,0),3)+s['near'])
    return front(parts,x0,x1,y0,y1,K,zmin=s.get('zmin'),mats=s.get('mats'),turned=s.get('turned',False),loose=s.get('loose',False),back=not s.get('drawn',False))
def boxes(s):
    # one box an eye, both as large: multiples that fit the cell
    r=[]
    for e in s['eyes']:
        a=np.array(e['up']+e['low']);m=0 if not s.get('cloth') else 3;r.append([a[:,0].min()-3.5-m,a[:,0].max()+3.5+m,a[:,1].min()-3.5-m,a[:,1].max()+3+m*1.6])
    w=max(b[1]-b[0] for b in r);h=max(b[3]-b[2] for b in r);h=max(h,w*CELL[1]/CELL[0]);w=max(w,h*CELL[0]/CELL[1])
    return [((b[0]+b[1])/2-w/2,(b[0]+b[1])/2+w/2,(b[2]+b[3])/2-h/2,(b[2]+b[3])/2+h/2) for b in r]
CELL=(200,112)
def skinof(im,box,s):
    # the face's plain skin round this eye
    ok=im.sum(-1)>0;m=np.median(im[ok],0) if ok.any() else np.zeros(3);return m
def lids(im,z,box,e,s):
    x0,x1,y0,y1=box;h,w=im.shape[:2];gx,gy=np.meshgrid(x0+(np.arange(w)+.5)/K,y1-(np.arange(h)+.5)/K)
    T_,B_=(Pc(*np.array(e[q]).T) for q in('up','low'));lo,hi=e['up'][0][0],e['up'][-1][0];cx=np.clip(gx,lo,hi)
    T,B=T_(cx),B_(cx);out=lo if abs(lo)>abs(hi) else hi     # the outer corner
    if 'w' in e:W=Pc(np.array(e['up'])[:,0],e['w'])(cx);T=T+W/2   # drawn: the row is the middle of the stroke
    else:t=(cx-lo)/(hi-lo);t=t if out==hi else 1-t;W=s['lash']*np.clip(np.sin(np.pi*np.clip(t,.02,.98)**.8),0,1)**.6*(.55+.45*ss(0,.45,t));W=np.maximum(W,.4)
    inside=(gx>lo)&(gx<hi);far=cv2.distanceTransform((~((gy<T+.3)&(gy>B-.8)&inside)).astype('u1'),cv2.DIST_L2,5)/K
    known=np.isfinite(z);first=known&(far>1.2);sk=np.median(im[first&(far<6)].astype('f4'),0);d=np.abs(G(im,2)-sk).max(-1)
    good=first&(d<s.get('tol',34));skin=fill(im,good);mid_=known&(np.abs(gy-(T-W/2))<W*.22)&(gx>lo+.25*(hi-lo))&(gx<hi-.2*(hi-lo));ink=np.array(s['ink'],'f4') if 'ink' in s else np.percentile(im[mid_].astype('f4'),s.get('inkat',35 if 'w' in e else 15),axis=0)
    # shut: one bow from corner to corner, hanging down to a little over the lower lid
    mx=(lo+hi)/2;dp=s.get('drop',0);c0,c1=(e['up'][i][1]*(1-dp)+e['low'][i][1]*dp-s.get('sink',0) for i in(0,-1));t=(cx-lo)/(hi-lo);m=lambda f:float(f(mx));C=c0+(c1-c0)*t-4*t*(1-t)*max((c0+c1)/2-(m(B_)+s.get('rest',.20)*(m(T_)-m(B_))),1.2);res={}
    for name,f in FRAMES.items():
        U=T-W/2;Y=U+(C-U)*f;hw=W*(1-.12*f)/2
        # the lid: skin, a little deeper towards the lash
        lid=skin*(1-.075*np.exp(-np.maximum(gy-Y,0)/(1.2+.22*(T-B)))*(.4+.6*f)*(gy>Y))[...,None]
        cover=ss(.0,.35,gy-(Y-hw*.2))
        if f==1:cover=np.ones_like(cover)
        a=cover*ss(-.8,.5,(T+s.get('over',.9)*(ss(0,.12,f)))-gy)*ss(-.9,.2,gy-(np.minimum(B,C-hw)-s.get('below',1.3)));ed=s.get('side',1.2);a*=np.where(inside,1,G((good|~first)&known,.25*K));a*=ss(lo-ed,lo-ed+1.4,gx)*(1-ss(hi+ed-1.4,hi+ed,gx))
        pic=lid.copy();so=s.get('soft',.28);line=ss(so,-so,np.abs(gy-Y)-hw)*ss(lo-.3,lo+.3,gx)*(1-ss(hi-.3,hi+.3,gx));pic=pic*(1-line[...,None])+ink*line[...,None];a=np.maximum(a,line)
        if s.get('cloth'):
            # over all that the painter drew of the open eye and its lashes, tails and all: skin beside it and above the line, soft where it ends
            m=np.array(e['up']+e['low']);d_=np.hypot((gx-(m[:,0].min()+m[:,0].max())/2)/(np.ptp(m[:,0])/2+s['cloth'][0]),(gy-(m[:,1].min()+m[:,1].max())/2-s['cloth'][2])/(np.ptp(m[:,1])/2+s['cloth'][1]));el=ss(1.0,.82,d_)*G(known,.3*K);out_=1-ss(lo+.2,lo+1.8,gx)*(1-ss(hi-1.8,hi-.2,gx));above=ss(-hw.max()*.2,.35,gy-Y) if f<1 else np.ones_like(gy);a=np.maximum(el*np.maximum(above,out_),line)
            far_=cv2.distanceTransform((~cv2.dilate((~good&known&(d_<1.02)).astype('u1'),np.ones((7,7))).astype(bool)).astype('u1'),cv2.DIST_L2,5)/K;keep_=ss(.2,1.2,far_)[...,None]*(1-line[...,None]);pic=pic*(1-keep_)+np.where(gy>Y,1-.05*np.exp(-np.maximum(gy-Y,0)/2.),1.)[...,None]*im*keep_
        res['lid-'+name]=np.dstack([np.clip(pic,0,255),a*255])
    return res,skin
def dense(q):
    # each corner's hold on every joint
    D=np.zeros((len(q.P),len(q.joints)));np.add.at(D,(np.arange(len(q.P))[:,None].repeat(4,1),q.J.astype(int)),q.W);return D/np.maximum(D.sum(1,keepdims=True),1e-6)
def clip(q,F,box,used,lift):
    # the face's own triangles there, cut to the box
    x0,x1,y0,y1=box;P,N,U,I,seen=[],[],[],[],{};D=dense(q);WW=[]
    for t in used:
        poly=[np.r_[q.P[i]*1000,q.N[i],D[i]] for i in F[t]]
        for ax,lim,sg in((0,x0,1),(0,x1,-1),(1,y0,1),(1,y1,-1)):
            o=[]
            for a,b in zip(poly,poly[1:]+poly[:1]):
                da,db=(a[ax]-lim)*sg,(b[ax]-lim)*sg
                if da>=0:o.append(a)
                if da*db<0:o.append(a+(b-a)*(da/(da-db)))
            poly=o
            if len(poly)<3:break
        if len(poly)<3:continue
        ix=[]
        for v in poly:
            key=tuple(np.round(v[:3]*100).astype(int))
            if key not in seen:seen[key]=len(P);n=v[3:6]/(np.linalg.norm(v[3:6])+1e-9);P.append(v[:3]+n*lift);N.append(n);WW.append(v[6:]);U.append([(v[0]-x0)/(x1-x0),(y1-v[1])/(y1-y0)])
            ix.append(seen[key])
        for k in range(1,len(ix)-1):
            if len({ix[0],ix[k],ix[k+1]})==3:I.append([ix[0],ix[k],ix[k+1]])
    return np.array(P),np.array(N),np.array(U),np.array(I),np.array(WW)
def smooth(parts,s,box,e,bulge=1.4,nx=14,ny=8):
    # a sheet of its own over a hollow whose folds run through the iris: from the skin round the eye across, a little full like an eye, never under the skin
    x0,x1,y0,y1=box;im,z,nn,ids=region(parts,s,x0,x1,y0,y1);h,w=z.shape;known=np.isfinite(z);z=np.where(known,z,0);gx,gy=np.meshgrid(x0+(np.arange(w)+.5)/K,y1-(np.arange(h)+.5)/K)
    a=np.array(e['up']+e['low']);cx,cy=(a[:,0].min()+a[:,0].max())/2,(a[:,1].min()+a[:,1].max())/2;rx,ry=(a[:,0].max()-a[:,0].min())/2+1.5,(a[:,1].max()-a[:,1].min())/2+2.2;r=((gx-cx)/rx)**2+((gy-cy)/ry)**2
    if 'near' in s:
        # hair that crosses the picture is not what the sheet lies on
        sk=np.median(im[known&(r>1)&(r<1.8)].astype('f4'),0);known&=(r<1.25)|(np.abs(G(im,2)-sk).max(-1)<40)&(r<2.6)
    rim=known&(r>1);X=lambda x,y:np.stack([np.ones_like(x),x,y,x*x,x*y,y*y],-1);u,v=(gx-cx)/20,(gy-cy)/10;wt=np.sqrt(np.exp(-(r-1)*1.1))[rim]
    co=np.linalg.lstsq(X(u,v)[rim]*wt[:,None],z[rim]*wt,rcond=None)[0];S=(X(u,v)*co).sum(-1)+bulge*np.clip(1-r,0,1);k=ss(1.45,.9,r);S=np.where(known,z,S)*(1-k)+S*k
    for _ in range(12):S=G(S,8);S=np.maximum(S,G(np.where(known,z,S),3)+.15)
    S=G(S,4);ix=np.linspace(0,w-1,nx+1);iy=np.linspace(0,h-1,ny+1);mx,my=np.meshgrid(ix.round().astype(int),iy.round().astype(int));Z=S[my,mx].copy()
    for _ in range(40):
        J=cv2.remap(Z.astype('f4'),(np.arange(w)[None].repeat(h,0)/(w-1)*nx).astype('f4'),(np.arange(h)[:,None].repeat(w,1)/(h-1)*ny).astype('f4'),cv2.INTER_LINEAR);d=cv2.dilate(np.where(known,np.maximum(z+.12-J,0),0).astype('f4'),np.ones((h//ny+1,w//nx+1)))
        if d.max()<.02:break
        Z+=d[my,mx]*.5
    n=nn/(np.linalg.norm(nn,axis=-1,keepdims=True)+1e-9);n=G(n,12)
    P=np.stack([x0+(ix[None].repeat(ny+1,0)+.5)/K,y1-(iy[:,None].repeat(nx+1,1)+.5)/K,Z+.25],-1).reshape(-1,3);N=n[my,mx].reshape(-1,3);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9;U=np.stack([(P[:,0]-x0)/(x1-x0),(y1-P[:,1])/(y1-y0)],1);I=[]
    for j in range(ny):
        for i in range(nx):a_=j*(nx+1)+i;I+=[[a_,a_+nx+1,a_+1],[a_+1,a_+nx+1,a_+nx+2]]
    print('  smooth sheet: off the skin by',(J-z)[known].max().round(2),'mm at most');q=parts[ids[known][0,0]];D=dense(q);at=q.P*1000;W=np.array([D[np.argmin(((at-p)**2).sum(1))] for p in P]);return P,N,U,np.array(I),W
def drape(parts,s,bx,cover,K,near,step=2.0,off=.45,hair=False):
    # a cloth of its own laid over a face in relief (lashes, brows and lips that stand out of it): the foremost surface up to `near` mm before the skin, evened, nowhere under it. cover: where it is wanted.
    kw=dict(mats=s.get('mats'),loose=s.get('loose',False));im,z,nn,ids=front(parts,*bx,K,zmin=s.get('zmin',20),**kw);k=np.isfinite(z).astype('f4');q=G(np.where(k>0,z,0),12)/np.maximum(G(k,12),1e-3);ti,top=front(parts,*bx,K,zmin=s.get('zmin',20),back=False,under=q+near,**kw)[:2]
    if hair:c_=ti.astype('f4');top=np.where((np.abs(top-q)>1.5)&(c_@np.array([.114,.587,.299],'f4')>78)&(c_[...,2]-c_[...,0]<48),np.nan,top)   # a lock that hangs before the face is not what it lies on
    flat=np.broadcast_to(np.asarray(near)==0,q.shape);top=np.where(np.isfinite(top),top,q);top=np.where(flat&np.isfinite(z),z,top);S=top.copy()   # near 0: the surface behind (an eye under its lashes)
    for _ in range(10):S=G(S,1.0*K);S=np.maximum(S,G(top,.35*K))
    S=G(S,.6*K);S=np.where(G(flat,1.*K)>.5,G(top,.7*K)-.25,S);h,w=S.shape;nx,ny=int(round((bx[1]-bx[0])/step)),int(round((bx[3]-bx[2])/step));ix,iy=np.linspace(0,w-1,nx+1),np.linspace(0,h-1,ny+1);mx,my=np.meshgrid(ix.round().astype(int),iy.round().astype(int));Z=S[my,mx].astype(float);xx,yy=np.meshgrid(np.arange(w)/(w-1)*nx,np.arange(h)/(h-1)*ny)
    for _ in range(60):
        d=np.maximum(top+.05-cv2.remap(Z.astype('f4'),xx.astype('f4'),yy.astype('f4'),cv2.INTER_LINEAR),0);d=cv2.dilate(d.astype('f4'),np.ones((h//ny+1,w//nx+1)))
        if d.max()<.03:break
        Z+=d[my,mx]*.5
    n=G(nn,3.5*K);n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9;P=np.stack([bx[0]+(mx+.5)/K,bx[3]-(my+.5)/K,Z+off],-1).reshape(-1,3);N=n[my,mx].reshape(-1,3);U=np.stack([(P[:,0]-bx[0])/(bx[1]-bx[0]),(bx[3]-P[:,1])/(bx[3]-bx[2])],1);I=[];want=cv2.dilate(cover.astype('u1'),np.ones((3,3)))
    for j in range(ny):
        for i in range(nx):
            if want[my[j,i]:my[j+1,i]+1,mx[j,i]:mx[j,i+1]+1].any():a_=j*(nx+1)+i;I+=[[a_,a_+nx+1,a_+1],[a_+1,a_+nx+1,a_+nx+2]]
    I=np.array(I);use=np.unique(I);to=np.full(len(P),-1);to[use]=np.arange(len(use));P,N,U,I=P[use],N[use],U[use],to[I];pi=ids[ids[...,0]>=0][0,0];q_=parts[pi];D=dense(q_);at=q_.P*1000;W=np.array([D[np.argmin(((at-p)**2).sum(1))] for p in P]);print('  draped',len(I),'triangles, over the face by at most',round(float((Z-top[my,mx]).max()),2),'mm');return P,N/np.linalg.norm(N,axis=1,keepdims=True),U.clip(0,1),I,W
MCELL=(200,100)
# A mouth that speaks: how far it opens (mm), its half width against the closed one, how far the upper lip lifts, how round.
VOWELS=dict(A=(8.6,.80,1.0,.6),E=(4.6,.94,.5,.35),O=(7.2,.50,.7,1.))
def curve(p,n=16):
    p=np.asarray(p,float);q=np.concatenate([[2*p[0]-p[1]],p,[2*p[-1]-p[-2]]]);o=[]
    for i in range(1,len(q)-2):
        t=np.linspace(0,1,n,endpoint=False)[:,None];a,b,c,d=q[i-1],q[i],q[i+1],q[i+2];o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.concatenate(o+[p[-1:]])
def mouthbox(s):
    mx,my,mw=s['mouth'];w=2*(mw+5);h=w*MCELL[1]/MCELL[0];h=max(h,24);w=h*MCELL[0]/MCELL[1];return (mx-w/2,mx+w/2,my+7-h,my+7)
def mouths(im,z,box,s):
    x0,x1,y0,y1=box;h,w=z.shape;gx,gy=np.meshgrid(x0+(np.arange(w)+.5)/K,y1-(np.arange(h)+.5)/K);mx,my,mw=s['mouth'];up=s.get('up',1.5);known=np.isfinite(z);tl=s.get('tilt',0);X,Y=(gx-mx)+(gy-my)*tl,(gy-my)-(gx-mx)*tl
    line=np.abs(X)<s.get('erase',mw+4.4);line&=np.abs(Y-up*ss(mw*.55,mw+1,np.abs(X)))<s.get('thick',1.6)
    sk=np.median(im[known&(np.abs(X)<mw*.6)&(Y<-3)&(Y>-6)].astype('f4'),0);near=cv2.dilate(line.astype('u1'),np.ones((9,9)))>0;d=np.abs(im.astype('f4')-sk).max(-1);bare=known&~near&(d<60 if s.get('beard') else d<46)
    skin=fill(im,bare,(.8,2,5,12,30));P=lambda p:np.stack([(p[:,0]-p[:,1]*tl+mx-x0)*K,(y1-my-p[:,1]-p[:,0]*tl)*K],1);S=lambda p,b=0:G(poly(P(p),w,h),b*K);res={}
    for v,(open_,wide,lift,rnd) in VOWELS.items():
        a=mw*wide;o=open_*s.get('jaw',1);c=up*(.8 if v!='O' else .15)-(.4 if v=='O' else 0)
        top=curve([(-a,c-.6),(-a*.72,c*.45+lift*.7),(-a*.3,lift),(0,lift*.75),(a*.3,lift),(a*.72,c*.45+lift*.7),(a,c-.6)]);low=curve([(a,c-.6),(a*(.70+.14*rnd),-o*.52),(a*.38,-o*.93),(0,-o),(-a*.38,-o*.93),(-a*(.70+.14*rnd),-o*.52),(-a,c-.6)]);ring=np.concatenate([top,low])
        hole=S(ring);pic=im.astype('f4').copy();m=G((cv2.dilate(line.astype('u1'),np.ones((13,13)))>0).astype('f4'),4)[...,None]
        if s.get('beard'):pic=np.where(m>0,pic*(1-m)+skin*m,pic)
        else:pic=pic*(1-m)+skin*m
        ins=np.zeros_like(pic)+np.array((46,38,84),'f4')*1.;ins*=(1-.35*ss(0,-o*.5,-Y*0+Y))[...,None]
        tongue=S(np.stack([np.cos(np.linspace(0,6.28,40))*a*.55,-o*.98+np.sin(np.linspace(0,6.28,40))*o*.42],1),.35);ins=ins*(1-tongue[...,None]*.85)+np.array((92,88,168),'f4')*tongue[...,None]*.85
        if v!='O':
            teeth=np.concatenate([top*[.9,1],(top*[.86,1]-[0,min(2.3,o*.34)])[::-1]]);t=S(teeth,.12)[...,None];ins=ins*(1-t)+np.array((214,224,232),'f4')*t
        hl=hole[...,None];pic=pic*(1-hl)+ins*hl;dark=np.array(s.get('lipink',(36,42,72)),'f4')
        for p,wd,al in((top,1.25,.95),(low,.75,.7)):
            q=P(p);L=np.zeros((h*2,w*2),'f4');cv2.polylines(L,[np.round(q*2*16).astype('i4')],False,1.,max(1,int(round(wd*s.get('lipw',1)*K*2))),cv2.LINE_AA,4);L=cv2.resize(L,(w,h),interpolation=cv2.INTER_AREA)[...,None]*al;pic=pic*(1-L)+dark*L
        al=np.maximum(m[...,0],G(cv2.dilate((hole>.02).astype('u1'),np.ones((19,19))).astype('f4'),5));e=np.minimum.reduce([gx-x0,x1-gx,gy-y0,y1-gy]);res[v]=np.dstack([np.clip(pic,0,255),255*np.clip(al*1.25,0,1)*ss(.2,1.6,e)*known])
    return res
def poly(p,w,h):
    m=np.zeros((h*2,w*2),'u1');cv2.fillPoly(m,[np.round(p*2*16).astype('i4')],255,cv2.LINE_AA,4);return cv2.resize(m.astype('f4')/255,(w,h),interpolation=cv2.INTER_AREA)
def bleed(a):
    # colour goes on under what is clear, so smaller pictures do not take black in
    m=a[...,3]>8;c=fill(a[...,:3],m,(.5,1.5,4,12,30));o=a.copy();o[...,:3]=np.where(m[...,None],a[...,:3],c);return o
def person(k,talk=True):
    s=PEOPLE[k];parts=load(k);cells={'eyes':{}};pics=[];nets={};look=[];B=boxes(s);net=[[],[],[],[],[]];rows={}
    for n,(e,b) in enumerate(zip(s['eyes'],B)):
        im,z,nn,ids=region(parts,s,*b);r,skin=lids(im,z,b,e,s)
        if s.get('smooth'):
            h,w=z.shape;g=np.minimum.reduce([np.arange(w)[None].repeat(h,0),w-1-np.arange(w)[None].repeat(h,0),np.arange(h)[:,None].repeat(w,1),h-1-np.arange(h)[:,None].repeat(w,1)])/K
            if s.get('open'):r['open']=np.dstack([np.where(np.isfinite(z)[...,None],im,skin),255*ss(.3,2.2,g)])
            P,N,U,I,Wt=smooth(parts,s,b,e) if not s.get('cloth') else drape(parts,s,b,np.maximum.reduce([v[...,3] for v in r.values()])>1,K,s['near'],s.get('step',4.0),.5,True)
        else:
            m=ids[...,0]>=0;P=[];N=[];U=[];I=[];Wt=[];off=0
            for pi in np.unique(ids[m][:,0]):
                q=parts[pi];p_,n_,u_,i_,w_=clip(q,q.F,b,np.unique(ids[m&(ids[...,0]==pi)][:,1]),s.get('lift',.35));P.append(p_);N.append(n_);U.append(u_);I.append(i_+off);Wt.append(w_);off+=len(p_)
            P,N,U,I,Wt=map(np.concatenate,(P,N,U,I,Wt))
        o=sum(len(q) for q in net[0]);net[0].append(P);net[1].append(N);net[2].append(np.stack([(U[:,0]+n)/2,U[:,1]],1));net[3].append(I+o);net[4].append(Wt)
        for name,a in r.items():rows.setdefault(name,[]).append(bleed(a))
        base=np.where(np.isfinite(z)[...,None],im,120).astype('f4');look.append(np.hstack([base]+[base*(1-a[...,3:]/255)+a[...,:3]*a[...,3:]/255 for a in r.values()]))
    for name,(R,L) in rows.items():pics.append(('eyes',name,np.hstack([cv2.resize(q,CELL,interpolation=cv2.INTER_AREA) for q in(R,L)])))
    q0=parts[0];sheets={'eyes':[np.concatenate(q) for q in net]};looks=np.vstack(look)
    if talk and 'mouth' in s:
        b=mouthbox(s);im,z,nn,ids=region(parts,s,*b);r=mouths(im,z,b,s);m=ids[...,0]>=0;pi=np.bincount(ids[m][:,0]).argmax();q=parts[pi];sheets['mouth']=list(clip(q,q.F,b,np.unique(ids[m&(ids[...,0]==pi)][:,1]),s.get('lift',.35)))
        base=np.where(np.isfinite(z)[...,None],im,120).astype('f4');ml=np.hstack([base]+[base*(1-a[...,3:]/255)+a[...,:3]*a[...,3:]/255 for a in r.values()]);ml=cv2.resize(ml,(looks.shape[1],int(ml.shape[0]*looks.shape[1]/ml.shape[1])));looks=np.vstack([looks,ml])
        for name,a in r.items():pics.append(('mouth',name,cv2.resize(bleed(a),s.get('mcell',MCELL),interpolation=cv2.INTER_AREA)))
    # the atlas: eyes one over another, mouths two in a row
    W=max(CELL[0],MCELL[0])*2+8;x=y=0;row=0;put=[]
    for reg,name,p in pics:
        h,w=p.shape[:2]
        if x+w+4>W or (put and put[-1][0]!=reg):x=0;y+=row;row=0
        put.append((reg,name,p,x+2,y+2));x+=w+4;row=max(row,h+4)
    H=int(np.ceil((y+row)/4)*4);W=int(np.ceil(W/4)*4);A=np.zeros((H,W,4),'u1');A[...,:3]=np.median(skin.reshape(-1,3),0).astype('u1');cells={}
    for reg,name,p,x,y in put:
        h,w=p.shape[:2];q=cv2.copyMakeBorder(p.clip(0,255).round().astype('u1'),2,2,2,2,cv2.BORDER_REPLICATE);q[:2,:,3]=q[-2:,:,3]=0;q[:,:2,3]=q[:,-2:,3]=0;A[y-2:y+h+2,x-2:x+w+2]=q[:A.shape[0]-y+2,:A.shape[1]-x+2];cells.setdefault(reg,{})[name]=[round(x/W,5),round(y/H,5),round(w/W,5),round(h/H,5)]
    os.makedirs(OUT,exist_ok=True);cv2.imwrite(OUT+k+'.png',A);cv2.imwrite(f'/tmp/lids-{k}.png',looks.clip(0,255).astype('u1'));out={}
    hd=q0.head;flesh=min(float(v[4][:,hd].min()) for v in sheets.values())<.97;used=[]
    # skin that other joints pull at as well (a beard that hangs on the shoulders): the sheet is skinned as the face is; else it hangs from the Head joint
    if flesh:used=sorted({int(j) for v in sheets.values() for j in np.flatnonzero(v[4].max(0)>.02)})
    for reg,(P,N,U,I,Wt) in sheets.items():
        p,n=P/1000,N
        if not flesh:p=(np.c_[p,np.ones(len(P))]@q0.ib.T)[:,:3];n=N@np.linalg.inv(q0.ib[:3,:3]);n/=np.linalg.norm(n,axis=1,keepdims=True)
        out[reg]=dict(p=[float('%.5g'%v) for v in p.ravel()],n=np.round(n,2).ravel().tolist(),u=np.round(U,4).ravel().tolist(),i=np.asarray(I).ravel().tolist())
        if flesh:w=Wt[:,used];top=np.argsort(-w,1)[:,:4];top=np.pad(top,((0,0),(0,4-top.shape[1])));v=np.take_along_axis(w,top,1);v[:,w.shape[1]:]=0;v/=v.sum(1,keepdims=True);out[reg].update(j=top.ravel().tolist(),w=np.round(v,3).ravel().tolist())
    d=dict(cells=cells,sheets=out)
    if s.get('open'):d['rest']='open'
    if flesh:d['joints']=[q0.joints[j] for j in used];print('  skinned to',d['joints'])
    json.dump(d,open(OUT+k+'.json','w'),separators=(',',':'),allow_nan=False);print(k,'atlas',W,H,{r:len(v['i'])//3 for r,v in out.items()},'triangles',os.path.getsize(OUT+k+'.json'),'bytes')
if __name__=='__main__':
    for k in sys.argv[1:]:person(k)
