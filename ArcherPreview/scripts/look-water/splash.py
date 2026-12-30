# python3 scripts/look-water/splash.py : the splash of one step (look/water-splash.js) drawn on the processor with the same triangles and formulas, to find its shape in seconds. Rows: kinds of step, columns: moments. Writes splash.png beside where it is started.
import numpy as np,sys
from PIL import Image,ImageDraw
W,H,Q=300,230,2
def fr(x):return x-np.floor(x)
def h1(k):return float(fr(np.sin(k*127.1+3.7)*43758.5453))
def sm(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t):return a+(b-a)*t
rng=np.random.default_rng(5);N=128;ns=np.zeros((N,N))
for f,a in ((5,.5),(11,.32),(23,.18)):
    g=rng.random((f,f));y,x=np.mgrid[0:N,0:N]/N*f;ix,iy=x.astype(int),y.astype(int);u,v=x-ix,y-iy;u,v=u*u*(3-2*u),v*v*(3-2*v);ns+=a*((g[iy%f,ix%f]*(1-u)+g[iy%f,(ix+1)%f]*u)*(1-v)+(g[(iy+1)%f,ix%f]*(1-u)+g[(iy+1)%f,(ix+1)%f]*u)*v)
ns=(ns-ns.min())/(ns.max()-ns.min())
def noise(u,v):return ns[(np.mod(v,1)*N).astype(int)%N,(np.mod(u,1)*N).astype(int)%N]
TILT=np.radians(17);LIGHT=np.array([.95,.98,.97]);SHADE=np.array([.68,.845,.83])
class Pic:
    def __init__(s,S,bg=True):
        s.S=S*Q;y=np.linspace(0,1,H*Q)[:,None,None];s.img=np.broadcast_to(mix(np.array([.36,.50,.48]),np.array([.17,.33,.32]),sm(.3,1,y)),(H*Q,W*Q,3)).copy()
    def at(s,p):return np.array([W*Q*.36+p[0]*s.S,H*Q*.80-(p[1]*np.cos(TILT)-p[2]*np.sin(TILT))*s.S])
    def tri(s,P,A,frag):
        P=np.array(P);A=np.array(A,float);x0,y0=np.floor(P.min(0)).astype(int);x1,y1=np.ceil(P.max(0)).astype(int);x0,y0=max(0,x0),max(0,y0);x1,y1=min(W*Q-1,x1),min(H*Q-1,y1)
        if x1<x0 or y1<y0:return
        d=(P[1,1]-P[2,1])*(P[0,0]-P[2,0])+(P[2,0]-P[1,0])*(P[0,1]-P[2,1])
        if abs(d)<1e-6:return
        Y,X=np.mgrid[y0:y1+1,x0:x1+1]+.5;a=((P[1,1]-P[2,1])*(X-P[2,0])+(P[2,0]-P[1,0])*(Y-P[2,1]))/d;b=((P[2,1]-P[0,1])*(X-P[2,0])+(P[0,0]-P[2,0])*(Y-P[2,1]))/d;c=1-a-b;ok=(a>=0)&(b>=0)&(c>=0)
        if not ok.any():return
        att=a[...,None]*A[0]+b[...,None]*A[1]+c[...,None]*A[2];col,al=frag(att);al=np.where(ok,al,0)[...,None];s.img[y0:y1+1,x0:x1+1]=s.img[y0:y1+1,x0:x1+1]*(1-al)+col*al
    def out(s):return Image.fromarray((np.clip(s.img,0,1)*255).astype('uint8')).resize((W,H),Image.LANCZOS)
SHEETS,THREADS,LUMPS,DROPS,SEG=5,9,12,24,7;G=8.8
def tone(c):return mix(SHADE,LIGHT,c[...,None])
def step(P,t,s,kind,run,slot=1,girth=0.):
    v=abs(run);r_=min(1,v/2.6);carry=min(v,5.)*mix(.30,.44,sm(1.8,3.2,v));big=2.4 if kind==2 else 1.;slow=1.75 if kind==2 else 1.;jobs=[];px=1/P.S
    def hs(j,k):return h1(slot*13.7+j*1.73+k*9.13)
    for j in range(SHEETS+THREADS):
        sheet=j<SHEETS;i=j if sheet else j-SHEETS;n=SHEETS if sheet else THREADS;r1,r2,r3,r4=(hs(j,k) for k in range(4))
        if kind==3 and (sheet and i>1 or not sheet and i>2):continue
        if kind==1 and (sheet and i>2 or not sheet and i>3):continue
        if kind==0 and (i+.5)/n>.35+.80*s:continue
        # which way: running throws it ahead and to both sides, hardly back
        q=((i+.15+.7*r1)/n*2-1)*np.pi*mix(1.,.70,r_ if kind in(0,3) else 0.);o=np.array([np.cos(q),np.sin(q)]);ahead=o[0]*r_
        e=mix(.55,1.05,r2) if sheet else mix(.62,1.38,r2);fast=(.46+1.55*s)*(.70+.40*r3 if sheet else .55+.70*r3)*(1.50 if kind==2 else 1)*(.62 if kind==3 else 1)*(1+.22*ahead);te=mix(.050,.080,r4)*slow if sheet else mix(.030,.062,r4)*(1.2 if kind==2 else 1);t0=.040*r2*slow
        if kind==1:q=(r1-.5)*1.5;o=np.array([np.cos(q),np.sin(q)]);e=mix(.70,1.25,r2);fast=(.60+.95*s)*(.6+.6*r3);te=.085
        d=t-t0
        if d<=0:continue
        u=np.array([o[0]*np.cos(e)*fast+carry*(1.3 if kind==1 else 1),np.sin(e)*fast,o[1]*np.cos(e)*fast]);along=(r4-.5)*.11*min(1,v/2);start=np.array([o[0]*(girth+.020+.018*s)*big+along,0,o[1]*(girth+.020+.018*s)*big]);life=(.24+.10*r3)*slow if sheet else (.32+.12*r3)*(1.35 if kind==2 else 1)
        if d>life:continue
        half=(.017+.016*r3+.010*s)*big if sheet else (.0052+.0070*r3*r3+.0030*s)*(1.7 if kind==2 else 1);pts=[]
        for k in range(SEG+1):
            a=k/SEG;age=max(0.,d-te*(1-a));w=u*(.70+.30*a);p=start+np.array([w[0]*age,max(-.02,w[1]*age-G/2*age*age),w[2]*age]);m=np.array([w[0],w[1]-G*age,w[2]]);pts.append((p,m,a))
        sc=[P.at(p) for p,_,_ in pts];dirs=[]
        for k in range(SEG+1):
            f=sc[min(SEG,k+1)]-sc[max(0,k-1)];l=np.hypot(*f);dirs.append(np.array([-f[1],f[0]])/l if l>1e-3 else np.array([1.,0.]))
        L=sum(np.hypot(*(sc[k+1]-sc[k])) for k in range(SEG))/P.S;sd=r1*7.3+r2*3.1;brk=d/life;ratio=max(L,.004)/max(half,.001)
        if sheet:
            def frag(att,sd=sd,brk=brk,ratio=ratio,half=half):
                u_,a,hy=att[...,0],att[...,1],att[...,2];n1=noise(u_*.16+sd,a*ratio*.055+sd*.7);n2=noise(u_*.34+sd*1.7,a*ratio*.13+sd*.3)
                # broad below, its upper edge ragged and rounded; it tears into rags as it thins
                w=sm(0.,.22,a+.12)*np.sqrt(np.clip(1-np.clip((a-.45)/.55,0,1)**2,0,1));d_=w-np.abs(u_)*(1.05)-(n1-.38)*(.5+.9*a)-np.clip(brk-.30,0,1)*(.55+1.9*(n2-.25));al=sm(0,.10+px/half*1.5,d_);milk=sm(-.05,.55,a+(n2-.5)*.7);return tone(sm(-.05,.05,(a-.40)+(n1-.5)*.9-u_*.30)),al*mix(.30,.90,milk)*sm(0,.012,hy)
        else:
            def frag(att,sd=sd,brk=brk,ratio=ratio,half=half):
                u_,a,hy=att[...,0],att[...,1],att[...,2];n1=noise(sd,a*min(ratio,60.)*.030+sd*.7)
                # a round head, a thin tail; later only what the noise leaves of it: two or three drops of different size
                cap=np.sqrt(np.clip(1-np.clip((a-(1-1/ratio))*ratio,0,1)**2,0,1)) if ratio>1 else np.sqrt(np.clip(1-(2*a-1)**2,0,1));w=mix(.30,1.,a**1.8)*cap*(.80+.45*n1);w=w-sm(.35,1.,brk)*(1-.55*sm(.80,.95,a))*(1.45-1.75*n1);al=sm(0,.12+px/half*1.5,w-np.abs(u_));return tone(sm(-.12,.12,.12-u_*.8+(a-.6)*.5)),al*.95*sm(0,.008,hy)
        for k in range(SEG):
            A=[sc[k]-dirs[k]*half*P.S,sc[k]+dirs[k]*half*P.S,sc[k+1]-dirs[k+1]*half*P.S,sc[k+1]+dirs[k+1]*half*P.S];V=[(-1,pts[k][2],pts[k][0][1]),(1,pts[k][2],pts[k][0][1]),(-1,pts[k+1][2],pts[k+1][0][1]),(1,pts[k+1][2],pts[k+1][0][1])]
            jobs.append((start[2]+pts[k][0][2]*.5+(0 if sheet else .001),[(A[0],A[1],A[3]),(A[0],A[3],A[2])],[(V[0],V[1],V[3]),(V[0],V[3],V[2])],frag))
    def square(p,rx,ry,frag,z=0):
        c=P.at(p);A=[c+np.array([-rx,ry])*P.S,c+np.array([rx,ry])*P.S,c+np.array([-rx,-ry])*P.S,c+np.array([rx,-ry])*P.S];V=[(-1,-1,0),(1,-1,0),(-1,1,0),(1,1,0)];jobs.append((p[2]+z,[(A[0],A[1],A[3]),(A[0],A[3],A[2])],[(V[0],V[1],V[3]),(V[0],V[3],V[2])],frag))
    # ---- the collar: low white water pushed up round the foot, one uneven rim
    for j in range(LUMPS):
        r1,r2,r3=hs(j,20),hs(j,21),hs(j,22)
        if kind==1 or kind==3 and j%2:continue
        q=(j+.9*r1)/LUMPS*2*np.pi;ahead=np.cos(q)*r_;life=mix(.15,.25,r2)*slow;a=(t-.02*r3)/life
        if a<0 or a>=1:continue
        tall=(.010+.072*s*(.25+r3))*(1+.8*ahead)*big*(.6 if kind==3 else 1);y=tall*(4*a*(1-a))**.8;rb=(girth+(.024+.030*s)*(.75+.6*r2)+(.13+.38*s)*t/slow)*big;r=(.013+.016*r1+.010*s)*big*(1-a**3)*(.75 if kind==3 else 1);sd=r1*5.1+r3
        def frag(att,sd=sd,a=a,r=r):
            x,y_=att[...,0],att[...,1];n1=noise(x*.13+sd,y_*.13+sd*.6);l=np.sqrt(x*x+y_*y_)+(n1-.5)*.75;al=sm(0,.12+px/r*1.5,.92-l-.5*sm(.55,1,a)*n1);return tone(sm(-.06,.06,y_*.55+.10+(n1-.5)*.8)),al*.93
        square(np.array([np.cos(q)*rb+carry*.45*t,y+r*.12,np.sin(q)*rb]),r*1.25,r*.80,frag,z=.002)
    for j in range(DROPS):
        r1,r2,r3=hs(j,30),hs(j,31),hs(j,32);many={0:.12+.95*s,1:.45*s+.05,2:1.,3:.05+.40*s}[kind]
        if (j+.5)/DROPS>many:continue
        q=(r1*2-1)*np.pi*mix(1.,.72,r_ if kind in(0,3) else 0);e=mix(.45,1.40,r2);fast=(.52+1.95*s)*(.40+.85*r3)*(1.5 if kind==2 else 1.)
        if kind==1:q=(r1-.5)*2.;fast=.5+1.0*s*r3
        u=np.array([np.cos(q)*np.cos(e)*fast+carry*.9,np.sin(e)*fast,np.sin(q)*np.cos(e)*fast]);d=t-.05*r2-(.08*r3 if kind==1 else 0);fly=2*u[1]/G
        if d<0 or d>fly:continue
        p=np.array([np.cos(q)*(girth+.03)*big+u[0]*d+(r2-.5)*.09,u[1]*d-G/2*d*d+(.05*r3 if kind==1 else 0),np.sin(q)*(girth+.03)*big+u[2]*d]);r=(.0034+.0105*r1**4+.0025*s*r2)*(1.6 if kind==2 else 1.)
        def frag(att,r=r):x,y_=att[...,0],att[...,1];l=np.sqrt(x*x+y_*y_);return tone(sm(-.15,.15,y_*.7-x*.45+.2)),sm(0,.10+px/r*1.5,1-l)*.96
        square(p,r,r*1.12,frag)
    for _,T,A,f in sorted(jobs,key=lambda o:o[0]):
        for a,b in zip(T,A):P.tri(a,b,f)
rows=[('run (in)',.92,0,3.6,400),('run, another foot',.86,0,3.6,400),('run, size on the phone',.92,0,3.6,190),('walk (in)',.32,0,1.2,400),('walk (under water)',.32,3,1.2,400),('out',.55,1,2.8,400),('roll, landing',1.15,2,2.6,200)];times=[.03,.07,.12,.18,.25,.34]
if __name__=='__main__':
    im=Image.new('RGB',(W*len(times),H*len(rows)))
    for r,(name,s,kind,run,S) in enumerate(rows):
        for c,t in enumerate(times):P=Pic(S);step(P,t*(1.75 if kind==2 else 1),s,kind,run,slot=[1,5,1,3,4,6,2][r]);im.paste(P.out(),(c*W,r*H))
        ImageDraw.Draw(im).text((6,r*H+4),name,fill=(255,235,160))
    im.save('splash.png');print(im.size)
