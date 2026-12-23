# facesheet.py : a face of its own. The generated body picture gives a face 1 point a millimetre; here the face's triangles get a sheet of 4 to 5,
# the skin is laid clean from the old picture's own colours, beard and hairline get a sharp edge, and brows, eyes, nose, mouth are drawn as strokes.
from fl import *
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def curve(p,n=24):
    # Catmull-Rom through the points (any columns: x, y, width)
    p=np.asarray(p,float);q=np.concatenate([[2*p[0]-p[1]],p,[2*p[-1]-p[-2]]]);o=[]
    for i in range(1,len(q)-2):
        t=np.linspace(0,1,n,endpoint=False)[:,None];a,b,c,d=q[i-1],q[i],q[i+1],q[i+2];o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.concatenate(o+[p[-1:]])
class Canvas:
    # millimetres: x to the picture's right from the middle line, y up from the line of the eyes
    def __init__(s,x=80,top=75,bot=120,k=12):s.x,s.top,s.bot,s.k=x,top,bot,k;s.w,s.h=2*x*k,(top+bot)*k;s.c=np.zeros((s.h,s.w,3),'f4');s.a=np.zeros((s.h,s.w),'f4');s.m=np.ones((s.h,s.w,3),'f4')
    def px(s,p):p=np.asarray(p,float);return np.stack([(p[:,0]+s.x)*s.k,(s.top-p[:,1])*s.k],1)
    def mask(s,p,blur=0):
        m=np.zeros((s.h,s.w),'u1');cv2.fillPoly(m,[np.round(s.px(p)*16).astype('i4')],255,cv2.LINE_AA,4);m=m.astype('f4')/255
        return cv2.GaussianBlur(m,(0,0),blur*s.k) if blur else m
    def band(s,p,smooth=True):
        # a stroke whose width changes: rows x, y, width
        c=curve(p) if smooth else np.asarray(p,float);d=np.gradient(c[:,:2],axis=0);n=np.stack([-d[:,1],d[:,0]],1);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;w=np.maximum(c[:,2:3],.05)/2;return np.concatenate([c[:,:2]+n*w,(c[:,:2]-n*w)[::-1]])
    def box(s,m):
        r,c=np.flatnonzero(m.max(1)>1e-4),np.flatnonzero(m.max(0)>1e-4);return (slice(r[0],r[-1]+1),slice(c[0],c[-1]+1)) if len(r) else None
    def put(s,m,col,a=1,clip=None):
        # drawn over what is there
        if clip is not None:m=m*clip
        b=s.box(m)
        if b is None:return
        m=m[b]*a;q=m[...,None];A=s.a[b];na=A+m-A*m;s.c[b]=np.where(na[...,None]>1e-5,(s.c[b]*A[...,None]*(1-q)+np.asarray(col,'f4')*q)/np.maximum(na,1e-5)[...,None],s.c[b]);s.a[b]=na
    def shade(s,m,col,a=1):
        # a tint that lies on the skin: col is what the skin is multiplied by
        b=s.box(m)
        if b is not None:s.m[b]*=1-(m[b]*a)[...,None]*(1-np.asarray(col,'f4'))
mir=lambda p:np.asarray(p,float)*np.array([-1]+[1]*(len(p[0])-1))
def lids(E,side=1):
    # opening: upper from the inner to the outer corner, then the lower back
    u,l=curve(E['up']),curve(E['low']);o=np.concatenate([u,l]);return (mir(u),mir(l),mir(o)) if side<0 else (u,l,o)
def eye(K,E,side):
    f=(lambda p:mir(p)) if side<0 else (lambda p:np.asarray(p,float));u,l,o=lids(E,side);op=K.mask(o);INK=E.get('ink',(28,26,40));yt=max(E['up'],key=lambda p:p[1])[1]
    K.put(op,E.get('white',(226,232,238)))
    # iris: rim, colour, lighter below, pupil, catchlight on the same side in both eyes
    cx,cy,r=E['iris'];cx=cx*side+E.get('gaze',0);a=np.linspace(0,2*np.pi,72);ov=E.get('oval',1);disc=lambda x,y,q,w=1:np.stack([x+np.cos(a)*q*w,y+np.sin(a)*q*ov],1);base=np.array(E['color'],'f4')
    d=K.mask(disc(cx,cy,r))*op;K.put(d,base*.42);d2=K.mask(disc(cx,cy,r-.8))*op;K.put(d2,base);K.put(K.mask(disc(cx,cy-r*.55,r*.62,1.05),.5)*d2,np.minimum(base*1.32+16,255),.7);K.put(K.mask(disc(cx,cy,r*.42))*op,base*.22)
    K.put(K.mask(disc(cx,cy+r*1.05,r*.9,1.4),.5)*op,base*.38,.75)
    K.put(K.mask(curve(f([(p[0],p[1]-1.6) for p in E['up']]+[(p[0],p[1]+2) for p in E['up'][::-1]])),.45)*op,(110,104,120),.42)
    h=E.get('light',1.75);K.put(K.mask(disc(cx-r*.36,cy+r*.36,h/2*1.05)),(250,252,255),1,clip=op);K.put(K.mask(disc(cx+r*.42,cy-r*.42,h/4)),(235,240,245),.8,clip=op)
    # lash line: thin at the inner corner, full over the iris, drawn out at the outer
    K.put(K.mask(K.band(f(E['lash']))),INK)
    K.put(K.mask(K.band(f(E['under']))),E.get('underink',(52,60,96)),E.get('undera',.9))
    if 'crease' in E:K.put(K.mask(K.band(f(E['crease'])),.12),E.get('line',(58,78,122)),E.get('creasea',.85))
class Head:
    def __init__(s,k,mid=0,tilt=0,eye=None,zc=-.02,size=1024,top=80,bot=115,keep=None,low=None,wide=96):
        # mid, eye: the middle line and the line of the eyes in the model, millimetres; tilt: how far the middle line leans (mm a mm)
        s.k=k;s.M=M=Glb(W+k+'.glb');s.mid,s.ey,s.tilt,s.zc,s.size,s.top,s.bot,s.wide=mid,eye,tilt,zc,size,top,bot,np.radians(wide);s.P0=M.P.copy();s.N0=M.N.copy();s.low=low;s.keep=keep
    def frame(s,P):
        # to the face's own millimetres: x from the middle line, y from the eyes
        x,y=P[...,0]*1000-s.mid,P[...,1]*1000-s.ey;return x-s.tilt*y*-1,y+s.tilt*x*-1
    def uv(s,P):
        x,y=s.frame(P);t=np.arctan2(x/1000,P[...,2]-s.zc);q=np.sin(t*.8)/np.sin(s.wide*.8);return np.stack([.5+.5*q,(s.top-y)/(s.top+s.bot)],-1),t
    def choose(s):
        M=s.M;F=M.F;P=s.P0;c=P[F].mean(1);x,y=s.frame(c);_,t=s.uv(P);tt=t[F];n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);r=np.stack([c[:,0]-s.mid/1000,c[:,1]*0,c[:,2]-s.zc],1)
        b=np.array([(a,q,1-a-q) for a,q in((1/3,1/3),(.6,.2),(.2,.6),(.2,.2),(.45,.45),(.45,.1),(.1,.45))]);col=np.stack([samp(M.tex,(M.U[F]*w[None,:,None]).sum(1)[None])[0] for w in b],1).astype('f4')
        up=n[:,2]>.3*np.linalg.norm(n,axis=1);med=lambda m:np.median(col[m].reshape(-1,3),0)
        if 'skin' not in s.keep:s.keep['skin']=med(up&(np.abs(x)<45)&(y<-12)&(y>-38)&(c[:,2]>.03))
        if 'hair' not in s.keep:s.keep['hair']=med((y>85)&(M.head[F].min(1)>.5))
        sk=s.isskin(col).mean(1)
        yy=np.stack([s.frame(P[F[:,i]])[1] for i in range(3)],1);on=(M.head[F].min(1)>s.keep.get('hw',.5))&(np.abs(tt).max(1)<s.wide*.985)&(yy.max(1)<s.top-1)&(yy.min(1)>-s.bot+1)&(((n*r).sum(1)>-1e-9)|(n[:,2]>0))
        s.on=on&((sk>=s.keep.get('part',.4))|(s.keep['beard'](x,y,np.degrees(t[F].mean(1))) if 'beard' in s.keep else False))
        if 'force' in s.keep:s.on|=on&s.keep['force'](x,y,c[:,2]*1000)
        if 'locks' in s.keep:
            # a lock of hair lies more than so many millimetres before the skin round it
            A=np.stack([x+90,s.top-y],1).astype('f4');sure=(sk>.8)&up&(M.head[F].min(1)>.5)&(np.abs(x)<75)&(c[:,2]>.0);w=np.zeros((int(s.top+s.bot),180),'f4');q=w.copy();ij=np.clip(A.astype(int),0,[179,w.shape[0]-1])
            np.add.at(w,(ij[sure,1],ij[sure,0]),1);np.add.at(q,(ij[sure,1],ij[sure,0]),c[sure,2]*1000);g=cv2.GaussianBlur(q,(0,0),7)/np.maximum(cv2.GaussianBlur(w,(0,0),7),1e-6);like=(sk<.6) if 'plain' not in s.keep else (np.linalg.norm(col-np.array(s.keep['hair'],'f4'),axis=-1)<s.keep['plain']).mean(1)>=.6;s.on&=~(like&(c[:,2]*1000>g[ij[:,1],ij[:,0]]+s.keep['locks'])&(y>-12-30*('plain' in s.keep))&(np.abs(x)<56+20*('plain' in s.keep)))
        if 'also' in s.keep:s.on[s.keep['also']]=1
        if 'never' in s.keep:s.on[s.keep['never']]=0
        if 'drop' in s.keep:s.on&=~s.keep['drop'](x,y,c[:,2]*1000)
        return s
    def isskin(s,c):
        # nearer to the skin than to the hair, whatever the light on it
        k,h=np.array(s.keep['skin'],'f4'),np.array(s.keep['hair'],'f4');return ((c-(k+h)/2)*(k-h)).sum(-1)>0
    def bake(s):
        M=s.M;n=s.size;uv,_=s.uv(M.P);F=M.F[s.on];q=uv[F];s.cuv=np.zeros((len(M.F),3,2),'f4');s.cuv[s.on]=q;I=np.arange(len(F)*3).reshape(-1,3);R=np.hypot(M.P[F][...,0]-s.mid/1000,M.P[F][...,2]-s.zc)
        A=np.concatenate([q.reshape(-1,2)*n,R.reshape(-1,1)*1000],1);Z,Q,b=ras(A,I,n,n);hit=Q>=0;f=F[np.maximum(Q,0)];G=lambda a:(a[f]*b[...,None]).sum(-2)
        s.hit,s.pos=hit,G(M.P);old=samp(M.tex,G(M.U)).astype('f4');s.nor=G(M.N)
        # what lies outside the triangles: the nearest texel inside
        from scipy.ndimage import distance_transform_edt as edt
        i=edt(~hit,return_distances=False,return_indices=True);s.old=old[i[0],i[1]];s.fx,s.fy=s.frame(s.pos[i[0],i[1]]);u=(np.arange(n)+.5)/n;s.gx,s.gy=np.meshgrid(u,s.top-u*(s.top+s.bot));return s
    def blurof(s,m,sig):w=cv2.GaussianBlur(m.astype('f4'),(0,0),sig);return cv2.GaussianBlur(s.old*m[...,None],(0,0),sig)/np.maximum(w,1e-6)[...,None],w
    def ground(s,feature,edge=.5,strand=.16,hairkeep=None,nohair=None,lift=0,hairlift=1.):
        # clean skin from the old picture's own quiet skin; hair and beard with a sharp, bristling edge
        n=s.size;k=n/(s.top+s.bot);L=s.old;sk=s.isskin(cv2.GaussianBlur(L,(0,0),1.2));hair=~sk
        if nohair is not None:hair&=~nohair(s.fx,s.fy)
        c,lab,st,_=cv2.connectedComponentsWithStats(hair.astype('u1'));small=st[:,4]<60*k*k;hair&=~small[lab]
        if hairkeep is not None:hair&=hairkeep(s.fx,s.fy)
        quiet=sk&(np.abs(L-np.array(s.keep['skin'],'f4')).max(-1)<s.keep.get('tol',34))&~feature(s.fx,s.fy)&~(cv2.dilate(hair.astype('u1'),np.ones((9,9)))>0)
        a,wa=s.blurof(quiet,9*k);b,_=s.blurof(quiet,28*k);t=np.clip(wa*1.3,0,1)[...,None];skin=a*t+b*(1-t);skin=skin+lift
        rng=np.random.RandomState(4);nz=cv2.GaussianBlur(rng.randn(n,n).astype('f4'),(0,0),sigmaX=.35*k,sigmaY=1.6*k);nz/=nz.std();f=cv2.GaussianBlur(hair.astype('f4'),(0,0),1.1*k)+nz*strand*.5;hm=ss(.5-.09,.5+.09,f)*(s.blurof(hair,3*k)[1]>.02)
        hc,_=s.blurof(hair&(cv2.erode(hair.astype('u1'),np.ones((7,7)))>0),6*k);st=cv2.GaussianBlur(rng.randn(n,n).astype('f4'),(0,0),sigmaX=.28*k,sigmaY=4.5*k);st/=st.std();hc=hc*hairlift*(1+.075*np.clip(st,-1.5,1.5))[...,None];s.skinmap,s.hairmask=skin,hm;s.out=skin*(1-hm[...,None])+hc*hm[...,None];s.haircol=hc;return s
    def lay(s,K,overhair=True):
        # the drawing, straight from the front, falling off where the face turns away
        q=4;c=cv2.resize(K.c*K.a[...,None],None,fx=1/q*2,fy=1/q*2,interpolation=cv2.INTER_AREA);a=cv2.resize(K.a,None,fx=2/q,fy=2/q,interpolation=cv2.INTER_AREA);m=cv2.resize(K.m,None,fx=2/q,fy=2/q,interpolation=cv2.INTER_AREA);kk=K.k*2/q
        X=((s.fx+K.x)*kk-.5).astype('f4');Y=((K.top-s.fy)*kk-.5).astype('f4');r=lambda i,b:cv2.remap(i,X,Y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=b);c,a,m=r(c,(0,0,0)),r(a,0),r(m,(1,1,1))
        nz=s.nor[...,2]/(np.linalg.norm(s.nor,axis=-1)+1e-9);f=np.where(s.hit,ss(-.05,.2,nz),1);z=ss(-.02,.02,s.pos[...,2]);f=f*np.where(s.hit,z,1);c*=f[...,None];a=a*f;m=1-(1-m)*f[...,None];s.out=s.out*m*(1-a[...,None])+c;return s
    def depth(s,sig=2.5):
        # the skin's depth seen from the front, on a millimetre grid of the face's own frame
        F=s.M.F[s.on];x,y=s.frame(s.M.P);A=np.stack([(x+90)*1.,(s.top-y)*1.,s.M.P[:,2]*1000],1);Z,Q,_=ras(A,F,180,int(s.top+s.bot));h=(Q>=0).astype('f4');z=np.where(h>0,Z,0).astype('f4');w=cv2.GaussianBlur(h,(0,0),sig);return cv2.GaussianBlur(z,(0,0),sig)/np.maximum(w,1e-4),w,h
    def shape(s,sym=1.,sockets=(),ns=.93,nblur=6,extra=None):
        # both halves of the face the same depth; hollows of the eyes evened; the light sees a quieter face than the triangles
        M=s.M;used=np.zeros(len(M.P),bool);used[M.F[s.on].ravel()]=1;x,y=s.frame(M.P);near=used
        # a seam's twins move together
        key=np.round(s.P0*1e5).astype(int);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();g=np.zeros(inv.max()+1,bool);np.logical_or.at(g,inv,used);near=g[inv]
        rd=lambda D:cv2.remap(D.astype('f4'),(x+90-.5).astype('f4')[None],(s.top-y-.5).astype('f4')[None],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[0]
        D,w,h=s.depth(1.2);T=(D+D[:,::-1])/2;ok=np.minimum(w,w[:,::-1]);dz=cv2.GaussianBlur(np.nan_to_num(np.clip(T-D,-6,6)*sym*ss(.3,.8,ok)).astype('f4'),(0,0),2.5);pulls=[]
        for (ex,ey,rx,ry,am) in sockets:
            # the hollow filled from its rim, and an eyeball's worth of roundness
            gx,gy=np.meshgrid(np.arange(180)-90+.5,s.top-np.arange(D.shape[0])-.5);r=lambda sd,f:((np.abs(gx-sd*ex)/(rx*f))**2.6+(np.abs(gy-ey)/(ry*f))**2.6);out=((r(1,1)>1)&(r(-1,1)>1)&(ok>.5)).astype('f4');Ts=np.nan_to_num(T)
            Bs=cv2.GaussianBlur(Ts*out,(0,0),6)/np.maximum(cv2.GaussianBlur(out,(0,0),6),1e-4);Bs=cv2.GaussianBlur(np.where(out>0,Ts,Bs),(0,0),2.5)
            for sd in(1,-1):pulls.append((ss(1.3,.95,r(sd,1))*am,Bs+np.clip(1-r(sd,1),0,1)*1.6))
        fall=ss(74,56,np.abs(x))*ss(-s.bot,-s.bot+16,y)*ss(s.top,s.top-20,y)*ss(-5,20,M.P[:,2]*1000);d=rd(dz)*fall*near;z0=M.P[:,2].copy();M.P[:,2]+=d/1000
        # the hollows are set, not shifted: a brow that hung over the eye lies down on it
        front=np.zeros(len(z0),bool);dark=~s.isskin(samp(M.tex,M.U[None])[0].astype('f4'))
        for e,B in pulls:front|=(rd(e)>.05)&((z0*1000>s.keep.get('lock',999))|('over' in s.keep)&(z0*1000-rd(B)>s.keep.get('over',99))&(np.abs(x)<s.keep.get('overx',52))&dark)
        s.on&=~front[M.F].any(1);M.P[front,2]=z0[front]
        for e,B in pulls:q=rd(e)*near*(z0>.0)*~front;M.P[:,2]=M.P[:,2]*(1-q)+rd(B)/1000*q
        s.moved=np.abs(M.P[:,2]-z0).max()*1000
        if extra is not None:
            e=extra(x,y,M.P[:,2]*1000)*near[:,None];M.P+=e/1000
        # normals: of the evened depth, kept to the old ones at the face's rim
        D,w,h=s.depth(nblur);gx=cv2.Sobel(D,cv2.CV_32F,1,0,ksize=3)/8;gy=-cv2.Sobel(D,cv2.CV_32F,0,1,ksize=3)/8;nn=np.stack([-rd(gx),-rd(gy),np.ones(len(x))],1);nn/=np.linalg.norm(nn,axis=1,keepdims=True);k=(ns*ss(84,60,np.abs(x))*ss(-s.bot+4,-s.bot+30,y)*ss(s.top,s.top-14,y)*ss(5,30,M.P[:,2]*1000)*near)[:,None];N=M.N*(1-k)+nn*k;M.N=(N/np.linalg.norm(N,axis=1,keepdims=True)).astype('f4');return s
    def cleanhair(s):
        # skin-coloured specks on the locks themselves (the old picture had them at every tip): the body's own picture, only on locks round the face
        M=s.M;n=M.tex.shape[0];F=M.F;c=samp(M.tex,M.U[F].mean(1)[None])[0].astype('f4');b=np.array([(1/3,1/3,1/3),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6)]);col=np.stack([samp(M.tex,(M.U[F]*w[None,:,None]).sum(1)[None])[0] for w in b],1).astype('f4')
        x,y=s.frame(M.P[F].mean(1));lock=(M.head[F].min(1)>.5)&~s.on&((~s.isskin(col)).mean(1)>=.5)&(y>-60)&(M.P[F].mean(1)[:,2]>-.03);A=np.concatenate([M.U*n,np.zeros((len(M.U),1))],1);_,Q,_=ras(A,F[lock],n,n);m=Q>=0
        t=M.tex.astype('f4');h=np.array(s.keep['hair'],'f4');lim=s.keep.get('speck',.30);d=((t-h)*(np.array(s.keep['skin'],'f4')-h)).sum(-1)/((np.array(s.keep['skin'],'f4')-h)**2).sum();good=m&(d<lim*.7);w=cv2.GaussianBlur(good.astype('f4'),(0,0),9);f=cv2.GaussianBlur(t*good[...,None],(0,0),9)/np.maximum(w,1e-5)[...,None]
        bad=cv2.GaussianBlur(cv2.dilate((m&(d>lim)).astype('f4'),np.ones((5,5))),(0,0),1.2)*(cv2.dilate(m.astype('u1'),np.ones((5,5)))>0)*(w>1e-4);s.tex=(t*(1-bad[...,None])+f*bad[...,None]).clip(0,255).astype('u1');s.specks=int((bad>.5).sum());return s
    def sheet(s):return (s.out.clip(0,255).astype('u1'),s.cuv,s.on)
    def show(s,yaw,span,cy,size,old=False,**k):
        if old:return view(s.M,yaw,span,cy,size,P=s.P0,N=s.N0,**k)
        return view(s.M,yaw,span,cy,size,sheet=s.sheet(),tex=getattr(s,'tex',None),**k)
    def save(s):
        import pickle;pickle.dump(dict(P=s.M.P,N=s.M.N,on=s.on,cuv=s.cuv),open(W+s.k+'-new.pkl','wb'));cv2.imwrite(W+s.k+'-sheet.png',s.sheet()[0]);cv2.imwrite(W+s.k+'-body.png',s.tex) if hasattr(s,'tex') else None
def board(H,cy,out,size=560,span=.30,extra=()):
    a=[label(H.show(y,span,cy,size,old=True),'old %d'%y) for y in(0,-45,45,-90)];b=[label(H.show(y,span,cy,size),'new %d'%y) for y in(0,-45,45,-90)];im=np.concatenate([row(a),row(b)]);cv2.imwrite(out,im,[1,90])
