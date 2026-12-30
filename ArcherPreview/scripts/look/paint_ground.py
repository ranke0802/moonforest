"""Paints the ground of the new look (2026-12-30): turf, earth, litter, gravel, rock, and one small noise picture.

Own work, made by formula only: no photograph, no other's picture goes in. Every layer is a tile that goes on over its own edge.
Each texel says four things and no colour, so that one picture serves every map, season and hour:
  R tone   how light the stuff is there (0..1; also what lies higher: the blending between two grounds goes by it)
  G kind   where it lies in the layer's row of colours (grass: blue-green .. dry; earth: soil under .5, a stone over .5 with its rank;
           litter: brown .. yellow; rock: clean .. lichen)
  B,A      the slope towards x and towards z, .5 = flat
Usage: paint_ground.py <out folder> [layer ...]
"""
import sys,math,json,os
import numpy as np
from numba import njit
S=1024           # painted at this size, kept at half of it
LAYERS=['turf','earth','litter','gravel','rock']
METRES={'turf':2.4,'earth':2.4,'litter':2.0,'gravel':1.6,'rock':3.0}

# ---------------------------------------------------------------- fields that go on over the edge
def spectral(rng,n,beta,lo=1,hi=None):
    """noise with a power spectrum f^-beta between lo and hi cycles per tile, mean 0, deviation 1"""
    f=np.fft.fftfreq(n)*n;fx,fy=np.meshgrid(f,f);r=np.hypot(fx,fy);r[0,0]=1
    a=r**(-beta/2)*(r>=lo)*(1 if hi is None else np.exp(-(r/hi)**4));a[0,0]=0
    z=np.fft.ifft2(np.fft.fft2(rng.standard_normal((n,n)))*a).real
    return ((z-z.mean())/z.std()).astype(np.float32)
def blur(a,sigma):
    f=np.fft.fftfreq(a.shape[0]);fx,fy=np.meshgrid(f,f)
    return np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*(math.pi*sigma)**2*(fx*fx+fy*fy))).real.astype(np.float32)
def slope(h,px):
    """height in metres, px metres per texel -> how the normal leans to x and to z"""
    return (np.roll(h,1,1)-np.roll(h,-1,1))/(2*px),(np.roll(h,1,0)-np.roll(h,-1,0))/(2*px)

# ---------------------------------------------------------------- the brushes (all of them wrap)
@njit(cache=True,fastmath=True)
def blade(H,T,U,X,Z,x,y,ang,length,bend,width,z0,z1,t0,t1,kind,lean):
    n=H.shape[0];steps=int(length*1.6)+2;a=ang;px=x;py=y;d=length/steps
    for i in range(steps+1):
        t=i/steps;a=ang+bend*t;px+=math.cos(a)*d;py+=math.sin(a)*d
        w=width*(1.0 if t<.45 else math.sqrt(max(0.0,(1-t)/.55)));z=z0+(z1-z0)*math.sin(min(1.0,t*1.25)*1.45);tone=t0+(t1-t0)*t
        nx=-math.sin(a);ny=math.cos(a);k=int(w+1.5)
        for j in range(-k,k+1):
            q=j/max(w,.5)
            if abs(q)>1.15:continue
            ix=int(round(px+nx*j))%n;iy=int(round(py+ny*j))%n;zz=z-.0012*q*q
            if zz>H[iy,ix]:
                H[iy,ix]=zz;side=.55*q+lean
                T[iy,ix]=tone*(1.0-.10*max(0.0,q));U[iy,ix]=kind
                rise=(z1-z0)/max(length,1.0)*1.6*math.cos(t*2.0)
                X[iy,ix]=nx*side-math.cos(a)*rise*8;Z[iy,ix]=ny*side-math.sin(a)*rise*8
@njit(cache=True,fastmath=True)
def pebble(H,T,U,X,Z,cx,cy,r,corners,radii,flat,z0,tall,tone,kind,tx,ty,rim):
    """a stone: a cornered outline (radii at even angles), a flat top that leans a little, rounded shoulders, a dark joint round it"""
    n=H.shape[0];m=corners;R=int(r*1.35+rim+2)
    for j in range(-R,R+1):
        for i in range(-R,R+1):
            d=math.hypot(i,j);a=(math.atan2(j,i)/(2*math.pi))%1.0*m;k=int(a);f=a-k;f=f*f*(3-2*f);e=r*(radii[k%m]*(1-f)+radii[(k+1)%m]*f)
            iy=int(cy+j)%n;ix=int(cx+i)%n
            if d>e:
                if rim>0 and d<e+rim:
                    q=1-(d-e)/rim;T[iy,ix]*=1-.42*q*q
                continue
            q=d/max(e,.001);s=0.0 if q<flat else (q-flat)/(1-flat);z=z0+tall*(1-s*s*.92)+(tx*i+ty*j)/max(r,1.0)*tall*.35
            if z<=H[iy,ix]:continue
            H[iy,ix]=z;lx=i/max(d,.001);ly=j/max(d,.001);st=1.25*s*s
            X[iy,ix]=lx*st-tx*.35;Z[iy,ix]=ly*st-ty*.35
            T[iy,ix]=tone*(1-.30*s*s*s);U[iy,ix]=kind
@njit(cache=True,fastmath=True)
def leaf(H,T,U,X,Z,cx,cy,ang,size,form,z0,tone,kind,tx,ty,fold):
    """a fallen leaf: form 0 egg-shaped (beech), 1 lobed (oak), 2 narrow (willow); it leans, and is folded along its middle rib"""
    n=H.shape[0];R=int(size*1.2+2);c=math.cos(ang);s=math.sin(ang)
    for j in range(-R,R+1):
        for i in range(-R,R+1):
            u=(i*c+j*s)/size;v=(-i*s+j*c)/size
            if u<-1.12 or u>1.0:continue
            t=(u+1)/2
            if u<-1:
                w=.018
            else:
                if form==0:w=.46*math.sin(math.pi*t**.85)**.8
                elif form==1:w=(.40*math.sin(math.pi*min(1.0,t*.97+.02)**1.15)**.7)*(1+.30*math.cos(t*math.pi*7.0+.6))
                else:w=.20*math.sin(math.pi*t)**.8
            if abs(v)>w:continue
            iy=int(cy+j)%n;ix=int(cx+i)%n;q=abs(v)/max(w,.01);z=z0+(tx*u+ty*v)*size*.0006+q*fold*.004
            if z<=H[iy,ix]:continue
            H[iy,ix]=z;f=(1.0 if v>0 else -1.0)*fold
            X[iy,ix]=-(tx*c-(ty+f)*s)*.62;Z[iy,ix]=-(tx*s+(ty+f)*c)*.62
            rib=1.0 if abs(v)<.022 else 0.0;vein=1.0 if abs(((u*4.2+abs(v)*3.4)%1.0)-.5)<.07 else 0.0
            T[iy,ix]=tone*(1-.12*q+.16*rib+.07*vein-(.10 if q>.9 else 0.0));U[iy,ix]=kind
@njit(cache=True,fastmath=True)
def twig(H,T,U,X,Z,x,y,ang,length,bend,w,z0,tone,kind):
    n=H.shape[0];steps=int(length*1.5)+1;a=ang
    for i in range(steps+1):
        t=i/steps;a+=bend/steps;x+=math.cos(a)*length/steps;y+=math.sin(a)*length/steps;ww=w*(1-.55*t);k=int(ww+1.5)
        for j in range(-k,k+1):
            q=j/max(ww,.5)
            if abs(q)>1:continue
            ix=int(round(x-math.sin(a)*j))%n;iy=int(round(y+math.cos(a)*j))%n;z=z0+.004*math.sqrt(1-q*q)
            if z>H[iy,ix]:
                H[iy,ix]=z;T[iy,ix]=tone*(.86+.14*math.cos(q*2));U[iy,ix]=kind;X[iy,ix]=-math.sin(a)*q*1.1;Z[iy,ix]=math.cos(a)*q*1.1

def fresh(z=0.0):
    return np.full((S,S),z,np.float32),np.zeros((S,S),np.float32),np.zeros((S,S),np.float32),np.zeros((S,S),np.float32),np.zeros((S,S),np.float32)
def shut(H,px,near,far,k=1.0):
    """how closed in a place is by what stands round it"""
    return np.clip(1-k*np.clip((blur(H,near/px)-H)/near,0,1)*1.1-k*np.clip((blur(H,far/px)-H)/far,0,1)*.9,.25,1.15)

# ---------------------------------------------------------------- the layers
def turf(rng,m):
    """a quiet coat of grass: short strokes combed one way, in drifts that differ a little; the tips lie over the next one's roots. The big light and
    dark masses are not in here (they would repeat): the shader lays them, and takes the strokes only for their ragged edges"""
    px=m/S;H,T,U,X,Z=fresh(-.002);T[:]=.42;U[:]=.42
    comb=.75+.42*spectral(rng,S,3.4,1,3);calm=spectral(rng,S,3.0,1,4)
    for _ in range(2600):
        x,y=rng.random(2)*S;i,j=int(y),int(x);way=comb[i,j]+rng.normal(0,.10);R=rng.uniform(.030,.062)/px;tone=.50+.020*calm[i,j]+rng.normal(0,.026);kind=.42+rng.normal(0,.030);lift=rng.uniform(0,.006)
        for k in range(int(rng.integers(9,17))):
            # a drift: strokes side by side across the way it leans, their roots on a loose line
            u=rng.uniform(-1,1);d=rng.normal(0,.35);bx=x+(-math.sin(way)*u+math.cos(way)*d)*R;by=y+(math.cos(way)*u+math.sin(way)*d)*R
            blade(H,T,U,X,Z,bx,by,way+u*.16+rng.normal(0,.09),rng.uniform(.045,.082)/px,rng.normal(.10,.16),rng.uniform(.0019,.0029)/px,0,.020+lift+rng.uniform(0,.004),tone-.045,tone+.050+rng.normal(0,.014),kind+rng.normal(0,.012),0)
    # a few crisp marks, together in small combs, never alone
    for _ in range(15):
        x,y=rng.random(2)*S;way=comb[int(y),int(x)]+rng.normal(0,.12);light=rng.random()<.62;R=rng.uniform(.03,.07)/px
        for k in range(int(rng.integers(5,10))):
            u=rng.uniform(-1,1);d=rng.normal(0,.5);bx=x+(-math.sin(way)*u+math.cos(way)*d)*R;by=y+(math.cos(way)*u+math.sin(way)*d)*R
            t=.66 if light else .37;blade(H,T,U,X,Z,bx,by,way+u*.2+rng.normal(0,.08),rng.uniform(.05,.10)/px,rng.normal(.1,.2),rng.uniform(.0016,.0024)/px,.02,.036,t-.08,t+rng.normal(0,.02),.52 if light else .34,0)
    X*=.30;Z*=.30
    T*=np.clip(shut(H,px,.006,.020,.35),.86,1.03)
    return H,T,U,X,Z
def stones(rng,H,T,U,X,Z,px,sizes,gather,kind,embed=.45,tone=(.74,.10),rim=.0035,lapped=.92,placed=None):
    placed=[] if placed is None else placed
    for r in sizes:
        for _try in range(24):
            x,y=rng.random(2)*S
            if gather is not None and gather[int(y),int(x)]<rng.normal(.1,.8):continue
            if all(math.hypot((x-a+S/2)%S-S/2,(y-b+S/2)%S-S/2)*px>(r+q)*lapped for a,b,q in placed):break
        else:continue
        placed.append((x,y,r));m=int(rng.integers(5,9));rad=rng.uniform(.74,1.08,m);rad*=1/rad.mean()
        base=float(H[int(y),int(x)])
        pebble(H,T,U,X,Z,x,y,r/px,m,rad,rng.uniform(.45,.72),base-r*embed*.2,r*(1-embed)*rng.uniform(.6,1.0),float(np.clip(rng.normal(*tone),.38,.98)),kind(rng,r),rng.normal(0,.55),rng.normal(0,.55),max(1.2,rim/px*min(1,r/.012)))
    return placed
def power(rng,count,lo,hi,p):
    u=rng.random(count);return np.sort((lo**(1-p)+u*(hi**(1-p)-lo**(1-p)))**(1/(1-p)))[::-1]
def earth(rng,m):
    px=m/S;H,T,U,X,Z=fresh()
    big=spectral(rng,S,3.0,1,9);mid=spectral(rng,S,2.4,6,40);grit=spectral(rng,S,1.0,50,220)
    H+=.0075*big+.0028*mid+.0005*grit
    # trodden plates: the ground breaks into flat pieces with low steps between them
    plate=np.round((big*.9+mid*.45)*1.6)/1.6;H+=.0035*blur(plate,.004/px)
    T[:]=np.clip(.56+.055*big+.045*mid+.028*grit,.3,.85);U[:]=np.clip(.24+.07*spectral(rng,S,2.4,2,20),.04,.44)
    X[:],Z[:]=slope(H,px);X*=1.5;Z*=1.5
    # clods
    for r in power(rng,240,.006,.020,2.2):
        x,y=rng.random(2)*S;n=6;pebble(H,T,U,X,Z,x,y,r/px,n,rng.uniform(.8,1.1,n),.30,float(H[int(y),int(x)])-.001,r*.45,float(np.clip(rng.normal(.60,.05),.4,.8)),float(np.clip(rng.normal(.24,.06),.05,.42)),rng.normal(0,.3),rng.normal(0,.3),1.4)
    gather=spectral(rng,S,2.0,1,7)
    # a stone's kind over .5 is its rank: at rank r it lies where the ground wants at least that many stones
    stones(rng,H,T,U,X,Z,px,power(rng,620,.0035,.034,2.35),gather,lambda g,r:float(.52+.47*g.random()**.8),tone=(.76,.10))
    for _ in range(46):
        x,y=rng.random(2)*S;blade(H,T,U,X,Z,x,y,rng.random()*6.28,rng.uniform(.03,.08)/px,rng.normal(0,.5),.0013/px,.012,.016,.70,.86,.46,0)
    T*=np.clip(shut(H,px,.006,.030,.9),.5,1.08)
    return H,T,U,X,Z
def litter(rng,m):
    px=m/S;H,T,U,X,Z=fresh();big=spectral(rng,S,2.8,1,8);mid=spectral(rng,S,2.0,8,60);H+=.006*big+.002*mid
    T[:]=np.clip(.30+.05*big+.05*mid,.15,.5);U[:]=np.clip(.16+.05*mid,.02,.34);X[:],Z[:]=slope(H,px)
    stones(rng,H,T,U,X,Z,px,power(rng,120,.004,.012,2.2),None,lambda g,r:float(g.uniform(.05,.3)),tone=(.42,.08))
    heap=spectral(rng,S,2.4,1,5)
    for k in range(900):
        for _ in range(9):
            x,y=rng.random(2)*S
            if heap[int(y),int(x)]>rng.normal(-.35,.75):break
        old=k<520;form=int(rng.choice([0,0,1,1,1,2]));size=rng.uniform(.020,.041)*(1 if form else .92)
        tone=np.clip(rng.normal(.46 if old else .68,.09),.25,.95);kind=np.clip(rng.normal(.30,.10),.08,.6) if old else np.clip(rng.choice([rng.normal(.42,.10),rng.normal(.68,.09),rng.normal(.88,.05)],p=[.55,.33,.12]),.1,.98)
        leaf(H,T,U,X,Z,x,y,rng.random()*6.28,size/px,form,.006+k*.00003,float(tone),float(kind),rng.normal(0,.42),rng.normal(0,.42),rng.normal(.22,.16))
    for _ in range(34):
        x,y=rng.random(2)*S;twig(H,T,U,X,Z,x,y,rng.random()*6.28,rng.uniform(.05,.21)/px,rng.normal(0,.6),rng.uniform(.0016,.0040)/px,.020,float(rng.uniform(.38,.62)),float(rng.uniform(.10,.26)))
    T*=np.clip(shut(H,px,.006,.026,1.0),.4,1.08)
    return H,T,U,X,Z
def gravel(rng,m):
    px=m/S;H,T,U,X,Z=fresh();big=spectral(rng,S,2.6,1,8);fine=spectral(rng,S,1.0,40,200);H+=.005*big+.0006*fine
    T[:]=np.clip(.36+.04*big+.03*fine,.2,.55);U[:]=np.clip(.20+.05*big,.05,.4);X[:],Z[:]=slope(H,px)
    gather=spectral(rng,S,2.2,1,4)+.9
    placed=stones(rng,H,T,U,X,Z,px,power(rng,1500,.006,.040,1.9),gather,lambda g,r:float(np.clip(g.normal(.62,.17),.3,.98)),embed=.35,tone=(.68,.13),rim=.004,lapped=.86)
    T*=np.clip(shut(H,px,.006,.022,1.1),.35,1.08)
    return H,T,U,X,Z
@njit(cache=True,fastmath=True)
def planes(n,px,sx,sy,base,gx,gy,size,sharp,tone,wx,wy):
    """broken faces: every one a plane of its own, cornered like a cobweb and never square; where two meet they are worn into each other"""
    H=np.zeros((n,n),np.float32);G=np.zeros((n,n),np.float32);T=np.zeros((n,n),np.float32);m=len(sx);d=np.zeros(m);h=np.zeros(m)
    for y in range(n):
        for x in range(n):
            u=x+wx[y,x];v=y+wy[y,x];near=1e9;k=0
            for i in range(m):
                dx=((u-sx[i]+n*1.5)%n-n*.5)*px;dy=((v-sy[i]+n*1.5)%n-n*.5)*px;d[i]=(dx*dx+dy*dy)*size[i];h[i]=base[i]+gx[i]*dx+gy[i]*dy
                if d[i]<near:near=d[i];k=i
            w=0.0;a=0.0;t=0.0;second=1e9
            for i in range(m):
                if i!=k and d[i]<second:second=d[i]
                q=(near-d[i])/sharp
                if q>-7:e=math.exp(q);w+=e;a+=e*h[i];t+=e*tone[i]
            H[y,x]=a/w;T[y,x]=t/w;G[y,x]=second-near
    return H,T,G
@njit(cache=True,fastmath=True)
def crackline(C,x,y,ang,steps,w,turn,seed):
    """a crack: it runs on, wavers, thins out"""
    n=C.shape[0];np.random.seed(seed);a=ang
    for i in range(steps):
        a+=np.random.normal(0,turn);a+=(ang-a)*.05;x+=math.cos(a);y+=math.sin(a);ww=w*(1-(i/steps)**2);k=int(ww+1.5)
        for j in range(-k,k+1):
            for q in range(-k,k+1):
                d=math.hypot(j,q)
                if d>ww+.7:continue
                iy=int(y+j)%n;ix=int(x+q)%n;v=min(1.0,ww+.7-d)
                if v>C[iy,ix]:C[iy,ix]=v
    return x,y,a
def rock(rng,m):
    """weathered stone (v is up): two or three big faces a metre with worn edges, thin beds that lean and swell, cracks that run on and fork, lichen in small groups"""
    px=m/S;n=S;w1=spectral(rng,n,3.2,1,5);w1b=spectral(rng,n,3.2,1,5);w2=spectral(rng,n,2.6,4,30);w2b=spectral(rng,n,2.6,4,30);w3=spectral(rng,n,1.7,30,160)
    def faces(count,out,lean,edge,warp,shade):
        sx=rng.random(count)*n;sy=rng.random(count)*n;apart=.80*m/math.sqrt(count)
        for _ in range(16):
            dx=(sx[:,None]-sx[None]+n*1.5)%n-n*.5;dy=(sy[:,None]-sy[None]+n*1.5)%n-n*.5;d=np.hypot(dx,dy)*px+np.eye(count)*9;f=np.clip(apart-d,0,None)/np.maximum(d,.02)*.22;sx=(sx+(dx*f).sum(1))%n;sy=(sy+(dy*f).sum(1))%n
        return planes(n,px,sx,sy,rng.normal(0,out,count),rng.normal(0,lean,count),rng.normal(-lean*.25,lean,count),rng.uniform(.6,1.7,count),edge,rng.normal(0,shade,count),(w1*warp/px+w2*warp*.30/px).astype(np.float64),(w1b*warp/px+w2b*warp*.30/px).astype(np.float64))
    A,ta,ga=faces(44,.010,.165,.012,.060,.030);B,tb,gb=faces(260,.0032,.15,.0030,.022,.014)
    H=A+.75*B
    # beds: they lean seven degrees, swell and die out
    yy,xx=np.mgrid[0:n,0:n].astype(np.float32)/n;bed=yy*8+xx*1+.62*w1+.14*w2;f=bed-np.floor(bed);seen=np.clip(.35+.75*spectral(rng,n,3.0,1,4),0,1);H+=.0070*seen*np.where(f<.10,f/.10,1-(f-.10)/.90)
    line=seen*np.exp(-((f-.02)/.035)**2)
    C=np.zeros((n,n),np.float32)
    for k in range(9):
        a=rng.choice([1.35,1.75,-1.4,.55,2.5])+rng.normal(0,.25);L=int(rng.uniform(.45,1.25)/px);w=rng.uniform(1.0,2.1);x,y=rng.random(2)*n;ex,ey,ea=crackline(C,x,y,a,L,w,.11,int(rng.integers(1<<30)))
        for _ in range(int(rng.integers(1,4))):# it forks
            t=rng.uniform(.25,.8);crackline(C,(x+math.cos(a)*L*t)%n,(y+math.sin(a)*L*t)%n,a+rng.choice([-1,1])*rng.uniform(.5,1.0),int(L*rng.uniform(.25,.55)),w*.62,.13,int(rng.integers(1<<30)))
    soft=blur(C,1.1);H-=.010*soft;H+=.0022*w2+.0008*w3
    gx,gz=slope(blur(H,2.2),px);X=np.clip(gx,-1.3,1.3)*.86;Z=np.clip(gz,-1.3,1.3)*.86
    out=H-blur(H,.014/px);wide=H-blur(H,.06/px)
    T=.60+ta+tb+.016*w1+.020*w2+.016*w3+np.clip(out/.0032,-1,1)*.060+np.clip(wide/.012,-1,1)*.050-.24*soft-.07*line
    U=np.zeros((n,n),np.float32)+.06
    for g in range(9):# lichen: a few near each other, one big, the rest small
        gx_,gy_=rng.random(2)*n
        for k in range(int(rng.integers(4,11))):
            r=(.040 if k==0 else rng.uniform(.007,.020))*rng.uniform(.8,1.2);cx=gx_+rng.normal(0,.075)/px;cy=gy_+rng.normal(0,.075)/px;R=int(r/px*1.5)+2;jj,ii=np.mgrid[-R:R+1,-R:R+1];ix=(int(cx)+ii)%n;iy=(int(cy)+jj)%n
            d=np.hypot(ii,jj)*px/r+.24*w2[iy,ix]+.12*w3[iy,ix];ring=np.clip((1-d)*6,0,1)*np.clip(.70+.30*d,0,1)*(soft[iy,ix]<.3);U[iy,ix]=np.maximum(U[iy,ix],ring*rng.uniform(.6,.95));T[iy,ix]+=.045*ring
    return H.astype(np.float32),np.clip(T,.08,1).astype(np.float32),U,X.astype(np.float32),Z.astype(np.float32)
PAINT={'turf':turf,'earth':earth,'litter':litter,'gravel':gravel,'rock':rock}

def noise(n=256):
    """R,G two smooth fields (patches of meters, and their finer break-up), B,A the slope of low hummocks half a metre to two metres wide"""
    g=np.random.default_rng(77);a=spectral(g,n,2.7,2,40);b=spectral(g,n,1.7,7,90);c=spectral(g,n,3.2,6,34);sx=(np.roll(c,1,1)-np.roll(c,-1,1));sz=(np.roll(c,1,0)-np.roll(c,-1,0));k=np.std(sx)*3.2
    to=lambda v:np.clip(np.rint(255*v),0,255).astype(np.uint8);even=lambda v:(np.argsort(np.argsort(v.ravel())).reshape(n,n)+.5)/(n*n)
    return np.stack([to(.5+a/6.2),to(even(b)),to(.5+sx/k*.5),to(.5+sz/k*.5)],-1)
def pack(H,T,U,X,Z):
    """half size: the four texels are averaged, slopes too, so what is finer than a texel lies flat by itself"""
    half=lambda a:a.reshape(S//2,2,S//2,2).mean((1,3));L=np.sqrt(1+X*X+Z*Z);to=lambda v:np.clip(np.rint(255*v),0,255).astype(np.uint8)
    # kinds are not averaged (a stone's rank is a number): of the four the highest texel says it
    h=H.reshape(S//2,2,S//2,2).transpose(0,2,1,3).reshape(S//2,S//2,4);u=U.reshape(S//2,2,S//2,2).transpose(0,2,1,3).reshape(S//2,S//2,4);k=np.take_along_axis(u,h.argmax(-1)[...,None],-1)[...,0]
    return np.stack([to(half(T)),to(k),to(.5+.5*half(X/L)),to(.5+.5*half(Z/L))],-1)
if __name__=='__main__':
    out=sys.argv[1];os.makedirs(out,exist_ok=True);want=sys.argv[2:] or LAYERS+['noise']
    from PIL import Image
    for name in want:
        if name=='noise':a=noise()
        else:a=pack(*[np.ascontiguousarray(v) for v in PAINT[name](np.random.default_rng(4100+LAYERS.index(name)),METRES[name])])
        np.save(f'{out}/{name}.npy',a);print(name,a.shape,'tone %.3f kind %.3f slope %.3f'%(a[...,0].mean()/255,a[...,1].mean()/255,np.abs(a[...,2:]/127.5-1).mean()))
