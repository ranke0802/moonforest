# depth.py : how deep a head is, and how full behind: from the raster of its side and three-quarter outlines; loose strands thinner than 12 mm do not count
from prof import *
from people import P as PE
HD=dict(  # eye, chin, crown (without bun and spikes), forehead (skin between the eyes, z), ear (its middle, z)
 jena=(1.673,1.5585,1.848,.180,.064),elena=(1.476,1.394,1.640,.107,.012),rika=(.846,.790,.962,.112,.060),milona=(1.6185,1.5055,1.797,.118,.020),elder=(1.621,1.5013,1.790,.1444,.012),chief=(1.688,1.5685,1.822,.0986,.000),halian=(1.660,1.5527,1.806,.100,.002),valtan=(1.303,1.187,1.443,.0986,-.008))
def cut(x,t):y=M_();y.__dict__.update(x.__dict__);y.F=x.F[t];return y
def nobow(x):
    c=samp(x.tex,x.U[x.F].mean(1)).astype(float);k=(c[:,0]>c[:,1]-14)&(x.P[x.F].mean(1)[:,1]<1.66);k=cv2.dilate(k.astype('u1')[None],np.ones((1,1)))[0]>0
    from thinlib import grow
    return cut(x,~grow(x.P,x.F,k,2))
def jena(s,tex,after=True):
    x=stage(s,tex)
    if s.startswith('j'):
        rb=pickle.load(open('w/herbalist-rb.pkl','rb'))['tail'];pl=pickle.load(open('w/herbalist-plait.pkl','rb'));n=len(x.P)-(len(rb['P']) if s!='jht20000' else 0)-len(pl['P']);x=cut(x,(x.F<n).all(1))
    return nobow(x)
def outline(o,yaw,axis,top,n=1000,span=.5):
    k=n/span;R=rot(yaw);m=np.zeros((n,n),'u1')
    for x in o:X=(x.P-np.array([axis[0],top,axis[1]]))@R.T;Q=ras(np.stack([X[:,0]*k+n/2,60-X[:,1]*k,X[:,2]*k],1),x.F,n,n)[1];m|=(Q>=0).astype('u1')
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(25,25)));out=np.full(n,np.nan);r=np.flatnonzero(m.any(1));out[r]=[(np.flatnonzero(m[i])[-1]-n/2)/k if yaw>0 else (n/2-np.flatnonzero(m[i])[0])/k for i in r];return lambda y:out[np.clip(np.round(60+(top-np.asarray(y))*k).astype(int),0,n-1)],m
HS=(.30,.40,.50,.60,.70,.80)
def measure(name,o,key):
    e,c,t,f,a=HD[key];H=t-c;s,_=outline(o,90,(0,a),t);ys=c+np.array(HS)*H;b=s(ys);row=[(f-a+np.nanmax(b[1:]))/H,np.nanmax(b[1:])/H,(f-a)/H];l,_=outline(o,45,(0,a),t);r,_=outline(o,-45,(0,a),t);return H,row,b/H,l(ys)/H,r(ys)/H
def show(L):
    print('%-14s %6s %6s %6s | side: back of hair from the ear, by height %s | three-quarter left | right'%('','depth','ear-bk','f-ear',HS))
    for n,o,k in L:H,r,b,l,q=measure(n,o,k);print('%-14s %6.3f %6.3f %6.3f |'%(n,*r),b.round(2),'|',l.round(2),'|',q.round(2),' H %.3f'%H)
if __name__=='__main__':
    p=PE['herbalist'];rk=[x for i,x in enumerate(rika()) if i in(16,17,20,21,22,23,24,25)]
    show([('Jena raw',[nobow(raw('herbalist',p['S'],p['at']))],'jena'),('Jena gathered',[nobow(stage('full','head'))],'jena'),('Jena now',[jena('j4','j4')],'jena'),('Elena',[G('elena')],'elena'),('Rika',rk,'rika'),('Milona',[G('innkeeper')],'milona'),('Grandmother',[G('elder')],'elder'),('Chief',[G('chief')],'chief'),('Halian',[G('halian')],'halian'),('Baltan',[G('valtan')],'valtan')])
