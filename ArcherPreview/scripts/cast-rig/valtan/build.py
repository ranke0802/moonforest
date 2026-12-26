# valtan's own look: textures and net from the instructor's. python3 build.py -> v/body.png v/face.png v/*.bin + v/model.json
import json,numpy as np,cv2,sys,hashlib,base64
sys.path.insert(0,'/home/claude/face14/v');from seg import part,D
A='/home/claude/ranke0802/moonforest/ArcherPreview/public/assets/content/';SRC='5a51996ed08c842be8b8f7fba9e4bbe1b8797e066b631281191bd5196bedf49f.gltf';V='/home/claude/face14/v/'
ss=lambda a,c,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(c-a),0,1));G=lambda a,s:cv2.GaussianBlur(np.asarray(a,'f4'),(0,0),s);rgb=lambda *c:np.array(c[::-1],float);L=np.array([.114,.587,.299])
Z=np.load(V+'bake.npz');MID,EYE=-1.,1302.
SCAR=[(28.0,1332),(31.6,1323),(35.0,1313),(38.4,1303),(41.6,1292),(44.0,1280.5),(44.6,1270)]
def scar(im,P):   # P: mm places of each texel. old and closed: a pale line, a breath of shade beside it
    x,y=P[...,0]*1000,P[...,1]*1000;ok=np.isfinite(x)&(P[...,2]>0);q=np.array(SCAR);t=np.linspace(0,len(q)-1,300);cx,cy=(np.interp(t,range(len(q)),q[:,k]) for k in(0,1));cx=cx+.5*np.sin(t*2.3);d=np.full(x.shape,99.);u=np.zeros(x.shape);sg=np.zeros(x.shape)
    m=ok&(np.abs(x-34)<16)&(np.abs(y-1301)<36);X,Y=x[m],y[m];dd=np.hypot(X[:,None]-cx,Y[:,None]-cy);k=dd.argmin(1);d[m]=dd.min(1);u[m]=k/299.;sg[m]=np.sign(X-cx[k])
    w=(1.1*np.sin(np.pi*np.clip(u*.94+.03,0,1))**.6+.25);core=(1-ss(w*.55,w*1.15,d))[...,None];side=(np.exp(-((d-w*1.35)/.7)**2)*(sg>0))[...,None]
    im=im*(1-side*.16*(np.array([1.15,1.05,.85])));return im*(1-core*.72)+np.array([150,170,214.])*core*.72
def grey(im,w,y,lift):   # hair and beard: its own drawing kept, brown gone out of it, whiter where he is oldest
    g=(im@L);base=np.stack([g*1.02,g*1.0,g*1.0],-1);t=lift[...,None];tone=base*1.06+9;tone=tone*(1-t)+(base*1.50+50)*t;return im*(1-w[...,None])+tone.clip(0,236)*w[...,None]
def face():
    im=cv2.imread(D+'tex1.png').astype(float);P=Z['pb'];r,g,b=im[...,2],im[...,1],im[...,0];x,y=P[...,0]*1000,P[...,1]*1000;S=1024;yy,xx=np.mgrid[0:S,0:S];X=.1903*xx-96.5;Y=1382-.2002*yy
    sat=r-b;w=ss(66,46,G(sat,.8))*ss(150,120,G(im@L,.8));eye=(np.abs(np.abs(X-MID)-36)<27)&(Y<1313.2)&(Y>1288);lip=(np.abs(X-MID)<23.5)&(Y>1231.5)&(Y<1240.5);nose=(np.abs(X-MID)<17)&(Y>1257.5)&(Y<1276);w=w*~eye*~nose;w=np.where(lip,w*ss(1238.6,1240.4,Y),w)
    # the brows are painted nearly black: their own class
    brow=(np.abs(np.abs(X-MID)-36)<31)&(Y>np.where(np.abs(X-MID)<47,1312.2,1309))&(Y<EYE+24);wb=brow*ss(120,78,G(im@L,.7));w=np.where(brow,0,w)
    side=ss(48,66,np.abs(X-MID));temple=side*ss(1262,1285,Y)*ss(1345,1318,Y);chin=ss(1216,1190,Y);n=G(np.random.default_rng(3).normal(size=(S,S)),(1.2))*6;strand=G(np.random.default_rng(5).normal(size=(S,S)),1.);strand=cv2.blur(strand.astype('f4'),(1,41))*9
    lift=np.clip(.10+.50*temple+.30*chin+.12*(np.abs(X-MID)<36)*(Y<1250)+.15*strand,0,.8);out=grey(im,w,Y,lift);gb=(im@L);out=out*(1-wb[...,None])+(np.stack([gb*1.0+36,gb*1.0+36,gb*1.0+38],-1))*wb[...,None]
    # skin: a little weathered; two lines on the brow and the corners of the eyes, thin
    skin=(1-np.clip(w+wb,0,1))[...,None];
    def line(p,wd,a,c=(70,92,140)):
        nonlocal out;q=np.array(p,float);t=np.linspace(0,1,260);from numpy import interp;k=np.linspace(0,1,len(q));from scipy.interpolate import PchipInterpolator as Q;px,py=Q(k,q[:,0])(t),Q(k,q[:,1])(t);m=(X>px.min()-4)&(X<px.max()+4)&(Y>py.min()-4)&(Y<py.max()+4);dd=np.hypot(X[m][:,None]-px,Y[m][:,None]-py);j=dd.argmin(1);ww=wd*np.sin(np.pi*np.clip(t[j]*.92+.04,0,1))**.7;al=np.zeros((S,S));al[m]=(1-ss(ww*.5,ww*1.2,dd.min(1)))*a;al=al*(1-np.clip(w,0,1));out=out*(1-al[...,None])+np.array(c,float)*al[...,None]
    for q,wd,a in(([(-27,1334),(-9,1336.4),(8,1335.6),(25,1333.4)],.8,.50),([(-19,1341.4),(-2,1343),(15,1341.6)],.65,.36)):line(q,wd,a)
    for s in(-1,1):
        line([(MID+s*62,1298.5),(MID+s*68,1294)],.7,.5);line([(MID+s*24,1287),(MID+s*34,1283.2),(MID+s*44,1284.6)],.7,.45);line([(MID+s*19,1262),(MID+s*27,1254),(MID+s*31,1247)],.85,.5)
    fl=np.dstack([X/1000,Y/1000,np.full((S,S),.1)]);eo=out.copy();out=scar(out,fl);keep=(np.abs(X-35)<25)&(((X-35)/21.5)**2+((Y-1300.5)/9.6)**2<1);out=np.where(keep[...,None],eo,out);return out
def body():
    im=cv2.imread(D+'tex0.png').astype(float);P=Z['pa'];h=Z['ha'];ok=np.isfinite(P[...,0]);P=P.copy();
    # the picture between the islands takes the place of the nearest one
    miss=(~ok).astype('u1');_,lab=cv2.distanceTransformWithLabels(miss,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);iy,ix=np.where(ok);t=np.zeros(lab.max()+1,int);t[lab[ok]]=np.arange(len(iy));ny,nx=iy[t[lab]],ix[t[lab]];P=P[ny,nx];h=h[ny,nx];x,y,z=P[...,0]*1000,P[...,1]*1000,P[...,2]*1000
    s=cv2.bilateralFilter(cv2.medianBlur(im.astype('u1'),7).astype('f4'),9,30,5);b,g,r=s[...,0],s[...,1],s[...,2];lum=s@L
    tot=s.sum(-1)+1e-6;gs,bs,rs=g/tot,b/tot,r/tot
    olive=ss(.338,.348,gs)*ss(.292,.280,bs)*ss(150,135,lum+0*h);purple=ss(.305,.292,gs)*ss(.268,.285,bs);shirt=np.maximum(ss(168,190,lum)*ss(60,45,r-b),(y>860)*(h<.3)*ss(118,136,lum)*ss(64,50,r-b)*ss(.321,.326,gs)*ss(.262,.272,bs))
    olive,purple,shirt=(np.clip(G(cv2.morphologyEx(cv2.morphologyEx((q>.5).astype('u1'),cv2.MORPH_CLOSE,np.ones((9,9))),cv2.MORPH_OPEN,np.ones((5,5))),1.1),0,1) for q in(olive,purple,shirt))
    # what lies between two cloths (the painter's soft edges, gold threads gone pale) goes to the nearer one; skin stays skin
    skin=(rs>.425)&(gs<.326)&(bs<.262);skin=cv2.morphologyEx(skin.astype('u1'),cv2.MORPH_OPEN,np.ones((7,7)))>0;zone=(y>860)&(y<1215)&(h<.35)&(np.abs(x)<330)&~skin
    cls=np.stack([cv2.distanceTransform((q<.5).astype('u1'),cv2.DIST_L2,5) for q in(olive,purple,shirt)]);near=cls.argmin(0);free=zone&(cls.min(0)>0)&(cls.min(0)<14)&((lum>95)|(gs<.31))
    olive,purple,shirt=(np.clip(G(((q>.5)|free&(near==n)).astype('f4'),1.),0,1) for n,q in enumerate((olive,purple,shirt)))
    hair=ss(.45,.6,h)*ss(62,46,r-b)*ss(150,125,lum)*(1-np.clip(G(olive,3)*2.5,0,1))*(1-purple)*ss(1165,1190,y)
    out=im.copy();g0=im@L
    def dye(w,col,ref,con=1.):
        nonlocal out;k=np.minimum((g0/ref)**con,1.45);out=out*(1-w[...,None])+(np.array(col)*k[...,None]).clip(0,255)*w[...,None]
    sash=purple*ss(800,770,y);vest=purple*(1-ss(800,770,y));print('texels vest %d sash %d scarf %d shirt %d hair %d'%tuple(int((q>.5).sum()) for q in(vest,sash,olive*(h<.9),shirt,hair)))
    dye(vest,rgb(43,50,66),np.median(g0[vest>.8]),.9);dye(sash,rgb(86,42,32),np.median(g0[sash>.8]),.95);dye(shirt,rgb(168,152,130),np.median(g0[shirt>.8]),1.35);dye(olive,rgb(92,38,38),np.median(g0[olive>.8]),1.05)
    strand=G(np.random.default_rng(7).normal(size=g0.shape),4)*10
    lift=np.clip(.04+.5*ss(48,70,np.abs(x))*ss(1345,1300,y)+.3*ss(1220,1185,y)*(z>0)+.10*strand,0,1);w=hair[...,None];lk=lift[...,None];base=np.stack([g0*1.02,g0,g0],-1);tone=(base*1.06+9)*(1-lk)+(base*1.50+50)*lk;out=out*(1-w)+tone.clip(0,236)*w
    # what is left of the old paint under his face
    for n_,q in(('purple',purple),('olive',olive),('shirt',shirt)):print(n_,np.percentile(y[q>.6],[2,25,50,75,98]).round())
    return out,dict(hair=hair,olive=olive)
# the net: hair drawn in to the skull, the beard longer below the chin and squarer
HC=np.array([-1.,1312.,-8.]);HR=np.array([76.,92.,92.])
def move(P,hairy):
    p=P*1000;q=(p-HC)/HR;r=np.linalg.norm(q,axis=1);n=r.copy();up=hairy*ss(1292,1330,p[:,1]+np.where(p[:,2]<10,34,0))
    want=1.02+(r-1.02)*.40;n=np.where(r>1.02,want,r);k=np.where(r>1e-6,1+(n/np.maximum(r,1e-6)-1)*up,1);o=HC+q*k[:,None]*HR
    y,x,z=p[:,1],p[:,0]-MID,p[:,2];f=ss(26,60,z)*ss(1160,1174,y)   # chin line 1183, mouth 1234
    d=ss(1222,1186,y);o[:,1]-=14.*d*f*ss(44,30,np.abs(x));o[:,0]+=x*f*ss(1226,1200,y)*.22*ss(60,40,np.abs(x));o[:,2]+=2.0*d*f
    return (o/1000).astype('f4')
def main():
    F=face();B,_m=body();cv2.imwrite(V+'face.png',F.clip(0,255).round().astype('u1'));cv2.imwrite(V+'body.png',B.clip(0,255).round().astype('u1'))
    j=json.load(open(A+SRC));bins=[bytearray(open(A+b['uri'],'rb').read()) for b in j['buffers']]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];t={5126:'f4',5121:'u1',5123:'u2',5125:'u4'}[a['componentType']];w=np.dtype(t).itemsize*n;st=v.get('byteStride') or w;off=v.get('byteOffset',0)+a.get('byteOffset',0);return np.ndarray((a['count'],n),t,bins[v['buffer']],off,(st,np.dtype(t).itemsize))
    pr=[m for m in j['meshes'] if m['name'].startswith('merchant')][0]['primitives'];body_,face_=pr
    pf=acc(face_['attributes']['POSITION']);rim=pf.copy();hs=_m['hair']
    for q in(body_,face_):
        p=acc(q['attributes']['POSITION']);n=acc(q['attributes']['NORMAL']);u=acc(q['attributes']['TEXCOORD_0']);assert p.dtype=='f4' and n.dtype=='f4',(p.dtype,n.dtype);I=acc(q['indices']).reshape(-1,3).astype(int);old=p.copy()
        if q is body_:
            # hairy: by the picture round the corner; none on the seam to the face, growing with the way from it
            T=G(hs,3);px=(u%1*2048).astype(int).clip(0,2047);hv=ss(.3,.7,T[px[:,1],px[:,0]]);dist=np.sqrt(((old[:,None]-rim[None])**2).sum(-1).min(1));rr=np.linalg.norm((old*1000-HC)/HR,axis=1);hv=np.maximum(hv,ss(1.03,1.10,rr)*(old[:,1]>1.33))*ss(.002,.030,dist)
        else:hv=np.zeros(len(p))
        new=move(old,hv);p[:]=new
        # normals follow: face normals of the new net, put on top of what they were
        def vn(P):
            key=np.unique(np.round(old*2e4).astype(int),axis=0,return_inverse=True)[1].ravel();f=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);a=np.zeros((key.max()+1,3))
            for k in range(3):np.add.at(a,key[I[:,k]],f)
            a/=np.linalg.norm(a,axis=1,keepdims=True)+1e-12;return a[key]
        ch=np.linalg.norm(new-old,axis=1)>2e-4;m=n+vn(new)-vn(old);m/=np.linalg.norm(m,axis=1,keepdims=True)+1e-9;n[ch]=m[ch].astype('f4');a=j['accessors'][q['attributes']['POSITION']];a['min'],a['max']=[float(v) for v in new.min(0)],[float(v) for v in new.max(0)];print('moved',int(ch.sum()),'of',len(p),'at most mm',(np.linalg.norm(new-old,axis=1).max()*1000).round(1))
    # colours on the corners: the body's had a blue shade from below, which made a blue shirt of any shirt: its light and dark alone are kept. The stump's linen is a part of the chair's net.
    for m in j['meshes']:
        for q in m['primitives']:
            if not m['name'].startswith('merchant'):continue
            c=acc(q['attributes']['COLOR_0']);v=c[:,:3].astype(float)/65535
            if m['name'].startswith('merchant'):
                l=v@L[::-1];print('corner colours',v.min(0).round(2),v.max(0).round(2),'mean',v.mean(0).round(2));n=np.repeat(l[:,None],3,1)
            else:continue   # chair, leather, iron and wood stay
            c[:,:3]=(n.clip(0,1)*65535).round()
    for i,b in enumerate(bins):open(V+f'b{i}.bin','wb').write(b)
    json.dump(j,open(V+'model.json','w'))
main()
