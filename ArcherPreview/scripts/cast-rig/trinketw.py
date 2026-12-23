# trinketw.py : things that hang on the two, each moving as its stuff would (user 2026-12-23: "가방이나 상의도 각각 소재에 맞게 움직임"). They are relief on one
# fused body, so they are not cut off: a small joint takes them along by a centimetre or three, and the mesh round them gives (cloth-trail.js CLOTH has how
# far and how fast). Metal is the other way round: each plate of Joachim's armour goes with one bone and does not bend.
import numpy as np,cv2
from scipy.sparse import coo_matrix
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def colours(B,who):
    T=cv2.imread(f'/home/claude/work/head/{who}-tex-body.png');n=T.shape[0];uv=np.clip((B['uv']*n).astype(int),3,n-4);return np.median(np.stack([T[uv[:,1]+a,uv[:,0]+b] for a in(-2,0,2) for b in(-2,0,2)]),0).astype(float)
def graph(B):
    P,I=B['rest'],B['i'];_,w=np.unique(np.round(P*2e4).astype(int),axis=0,return_inverse=True);w=w.ravel();n=w.max()+1;E=np.vstack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);a,b=w[E[:,0]],w[E[:,1]];A=((coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(n,n)).tocsr())>0).astype(float);return w,n,A
def soft(B,m,rounds=1,g=None):
    # the edge of a thing: its neighbours go a little way with it
    w,n,A=g or graph(B);x=np.zeros(n);np.maximum.at(x,w,m.astype(float));d=np.maximum(np.asarray(A.sum(1)).ravel(),1)
    for _ in range(rounds):x=np.maximum(x,.55*(A@x)/d)
    return x[w]
def poly(X,Y,pts):
    c=np.array(pts,'f4').reshape(-1,1,2)*1000;return np.array([cv2.pointPolygonTest(c,(float(x)*1000,float(y)*1000),False)>=0 for x,y in zip(X,Y)])
def items(B,W,name,who):
    # (joint, parent, pivot, weight per corner)
    P=B['rest'];pt=np.rint(B['part']).astype(int);c=colours(B,who);x,y,z=P.T;b,g_,r=c.T;lum=c.mean(1);g=graph(B);one=pt==1;out=[]
    if who=='e':
        t=np.radians(35);u=x*np.cos(t)-z*np.sin(t);d=x*np.sin(t)+z*np.cos(t);brown=(r-b>26)&(lum<165)
        bag=one&(u>.036)&(u<.160)&(y>.780)&(y<.916)&(d>.105)&(brown|(lum<110)|(d>.168));top=one&(u>.040)&(u<.146)&(y>.900)&(y<.984)&(d>.128);strap=one&(u>.004)&(u<.066)&(y>.905)&(y<1.062)&(d>.095)&(brown|(lum<115))
        own=pt==24;m=np.where(own,ss(1.058,.93,y),strap*ss(1.058,.93,y)) if own.any() else soft(B,np.maximum(np.maximum(bag,top)*1.,strap*ss(1.058,.93,y)),2,g);out.append(('cloth_bag','cloth_sk1A',(.099,1.055,.071),m)) # (cut off by bagcut_e.py: it goes whole);print('bag',bag.sum(),'in it',top.sum(),'strap',strap.sum())
        gold=one&(np.abs(x-.002)<.0225)&(y>1.198)&(y<1.260)&(z>.05);m=soft(B,gold,1,g);out.append(('cloth_cross','Spine2',(.002,1.264,float(np.median(z[gold]))),m*ss(1.266,1.252,y)));print('cross',gold.sum(),z[gold].mean().round(3))
        # the ends of her apron's ribbon stand off the apron: what is above its plane is ribbon, sides and all
        ap=one&(np.abs(x)<.065)&(y>.77)&(y<.99)&(z>0)&(b>r-22)&(lum<175)&(lum>120);Q=lambda x,y:np.stack([np.ones_like(x),x,y,x*x,y*y,x*y],1);co=np.linalg.lstsq(Q(x[ap],y[ap]),z[ap],rcond=None)[0];
        for _ in range(3):rs=z[ap]-Q(x[ap],y[ap])@co;ap[np.flatnonzero(ap)[np.abs(rs)>max(.0015,1.5*np.median(np.abs(rs)))]]=False;co=np.linalg.lstsq(Q(x[ap],y[ap]),z[ap],rcond=None)[0]
        up_=z-Q(x,y)@co;print('apron plane',ap.sum(),'off',np.percentile(np.abs(z[ap]-Q(x[ap],y[ap])@co)*1000,90).round(1),'mm')
        for l,x0,x1,y0 in(('R',-.029,.003,.822),('L',.006,.041,.802)):
            tie=one&(x>x0)&(x<x1)&(y>y0)&(y<.998)&(z>0)&(up_>.0022);out.append(('cloth_tie'+l,'cloth_sk0A',((x0+x1)/2*.6,1.0,float(z[tie].max())),tie*ss(1.0,.955,y)));print('tie',l,tie.sum(),(up_[tie].max()*1000).round(1),'mm high')
        hood=one&(y>1.29)&(y<1.40)&(z<-.02)&(lum>150)&(r-b>14);out.append(('cloth_hood','Spine2',(.003,1.385,-.035),soft(B,hood,2,g)*.7*ss(-.03,-.10,z)*ss(1.395,1.35,y)));print('hood',hood.sum())
        # (never the cape: its back hem has the blouse's colour, and held at the waist it let the lining through)
        cape=sum(W[:,i] for i,n in enumerate(name) if n.startswith('cloth_cape'))
        bl=(cape<.04)&(one|(pt==12))&(y>1.066)&(y<1.165)&(lum>165)&(r-b>14);out.append(('cloth_waist','Spine1',(.003,1.17,.0),soft(B,bl,1,g)*.85*ss(1.165,1.10,y)*ss(1.0745,1.090,y)*(cape<.04)));print('blouse',bl.sum())
    else:
        hand=sum(W[:,i] for i,n in enumerate(name) if any(q in n for q in('Hand','ForeArm','Arm')))>.1;leg=sum(W[:,i] for i,n in enumerate(name) if 'Leg' in n)>.6;free=~hand&~leg
        m=free&(x<-.112)&(y>.880)&(y<1.014);out.append(('cloth_pouch','cloth_ts6A',(-.135,1.018,.045),soft(B,m,1,g)*ss(1.016,.985,y)*~hand));print('pouch',m.sum())
        m=free&poly(x,y,[(.062,1.035),(.118,1.050),(.178,.930),(.138,.906)])&(z>-.02);out.append(('cloth_roll','cloth_ts1A',(.095,1.040,.10),soft(B,m,1,g)*ss(1.038,.985,y)*~hand));print('roll',m.sum())
        pur=(x>.14)&(y>1.05)&(y<1.33)&(b-g_>22)&(r-g_>8);yy=y[pur];top=np.percentile(yy,70);m=pur;out.append(('cloth_band','LeftArm',(float(np.median(x[pur])),float(top),float(np.median(z[pur]))),soft(B,m,1,g)*ss(top,top-.035,y)));print('band',pur.sum(),yy.min().round(3),yy.max().round(3),'from',round(float(top),3))
    return out
def metal(B,W,who):
    # each plate with the bone that holds most of it
    from scipy.sparse.csgraph import connected_components as cc
    c=colours(B,who);b,g_,r=c.T;lum=c.mean(1);w,n,A=graph(B);mv=np.zeros(n);ct=np.zeros(n);np.add.at(mv,w,((np.abs(r-b)<24)&(lum>112)&(np.abs(g_-(r+b)/2)<9))*1.);np.add.at(ct,w,1);M=mv/ct>.5;idx=np.flatnonzero(M);k,l=cc(A[idx][:,idx],False);lab=np.full(n,-1);lab[idx]=l
    for _ in range(2):
        for v in np.flatnonzero(lab<0):
            q=lab[A.indices[A.indptr[v]:A.indptr[v+1]]]
            if len(q) and (q>=0).mean()>.62:u,t=np.unique(q[q>=0],return_counts=True);lab[v]=u[t.argmax()]
    L=lab[w];out=[]
    for q in range(k):
        m=L==q
        if m.sum()<40:continue
        s=W[m].sum(0);j=int(s.argmax());sh=s[j]/s.sum();mix=1-W[m][:,j];out.append((m,j,sh,mix.max()))
    return out

def rig(B,H,D,who,US=1.):
    # joints with their parents, and the corners given to them
    W=B['W'];name=list(D['name']);new=[(n,p,a,m) for n,p,a,m in items(B,W,name,who)];plates=[]
    if who=='j':
        for m,j,sh,mx in metal(B,W,who):
            n=name[j];y=B['rest'][m][:,1]
            if 'Leg' in n or 'Hips' in n:continue
            if 'Arm' in n and 'Fore' not in n:plates.append((m,'cloth_pl'+('L' if n.startswith('Left') else 'R')))
            else:plates.append((m,'Spine2' if 'Spine' in n else n))
        for s,l in(('Left','L'),('Right','R')):
            a=np.array(D['BB'])[name.index(s+'Arm')][:3,3]*US;new+=[('cloth_pl'+l,s+'Shoulder',a,None),('cloth_pg'+l,s+'Arm',a,None)]
    f=len(name);BB=list(D['BB']);CL=list(D['CL'])
    for n,p,a,m in new:M=np.eye(4);M[:3,3]=np.array(a)/US;BB.append(M);CL.append((n,p,None));name.append(n)
    W=np.c_[W,np.zeros((len(W),len(new)))];H['W']=np.c_[H['W'],np.zeros((len(H['W']),len(new)))]
    for m,n in plates:W[m]=0;W[m,name.index(n)]=1;print('plate',m.sum(),'whole on',n)
    for i,(n,p,a,m) in enumerate(new):
        if m is None:continue
        k=m>.004;W[k]*=(1-m[k])[:,None];W[k,f+i]+=m[k]
    B['W']=W;D['BB']=np.array(BB);D['CL']=CL;D['name']=name;print('things',[n for n,_,_,_ in new])
