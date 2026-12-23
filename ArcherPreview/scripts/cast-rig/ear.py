# ear.py : her ear, a modelled one: rim, hollow, lobe. The same form serves both sides, and the painter knows its lines.
import numpy as np
from scipy.interpolate import CubicSpline
# outline seen from the side: [back, up] in millimetres from the middle, from the front top round the back to the lobe
OUT=np.array([[-9.5,12],[-6,21],[1,26.5],[8,25],[12.5,17],[13.5,7],[11,-4],[6.5,-15],[1.5,-24],[-4.5,-27],[-8.5,-22],[-9.5,-12],[-10.5,0]],float)
C0=np.array([1.5,2.])                                                # what the rings close on
MID=np.array([.0675,1.4725,.0005]);LEAN=.60;TIP=np.radians(9)        # x out, y up, z ahead; how far the back edge stands off
_t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.vstack([OUT,OUT[:1]]),axis=0),axis=1))];_cs=CubicSpline(_t,np.vstack([OUT,OUT[:1]]),bc_type='periodic')
S=1.
def setup(mid,scale=1.,lean=.6,line=None,holl=None):
    global MID,S,LEAN,LINE,HOLL
    MID=np.array(mid,float);S=scale;LEAN=lean
    if line is not None:LINE=np.asarray(line,float)
    if holl is not None:HOLL=np.asarray(holl,float)
def ring(n):return _cs(np.linspace(0,_t[-1],n+1)[:-1])
_R=ring(720);_a=np.arctan2(_R[:,1]-C0[1],_R[:,0]-C0[0]);_o=np.argsort(_a);_a,_r=_a[_o],np.linalg.norm(_R-C0,axis=1)[_o]
def polar(b,u):
    # share of the way from the middle to the outline, and the angle
    d=np.stack([b,u],-1)-C0;a=np.arctan2(d[...,1],d[...,0]);return np.linalg.norm(d,axis=-1)/np.interp(a,np.r_[_a-2*np.pi,_a,_a+2*np.pi],np.r_[_r,_r,_r]),a
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def height(s,b,u):
    # out from the ear's own plane, millimetres: hollow, fold, rim
    lobe=ss(-14,-20,u);h=-3.4*(1-ss(.30,.62,s))*(1-lobe)+1.5*np.exp(-((s-.62)/.10)**2)*(1-lobe)*ss(-12,4,u)-.9*np.exp(-((s-.76)/.07)**2)*(1-lobe)+2.0*np.exp(-((s-.91)/.085)**2)-1.6*ss(.95,1.,s);return h+1.2*lobe*(1-s*s)
def place(b,u,h):
    return np.stack([MID[0]*1000+S*(LEAN*(b+10)*ss(-13,2,b)+h),MID[1]*1000+S*u,MID[2]*1000-S*b],-1)/1000
def mesh(nu=30,front=(0.,.28,.50,.62,.72,.80,.88,.94,1.),back=(.93,.72,.40)):
    O=ring(nu);V=[place(*C0,height(np.zeros(1),*[np.array([c]) for c in C0]))[0]] if False else [];rows=[]
    for s in front:q=C0+(O-C0)*s;rows.append(place(q[:,0],q[:,1],height(np.full(nu,s),q[:,0],q[:,1])))
    for s in back:q=C0+(O-C0)*s;rows.append(place(q[:,0],q[:,1],-3.6-1.4*(1-s)*np.ones(nu)))
    V=np.vstack(rows);F=[]
    for r in range(len(rows)-1):
        for k in range(nu):a,b_,c,d=r*nu+k,r*nu+(k+1)%nu,(r+1)*nu+k,(r+1)*nu+(k+1)%nu;F+=[[a,c,b_],[b_,c,d]] if r else [[a,c,d]]
    F=np.array(F);n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);fr=F.max(1)<len(front)*nu
    if n[fr][:,0].sum()<0:F=F[:,::-1]
    return V,F
def both():
    V,F=mesh();return np.vstack([V,V*[-1,1,1]]),np.vstack([F,F[:,::-1]+len(V)])
LINE=np.array([92,86,142.]);HOLL=np.array([150,163,207.])           # BGR: the sheet's line and its shade in the ear
def paint(p,n,tone):
    b=-(p[:,2]-MID[2])*1000/S;u=(p[:,1]-MID[1])*1000/S;s,a=polar(b,u);col=np.tile(np.asarray(tone,float),(len(p),1));mix=lambda w,c:col*(1-w[:,None])+np.asarray(c)*w[:,None]
    lobe=ss(-13,-19,u);out=ss(-.1,.25,n[:,0]*np.sign(p[:,0]))
    col=mix(.85*ss(.66,.42,s)*(1-lobe)*out,HOLL);col=mix(.30*np.exp(-((s-.77)/.06)**2)*(1-lobe)*out,HOLL)
    ln=lambda d,w:np.exp(-(d/w)**2)
    # the inner edge of the rim, from the front top round the back; the fold before the hollow; the notch over the lobe
    rim=ln((s-.80)*18,.62)*ss(-17,-8,u);col=mix(.80*rim*out,LINE)
    def curve(P_,w):
        P_=np.array(P_,float);q=np.stack([b,u],-1);d=np.full(len(b),1e9)
        for i in range(len(P_)-1):
            e=P_[i+1]-P_[i];t=np.clip(((q-P_[i])@e)/(e@e),0,1);d=np.minimum(d,np.linalg.norm(q-P_[i]-t[:,None]*e,axis=1))
        return ln(d,w)
    col=mix(.85*curve([(1.5,12),(-.5,5),(-1.5,-1),(-4.5,-6)],.55)*out,LINE);col=mix(.75*curve([(-7,-8.5),(-3,-9.5),(2.5,-7),(6,-2)],.50)*out,LINE)
    col=mix(.55*(1-out),HOLL*.92);col=mix(.55*ss(.965,1.,s),LINE);return col
if __name__=='__main__':
    import cv2
    V,F=both();print(len(V),len(F),V.min(0).round(4),V.max(0).round(4))
    k=9000
    def view(ax):
        rng=np.random.RandomState(0);tr=V[F];nn=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]);vn=np.zeros_like(V);[np.add.at(vn,F[:,q],nn) for q in range(3)];vn/=np.linalg.norm(vn,axis=1,keepdims=True)
        i=rng.randint(len(F),size=900000);r=rng.rand(len(i),2);f=r.sum(1)>1;r[f]=1-r[f];w=np.c_[1-r.sum(1),r][...,None];p=(tr[i]*w).sum(1);n=(vn[F[i]]*w).sum(1);c=paint(p,n,[200,212,247]);g=p[:,0]>0
        if ax=='side':x,y,d=(.02-p[:,2])*k,(1.505-p[:,1])*k,p[:,0]
        elif ax=='front':x,y,d=(p[:,0]-.05)*k,(1.505-p[:,1])*k,p[:,2]
        else:t=np.radians(35);x,y,d=(p[:,0]*np.cos(t)-p[:,2]*np.sin(t)-.03)*k,(1.505-p[:,1])*k,p[:,0]*np.sin(t)+p[:,2]*np.cos(t)
        im=np.full((620,400,3),235,'u1');x,y=x.astype(int),y.astype(int);ok=g&(x>=0)&(x<400)&(y>=0)&(y<620);o=np.argsort(d[ok]);im[y[ok][o],x[ok][o]]=(c*(.86+.14*np.clip(n@np.array([.6,.4,.6]),-1,1))[:,None]).clip(0,255)[ok][o];return im
    cv2.imwrite('/tmp/ear.png',np.hstack([view('side'),view('45'),view('front')]))
