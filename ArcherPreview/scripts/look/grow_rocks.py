# The great rocks of the new look (L1, 2026-12-30): grown from numbers, nothing taken from anywhere. What they follow was looked up in photographs of tors and crags (look-lab/photos/SOURCES.md): ONE mass, split by a few deep
# clefts from top to bottom into leaning buttresses of unequal height; thin partings that bend, run through several faces and die out; blocks that have broken off along them and left ledges of different depth; grass and ferns on
# them, fallen blocks at the foot. A form is a field of distances (how far a point is from the surface), its surface taken out as a fine net (marching cubes), then thinned to three degrees of fineness (thin_rocks.mjs) and given its
# light: normals that keep a face one face, how open a point is to the sky, tufts on the ledges.
#   python3 grow_rocks.py ../../src/v03/look/files/ground-rocks.bin [tor,wall,beds]
import sys,json,subprocess,os
import numpy as np, numba as nb
from skimage.measure import marching_cubes
from scipy.ndimage import distance_transform_edt,gaussian_filter,map_coordinates
HERE=os.path.dirname(os.path.abspath(__file__))
# the box a form fills, metres (the old jagged outcrop at the size of a great rock); the file holds it as x,z -.5 .. .5, y 0 .. 1
W,H,D=13.7,13.0,10.0
@nb.njit(cache=True)
def h3(x,y,z,s):
    n=(x*374761393+y*668265263+z*2147483647+s*1274126177)&0xffffffff
    n=((n^(n>>13))*1274126177)&0xffffffff;n=((n^(n>>15))*668265263)&0xffffffff
    return ((n^(n>>16))&0xffffff)/16777216.0
@nb.njit(cache=True)
def noise(x,y,z,s):
    xi=int(np.floor(x));yi=int(np.floor(y));zi=int(np.floor(z));fx=x-xi;fy=y-yi;fz=z-zi
    fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);v=0.0
    for a in range(2):
        for b in range(2):
            for c in range(2):
                v+=h3(xi+a,yi+b,zi+c,s)*(fx if a else 1-fx)*(fy if b else 1-fy)*(fz if c else 1-fz)
    return v*2-1
@nb.njit(cache=True)
def chipped(x,y,z,s):
    # flat chips: every cell of an uneven lattice is a plane of its own slant; where two meet runs a small step
    xi=int(np.floor(x));yi=int(np.floor(y));zi=int(np.floor(z));best=9.0;v=0.0
    for a in range(-1,2):
        for b in range(-1,2):
            for c in range(-1,2):
                i=xi+a;j=yi+b;k=zi+c;dx=x-(i+.15+.7*h3(i,j,k,s));dy=y-(j+.15+.7*h3(i,j,k,s+1));dz=z-(k+.15+.7*h3(i,j,k,s+2));q=dx*dx+dy*dy+dz*dz
                if q<best:best=q;v=dx*(h3(i,j,k,s+3)-.5)+dy*(h3(i,j,k,s+4)-.5)+dz*(h3(i,j,k,s+5)-.5)+(h3(i,j,k,s+6)-.5)*.35
    return v
@nb.njit(cache=True)
def smax(a,b,k):
    h=max(k-abs(a-b),0.0)/k;return max(a,b)+h*h*k*.25
@nb.njit(cache=True)
def smin(a,b,k):
    h=max(k-abs(a-b),0.0)/k;return min(a,b)-h*h*k*.25
@nb.njit(cache=True)
def step(a,b,x):
    t=min(1.0,max(0.0,(x-a)/(b-a)));return t*t*(3-2*t)
@nb.njit(cache=True)
def buttress(x,y,z,B,P,T,J,K,C):
    qx=x-B[0]-B[5]*y;qz=z-B[1]-B[6]*y;u=qx*B[2]+qz*B[3];v=-qx*B[3]+qz*B[2];h=B[4]
    # far off it does not matter how it is split
    far=max(abs(u)-B[12],abs(v)-B[12],y-h-1.5)
    if far>1.2:return far
    groove=0.0;ox=K[0,0];oz=K[0,1];sc=1.0;ro=0.0
    for j in range(J.shape[0]):
        if J[j,4]<=0:break
        # a parting is a bent sheet; it is open here and shut there, and where it is open the piece above stands a little otherwise than the one below
        yj=J[j,0]+J[j,1]*x+J[j,2]*z+.36*noise(u*.30+J[j,5],v*.30,J[j,5]*3.1,7)+.24*noise(u*.75,v*.75+J[j,5],J[j,5],8)+.07*noise(u*1.9,v*1.9+J[j,5],J[j,5],10);dy=y-yj;m=step(-.05,.42,noise(u*.52+J[j,5]*5,v*.52,J[j,5]*9,9))
        if dy>0:ox+=K[j+1,0]*m;oz+=K[j+1,1]*m;sc*=1+(K[j+1,2]-1)*m;ro+=K[j+1,3]*m
        q=dy/J[j,4]
        if abs(q)<4:groove+=J[j,3]*m*np.exp(-abs(q)**1.5)
    cu=np.cos(ro);su=np.sin(ro);uu=((u-ox)*cu+(v-oz)*su)/sc;vv=(-(u-ox)*su+(v-oz)*cu)/sc
    t=y/h;w=step(.52,1.10,t)**1.25;prof=1-B[7]*max(t,0.0)-B[8]*w-B[11]*np.exp(-((t-.05)/.07)**2)+.10*step(.05,-.12,t);uu-=B[13]*w;vv-=B[14]*w
    d=-1e9;kr=B[9]
    for k in range(P.shape[0]):
        if P[k,2]<=0:break
        # every side leans its own way: one falls back, another stands upright or hangs over a little
        e=(uu*P[k,0]+vv*P[k,1]-P[k,2]*prof+P[k,3]*(y-h*.45))*(1-.10*B[7])
        d=e if d<-1e8 else smax(d,e,kr)
    for k in range(T.shape[0]):
        if T[k,1]==0:break
        d=smax(d,uu*T[k,0]+(y-h)*T[k,1]+vv*T[k,2]-T[k,3],kr*1.15)
    for c in range(C.shape[0]):
        if C[c,1]<=0:break
        # a crack: runs through everything on its way, wanders, opens downwards or upwards, ends
        a=C[c,0];ahead=uu*np.cos(a)+vv*np.sin(a)
        if ahead>0:
            lat=(-uu*np.sin(a)+vv*np.cos(a)+C[c,6]*(y-h*.5)+.42*noise(y*.30,C[c,5],0.0,11)+.13*noise(y*1.0,C[c,5]*2,0.0,12))/(C[c,1]*(.6+.8*step(C[c,3],C[c,4],y)))
            if abs(lat)<4:groove+=C[c,2]*np.exp(-abs(lat)**1.3)*step(C[c,3],C[c,3]+1.6,y)*step(C[c,4],C[c,4]-1.6,y)
    return d+groove
@nb.njit(cache=True)
def field(X,Y,Z,B,P,T,J,K,C,E,F_,A1,A2,seed,floor):
    out=np.empty((X.size,Y.size,Z.size),np.float32)
    for i in range(X.size):
        for j in range(Y.size):
            for k in range(Z.size):
                x=X[i];y=Y[j];z=Z[k]
                # the whole rock is a little bent
                x_=x+.35*noise(x*.16,y*.16,z*.16,21+seed);z_=z+.35*noise(x*.16,y*.16,z*.16,31+seed);d=1e9
                for n in range(B.shape[0]):
                    e=buttress(x_,y,z_,B[n],P[n],T[n],J[n],K[n],C[n]);d=e if d>1e8 else smin(d,e,.16)
                for n in range(E.shape[0]):
                    e=-1e9
                    for q in range(5):e=max(e,x*E[n,q,0]+y*E[n,q,1]+z*E[n,q,2]-E[n,q,3])
                    d=smax(d,-e,.14)
                if abs(d)<.7:
                    d+=A1*chipped(x*.62+3.1,y*.50,z*.62,seed+41)*2+A2*chipped(x*1.7,y*1.35+5.7,z*1.7,seed+47)*2+.045*noise(x*.9,y*.9,z*.9,seed+51)
                for n in range(F_.shape[0]):
                    if F_[n,0,3]==0:break
                    e=-1e9;px=x-F_[n,0,0];py=y-F_[n,0,1];pz=z-F_[n,0,2];r=F_[n,0,3]
                    if px*px+py*py+pz*pz>r*r*3.2:e=np.sqrt(px*px+py*py+pz*pz)-r*1.35
                    else:
                        for q in range(1,F_.shape[1]):
                            g=px*F_[n,q,0]+py*F_[n,q,1]+pz*F_[n,q,2]-F_[n,q,3];e=g if e<-1e8 else smax(e,g,.10)
                        e+=.05*chipped(x*2.1,y*2.1,z*2.1,seed+61)*2
                    d=min(d,e)
                out[i,j,k]=max(d,floor-y)
    return out
def unit(v):
    v=np.array(v,float);return v/np.linalg.norm(v)
def step_(x,a,b):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def grow(spec,cell=.13):
    """spec: a list of buttresses in words; everything not said is drawn by lot from its seed."""
    r=np.random.default_rng(spec['seed']);n=len(spec['but']);B=np.zeros((n,15));P=np.zeros((n,9,4));T=np.zeros((n,5,4));J=np.zeros((n,12,6));K=np.zeros((n,13,4));K[:,:,2]=1;C=np.zeros((n,6,7));dip=spec['dip']
    for i,b in enumerate(spec['but']):
        a,c=b['size'];yaw=b.get('yaw',r.uniform(-.5,.5));h=b['h'];lean=b.get('lean',(r.uniform(-.05,.05),r.uniform(-.05,.05)))
        B[i]=[b['at'][0],b['at'][1],np.cos(yaw),np.sin(yaw),h,lean[0],lean[1],b.get('taper',.05+.09*r.random()),b.get('dome',.20+.18*r.random()),b.get('round',spec['round']),0,b.get('waist',.05),max(a,c)*1.45,r.uniform(-.35,.35)*a,r.uniform(-.35,.35)*c]
        m=b.get('sides',int(r.integers(5,8)));t0=r.uniform(0,6.28)
        for k in range(m):
            q=t0+(k+r.uniform(-.38,.38))/m*6.2832;ex=np.cos(q);ez=np.sin(q);P[i,k]=[ex,ez,np.hypot(a*ex,c*ez)*r.uniform(.82,1.08)*.97,r.uniform(-.03,.06)]
        tilt=r.uniform(0,6.28)
        for k in range(3):
            s=[.14,.62,.95][k]*r.uniform(.7,1.2);q=tilt+[0,2.2,-2.0][k]+r.uniform(-.4,.4);v=unit([np.cos(q)*s,1,np.sin(q)*s]);T[i,k]=[v[0],v[1],v[2],[0,.10,.22][k]*min(a,c)*r.uniform(.7,1.2)]
        # partings: closer together towards the top, none at the same height as in the next buttress
        y=b.get('first',r.uniform(1.4,2.6));j=0
        while y<h-.7 and j<spec['joints']:
            J[i,j]=[y-(dip[0]*b['at'][0]+dip[1]*b['at'][1]),dip[0]+r.uniform(-.09,.09),dip[1]+r.uniform(-.09,.09),r.uniform(.12,.30)*spec['deep'],r.uniform(.15,.30),r.uniform(0,40)];j+=1;y+=r.uniform(*spec['bed'])*(1-.35*y/h)
        for q in range(j+1):
            s=spec['shift'];K[i,q]=[r.uniform(-s,s),r.uniform(-s,s),r.uniform(1-.075*spec['step'],1+.012*spec['step']),r.uniform(-.10,.10)]
        t1=r.uniform(0,6.28);many=b.get('cracks',int(r.integers(2,5)))
        for q in range(many):
            lo=r.uniform(-1.6,h*.40);C[i,q]=[t1+(q+r.uniform(-.3,.3))/many*6.2832,r.uniform(.17,.34),r.uniform(.36,.85)*spec['deep'],lo,min(h+2.5,lo+r.uniform(.45,1.0)*h),r.uniform(0,40),r.uniform(-.10,.10)]
    # what has broken off: a floor along the bed, a wall behind that leans back, two sides; everything above it has come down with it (a niche with a roof looks cut by hand)
    E=np.zeros((spec['bites'],5,4))
    for q in range(spec['bites']):
        b=spec['but'][int(r.integers(n))];w=r.uniform(0,6.28);a,c=b['size'];deep=r.uniform(.45,.85);y=b['h']*r.uniform(.30,.86);o=np.array([b['at'][0]+np.cos(w)*a*deep,y,b['at'][1]+np.sin(w)*c*deep]);out=np.array([np.cos(w),0,np.sin(w)]);side=np.array([-np.sin(w),0,np.cos(w)]);s=r.uniform(.5,1.3)
        ps=[unit([dip[0]+r.uniform(-.12,.12),-1,dip[1]+r.uniform(-.12,.12)]),unit(-out+side*r.uniform(-.45,.45)+np.array([0,-r.uniform(-.06,.32),0])),unit(side+out*r.uniform(-.3,.3)+[0,r.uniform(-.2,.2),0]),unit(-side+out*r.uniform(-.3,.3)+[0,r.uniform(-.2,.2),0])]
        for k,v in enumerate(ps):E[q,k]=[*v,v@o+(0 if k<2 else s)]
        E[q,4]=[0,1,0,99]
    X=np.arange(-W*.5-.75,W*.5+.76,cell);Y=np.arange(-1.75,H+.75,cell);Z=np.arange(-D*.5-1.3,D*.5+1.31,cell)
    none=np.zeros((1,2,4))
    low=field(X,np.array([.5]),Z,B,P,T,J,K,C,E,none,0.0,0.0,spec['seed'],-9.0)[:,0,:]
    # the foot: the wall goes straight down into the meadow, blocks lie before it, half sunk in
    spots=[];tries=0
    while len(spots)<spec['blocks'] and tries<4000:
        tries+=1;i,k=int(r.integers(X.size)),int(r.integers(Z.size));s=.30+.85*r.random()**1.9;e=low[i,k];x,z=X[i],Z[k]
        if not(.05*s<e<1.1*s+.6 or s>.5 and .4*s<e<3.2) or abs(x)>W*.5-s*.9 or abs(z)>D*.5-s*.9:continue   # inside the old rock's box: that is what stops a walker; great ones out in its corners
        if any(np.hypot(x-q[0],z-q[2])<(s+q[3])*.95 for q in spots):continue
        spots.append((x,s*r.uniform(-.22,.20),z,s))
    F_=np.zeros((max(1,len(spots)),11,4))
    for q,(x,y,z,s) in enumerate(spots):
        F_[q,0]=[x,y,z,s*1.5];t=r.uniform(0,6.28);flatness=r.uniform(.5,.95)
        for k in range(7):
            w=t+(k+r.uniform(-.35,.35))/7*6.2832;v=unit([np.cos(w),r.uniform(-.25,.45),np.sin(w)]);F_[q,1+k]=[*v,s*r.uniform(.72,1.08)]
        for k in range(3):
            v=unit([r.uniform(-.7,.7),1 if k<2 else -1,r.uniform(-.7,.7)]);F_[q,8+k]=[*v,s*flatness*r.uniform(.6,1.0)]
    f=field(X,Y,Z,B,P,T,J,K,C,E,F_,spec['chip'][0],spec['chip'][1],spec['seed'],-1.62)
    f=heal(f,Y,cell)
    v,i,_,_=marching_cubes(f,0,spacing=(cell,cell,cell));v+=[X[0],Y[0],Z[0]]
    return {'v':v.astype(np.float32),'i':i[:,::-1].astype(np.uint32),'f':f,'o':(X[0],Y[0],Z[0]),'cell':cell,'low':low,'X':X,'Z':Z}
def heal(f,Y,cell):
    """No ceilings and no slits: under what hangs over the rock falls back slantwise, never flat, and an opening narrower than a man's shoulders is shut (near the ground a wider one: a stone lies in it). What stays open is wide enough to be
    seen into, and gets dark softly."""
    f=f.copy()
    for j in range(f.shape[1]-2,-1,-1):np.minimum(f[:,j],f[:,j+1]+cell*.36,out=f[:,j])
    for radius,below in ((.17,99.),(.42,2.6)):
        grown=distance_transform_edt(f>0)*cell<radius;shut=radius-distance_transform_edt(grown)*cell
        low=np.clip((below-Y)/.8,0,1)[None,:,None];f=np.where(grown,np.minimum(f,shut+(1-low)*3.),f)   # (only there: farther out f stays the distance it is)
    return gaussian_filter(f,.32).astype(np.float32)
def outward(m):
    # the net's triangles look out of the rock
    a,b,c=(m['v'][m['i'][:,k]] for k in range(3));mid=(a+b+c)/3;n=np.cross(b-a,c-a);g=slope(m,mid)
    if (n*g).sum(1).mean()<0:m['i']=m['i'][:,::-1].copy()
    return m
def ask(m,p,order=1):
    o=np.array(m['o']);return map_coordinates(m['f'],((p-o)/m['cell']).T,order=order,mode='nearest')
def slope(m,p,e=.10):
    g=np.stack([ask(m,p+np.eye(3)[k]*e)-ask(m,p-np.eye(3)[k]*e) for k in range(3)],1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
# ---- the three forms, in words
SPECS={
 # a tor: one great head, buttresses falling away to one side
 'tor':dict(seed=5,dip=(.07,-.05),round=.75,joints=6,deep=1.0,bed=(1.5,3.0),shift=.16,step=1.0,bites=6,blocks=27,chip=(.20,.06),but=[
  dict(at=(-1.9,.1),size=(3.7,3.9),h=12.7,dome=.36,cracks=4,lean=(.03,.0)),dict(at=(1.6,-.6),size=(2.3,3.7),h=11.2,lean=(-.02,-.02)),dict(at=(3.8,.4),size=(1.9,3.4),h=9.2,lean=(-.03,.03)),dict(at=(5.4,-.5),size=(1.4,2.8),h=5.9),dict(at=(-4.9,-.9),size=(1.7,3.0),h=6.8,lean=(.04,0)),dict(at=(-1.2,3.5),size=(2.6,1.5),h=5.4,lean=(0,-.05))]),
 # a wall: gullies between buttresses, turf on its head
 'wall':dict(seed=12,dip=(.13,.03),round=.55,joints=7,deep=.95,bed=(1.2,2.7),shift=.20,step=1.2,bites=7,blocks=30,chip=(.20,.065),but=[
  dict(at=(-4.6,.2),size=(2.1,3.7),h=10.2,lean=(.02,-.02)),dict(at=(-1.9,.6),size=(2.2,3.9),h=12.0,lean=(.0,-.03)),dict(at=(1.1,.0),size=(2.0,3.9),h=12.8,dome=.24),dict(at=(3.6,.6),size=(1.9,3.6),h=11.4,lean=(-.02,-.03)),dict(at=(5.4,-.3),size=(1.4,3.2),h=8.6,lean=(-.03,.0)),dict(at=(.2,-2.9),size=(4.8,1.8),h=9.4,lean=(0,.04))]),
 # leaning beds of limestone, broken off at one end
 'beds':dict(seed=31,dip=(.36,.10),round=.34,joints=11,deep=1.15,bed=(.8,1.9),shift=.30,step=1.8,bites=2,blocks=28,chip=(.17,.06),but=[
  dict(at=(-2.6,.2),size=(3.4,3.4),h=10.4,lean=(.10,-.02),dome=.22),dict(at=(1.2,-.2),size=(2.9,3.5),h=12.8,lean=(.08,.0),dome=.26),dict(at=(4.1,.2),size=(1.9,2.9),h=8.4,lean=(.02,.02)),dict(at=(-.6,2.9),size=(3.0,1.6),h=5.6,lean=(.05,-.06)),dict(at=(.4,-3.0),size=(3.2,1.4),h=6.6,lean=(.05,.05))]),
}
# ---- from the fine net to what the game draws
def whole(m):
    # nothing hangs in the air: the great piece, and what lies at its foot
    n=len(m['v']);g=np.arange(n)
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    i=m['i'];_,g=connected_components(coo_matrix((np.ones(len(i)*2),(np.r_[i[:,0],i[:,1]],np.r_[i[:,1],i[:,2]])),shape=(n,n)),directed=False)
    low=np.full(g.max()+1,99.0);np.minimum.at(low,g,m['v'][:,1]);m['i']=i[low[g[i[:,0]]]<.6];return m
def thin(m,name,most):
    # what lies more than a metre under the ground is never seen
    v,i=m['v'],m['i'];i=i[(v[i][:,:,1]>-1.25).any(1)];used,j=np.unique(i,return_inverse=True);v=v[used];n=slope(m,v,.16);i=j.reshape(-1,3).astype(np.uint32);f='/tmp/l1/rock/'+name
    with open(f+'.fine','wb') as o:o.write(np.array([len(v),i.size],np.uint32).tobytes());o.write(v.astype(np.float32).tobytes());o.write(n.astype(np.float32).tobytes());o.write(i.tobytes())
    subprocess.run(['node','--preserve-symlinks','--preserve-symlinks-main',HERE+'/thin_rocks.mjs',f+'.fine',f+'.thin',*map(str,most)],check=True,cwd=HERE);b=open(f+'.thin','rb').read();out=[];at=0
    for _ in most:
        a,c=np.frombuffer(b,np.uint32,2,at);at+=8;p=np.frombuffer(b,np.float32,a*3,at).reshape(-1,3);at+=int(a)*12;q=np.frombuffer(b,np.uint32,c,at).reshape(-1,3);at+=int(c)*4;out.append((p,q))
    return out
def light(m,p,i,crease=36):
    """for every corner of every triangle: its normal (a face stays one face, only what bends softly is smoothed) and how open it is, 0 deep in a cleft .. 1 free"""
    a,b,c=p[i[:,0]],p[i[:,1]],p[i[:,2]];f=np.cross(b-a,c-a);area=np.linalg.norm(f,axis=1,keepdims=True);u=f/np.maximum(area,1e-12);by=[[] for _ in p]
    for t,row in enumerate(i):
        for k in row:by[k].append(t)
    N=np.zeros((len(i),3,3));lim=np.cos(np.radians(crease))
    for t,row in enumerate(i):
        for e,k in enumerate(row):
            near=np.array(by[k]);near=near[u[near]@u[t]>lim];s=(f[near]).sum(0);N[t,e]=s/max(np.linalg.norm(s),1e-12)
    # seen from a little outside, looking about half the sky: how much room there is at four distances
    P=p[i].reshape(-1,3);M=N.reshape(-1,3);o=np.zeros(len(P))
    for r,w in ((.22,.22),(.55,.30),(1.2,.28),(2.6,.20)):
        q=P+M*r+[0,r*.25,0];o+=w*np.clip(ask(m,q)/(r*.92),0,1)
    return N,np.clip(o*1.12-.06,0,1).reshape(-1,3)
def paint(m,p,i):
    """two soft numbers for every corner, the same on both sides of an edge: how much moss sits there (level places, and thinning out over half a metre down the wall below them) and to which side the place lies open (0 .. 31, round the
    clock from x to z): in the lee of the wall a ledge has no sun"""
    if 'moss' not in m:
        f,c=m['f'],m['cell'];g=np.gradient(gaussian_filter(f,1.2),c);l=np.sqrt(g[0]**2+g[1]**2+g[2]**2)+1e-6;skin=np.exp(-(f/.22)**2);level=step_(g[1]/l,.52,.86)*skin;room=np.clip(np.roll(f,-int(round(.6/c)),1)/.42,0,1);level*=room
        level=gaussian_filter(level,(1.6,.8,1.6))
        for j in range(level.shape[1]-2,-1,-1):level[:,j]=np.maximum(level[:,j],level[:,j+1]*np.exp(-c/.42))
        m['moss']=gaussian_filter(level,.8);b=gaussian_filter(f,(9,5,9));m['gx']=np.gradient(b,c,axis=0);m['gz']=np.gradient(b,c,axis=2)
    o=np.array(m['o']);at=lambda q,name:map_coordinates(m[name],((q-o)/m['cell']).T,order=1,mode='nearest')
    q=p+[0,.04,0];return np.clip(at(q,'moss')*2.1,0,1)[i],np.mod(np.round(np.arctan2(at(q,'gz'),at(q,'gx'))/6.28319*32),32)[i]
def tufts(m,r,count,foot):
    """where grass has taken hold: on ledges and shoulders, denser where it is level, and round the foot; [x,y,z, slant away from the rock]"""
    v,i=m['v'],m['i'];a,b,c=(v[i[:,k]] for k in range(3));f=np.cross(b-a,c-a);area=np.linalg.norm(f,axis=1);u=f/np.maximum(area[:,None],1e-12);mid=(a+b+c)/3;open_=np.clip(ask(m,mid+u*.55)/.5,0,1)
    grown=np.array([noise(x*.42,y*.42,z*.42,77) for x,y,z in mid]);high=mid[:,1]
    ledge=area*step_(u[:,1],.62,.90)*step_(open_,.25,.8)*(high>.5)*step_(grown,-.45,.25);out=[]
    for w,n,gap in ((ledge,count,.34),):
        if w.sum()<=0:continue
        pick=r.choice(len(w),size=min(n*30,40*n),p=w/w.sum());got=[]
        for t in pick:
            p=mid[t]
            if len(got)>=n:break
            if got and min(np.sum((np.array(got)[:,:3]-p)**2,1))<gap*gap:continue
            # to which side it is open: there it hangs over
            g=slope(m,(p+[0,.25,0])[None],.35)[0];g[1]=0;got.append([*p,*(g/max(np.linalg.norm(g),1e-6))[[0,2]]])
        out+=got
    # and between the wall and the blocks before it, where the meadow does not reach
    ring=step_(m['low'],.02,.12)*step_(m['low'],1.15,.5);w=ring.ravel()/ring.sum();got=[]
    for t in r.choice(w.size,size=foot*30,p=w):
        i,k=divmod(int(t),ring.shape[1]);p=np.array([m['X'][i],-.03,m['Z'][k]])
        if len(got)>=foot:break
        if ask(m,(p+[0,.12,0])[None])[0]<.02 or got and min(np.sum((np.array(got)[:,:3]-p)**2,1))<.3**2:continue
        g=slope(m,(p+[0,.3,0])[None],.35)[0];g[1]=0;got.append([*p,*(g/max(np.linalg.norm(g),1e-6))[[0,2]]])
    return np.array(out+got)
def blades(T,r,each,wide):
    """tufts as single blades: a triangle each. rows: 3 corners x (position, normal, mark 2 at the root .. 3 at the tip, tone)"""
    out=[]
    for t,(x,y,z,gx,gz) in enumerate(T):
        r=np.random.default_rng(t*977+5);tall=r.uniform(.34,.66);tone=r.random()*.7;n0=unit([gx*.35,1,gz*.35]);order=[(r.uniform(0,6.28),r.uniform(0,.17),r.uniform(.6,1.05),r.uniform(.15,.62),r.uniform(-.5,.5)) for _ in range(7)]
        for k in range(each):
            a,off,h,lean,turn=order[k];root=np.array([x+np.cos(a)*off,y-.05,z+np.sin(a)*off]);d=np.array([np.cos(a)*lean+gx*.42,1,np.sin(a)*lean+gz*.42]);d/=np.linalg.norm(d);tip=root+d*tall*h-[0,tall*h*.18*lean,0];side=np.array([np.cos(a+1.57+turn),0,np.sin(a+1.57+turn)])*.032*wide
            for p,mark in ((root-side,2.0),(root+side,2.0),(tip,3.0)):out.append([*p,*n0,mark,tone])
    return np.array(out).reshape(-1,3,8) if out else np.zeros((0,3,8))
def ferns(T,each,size):
    """small ferns where a ledge meets the wall and in the lee of the blocks: a rosette of drooping fronds, two triangles each. Rows as above, tone from .75 on"""
    out=[]
    for t,(x,y,z,gx,gz) in enumerate(T):
        r=np.random.default_rng(t*613+11);big=r.uniform(.42,.78)*size;tone=.76+.23*r.random();turn=r.uniform(0,6.28);set_=[(r.uniform(-.28,.28),r.uniform(.45,1.05),r.uniform(.75,1.1)) for _ in range(9)]
        for k in range(each):
            j,rise,l=set_[k];a=turn+(k+j)/each*6.2832;d=np.array([np.cos(a)+gx*.35,0,np.sin(a)+gz*.35]);d/=np.linalg.norm(d);side=np.array([-d[2],0,d[0]]);root=np.array([x,y-.04,z])+d*.03;q=big*l
            mid=root+d*q*.52+[0,q*.52*rise,0];tip=root+d*q*(1.02-.18*rise)+[0,q*(.62*rise-.16),0];w=q*.155*(1+.25*(size-1));n=unit(d*-.25+[0,1,0]);A,Bb=mid-side*w,mid+side*w
            for p,mark in ((root,2.05),(A,2.45),(tip,3.0),(root,2.05),(tip,3.0),(Bb,2.55)):out.append([*p,*n,mark,tone])
    return np.array(out).reshape(-1,3,8) if out else np.zeros((0,3,8))
def lee(m,r,count):
    """where ferns grow: level enough, half shut in"""
    v,i=m['v'],m['i'];a,b,c=(v[i[:,k]] for k in range(3));f=np.cross(b-a,c-a);area=np.linalg.norm(f,axis=1);u=f/np.maximum(area[:,None],1e-12);mid=(a+b+c)/3;o=np.clip(ask(m,mid+u*.9)/.82,0,1)
    w=area*step_(u[:,1],.45,.75)*step_(o,.10,.35)*step_(o,.95,.60)*(mid[:,1]>.25);got=[]
    for t in r.choice(len(w),size=count*40,p=w/w.sum()):
        p=mid[t]
        if len(got)>=count:break
        if got and min(np.sum((np.array(got)[:,:3]-p)**2,1))<.8**2:continue
        g=slope(m,(p+[0,.3,0])[None],.45)[0];g[1]=0;got.append([*p,*(g/max(np.linalg.norm(g),1e-6))[[0,2]]])
    return np.array(got)
MOST=(3000,1000,330);LEAF=((8,1.0),(5,1.25),(3,1.7));PER=((6,1.0),(3,1.6),(1,3.2));LEDGE,FOOT,FERNS=40,56,13
def finish(name):
    spec=SPECS[name];m=whole(outward(grow(spec,float(os.environ.get('CELL','.13')))));r=np.random.default_rng(spec['seed']+100);T=tufts(m,r,LEDGE,FOOT);G=lee(m,r,FERNS);print(name,len(m['i']),'fine triangles,',len(T),'tufts',len(G),'ferns');rows=[]
    for level,(p,i) in enumerate(thin(m,name,MOST)):
        N,A=light(m,p,i,(36,44,60)[level]);moss,way=paint(m,p,i);body=np.concatenate([p[i],N,A[:,:,None],moss[:,:,None],way[:,:,None]],2);green=np.concatenate([blades(T,r,*PER[level]),ferns(G,*LEAF[level])]);root=np.repeat(green[:,:1,:3],3,1);green=np.concatenate([green,paint(m,root.reshape(-1,3),np.arange(len(green)*3).reshape(-1,3))[1][:,:,None]],2);rows.append(np.concatenate([body,green]))
    np.savez('/tmp/l1/rock/'+name+'.npz',**{'l'+str(k):q for k,q in enumerate(rows)});return rows
def pack(all_,path):
    """the file: uint8 forms, uint8 degrees, then for each form and degree uint16 corners, uint16 triangles, corners of 12 bytes (x,y,z int16 of the box -1 .. 1.5, normal int8 x3, open or 128+height on the blade, moss or the blade's tone, side it lies open to 0 .. 31), indices uint16"""
    out=[bytes([len(all_),len(all_[0])])]
    for form in all_:
        for q in form:
            c=q.reshape(-1,9);box=c[:,:3]/[W,H,D];h=np.round(np.clip(box,-1,1.5)*20000).astype('<i2');n=np.round(c[:,3:6]*127).astype('i1');mark=np.where(c[:,6]>=2,128+np.round((c[:,6]-2)*127),np.round(np.clip(c[:,6],0,1)*127)).astype('u1');tone=np.round(c[:,7]*255).astype('u1')
            raw=np.concatenate([h.view('u1').reshape(-1,6),n.view('u1'),mark[:,None],tone[:,None],c[:,8:9].astype('u1')],1);u,back=np.unique(raw,axis=0,return_inverse=True);assert len(u)<65536
            out+=[np.array([len(u),len(q)],'<u2').tobytes(),u.tobytes(),back.reshape(-1).astype('<u2').tobytes()]
    b=b''.join(out);open(path,'wb').write(b);return len(b)
if __name__=='__main__':
    os.makedirs('/tmp/l1/rock',exist_ok=True);names=sys.argv[2].split(',') if len(sys.argv)>2 else list(SPECS);rows=[finish(n) for n in names]
    if len(sys.argv)>1 and sys.argv[1]!='-':print('file',pack(rows,sys.argv[1]),'bytes')
