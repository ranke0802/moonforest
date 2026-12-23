# film.py who names(,) : the expressions as a film over the locked face: one atlas and three small nets just before the skin (over the lashes, which stand out of it). Clear wherever the calm face is the same.
# -> plain/<who>-faces.png, plain/<who>-faces.json
import sys,os,json,numpy as np,cv2;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
_a=sys.argv;sys.argv=['x'];from express import *;from faceview import grid;sys.argv=_a
sys.path.insert(0,'/home/claude/wt/heads/ArcherPreview/scripts/cast-rig');from facelayer import load
who=_a[1];names=_a[2].split(',');SC=float(os.environ.get('SC','.75'));W=int(os.environ.get('W','1408'))
REG={'e':dict(eyes=(64,176,984,516),cheek=(64,440,984,680),mouth=(352,690,696,858)),'j':dict(eyes=(130,150,876,376),cheek=(130,322,930,600),mouth=(376,612,704,806))}[who];STEP={'eyes':17,'cheek':26,'mouth':17};LIFT={'eyes':.0005,'cheek':.0007,'mouth':.0004}
alias=[];base=own(who)[0].astype('f4');K=FACE[who];pics=[]
hole=np.zeros((N,N),'f4')
for e in K['eyes']:
    u,l=curve(e['up']),curve(e['lo']);x0,x1=e['x'];hole=np.maximum(hole,((Y>u[None]-6)&(Y<l[None]+3)&(X>x0)&(X<x1)&(l[None]-u[None]>6)).astype('f4'))
def frame(r,soft=14):
    x0,y0,x1,y1=r;return np.clip(np.minimum(np.minimum(X-x0,x1-X),np.minimum(Y-y0,y1-Y))/soft,0,1)
def cell(reg,name,rgb,al):
    x0,y0,x1,y1=REG[reg];im=np.dstack([rgb,al*255]).astype('f4')[y0:y1,x0:x1];pics.append((reg,name,cv2.resize(im,(int(round((x1-x0)*SC*(.8 if reg=='cheek' else 1))),int(round((y1-y0)*SC*(.8 if reg=='cheek' else 1)))),interpolation=cv2.INTER_AREA).clip(0,255).round().astype('u1')))
HM=np.zeros((N,N),'f4');[cv2.fillPoly(HM,[np.array(q)],1.) for q in K.get('hair',[])];HM=1-np.minimum(1,G(cv2.dilate(HM,np.ones((9,9))),4)*1.0)
def new(o,b,thr=3.5,grow=11):return np.minimum(1,G(cv2.dilate((G(np.abs(o-b).max(2),1.2)>thr).astype('f4'),np.ones((grow,grow))),3)*1.35)
for n in names:
    eo=n in('closed','half','low');
    if len(n)>1:
        o,_=make(who,n,EYES);a=np.maximum(new(o,base),np.minimum(1,G(cv2.dilate(hole,np.ones((7,7))),2.5)*1.3) if np.abs(o-base).max()>3 else 0)*frame(REG['eyes'])*HM;cell('eyes',n,o,a)
    if eo:
        # a blink: the lids alone; here nothing else moves, so it is the same picture
        alias.append(('lid-'+n,n));continue
    if len(n)==1:
        m,_=make(who,n,MOUTH);cell('mouth',n,m,new(m,base,2.5,13)*frame(REG['mouth']));continue
    m,_=make(who,n,MOUTH);a=new(m,base,2.5,13)*frame(REG['mouth'])
    if a.max()>.05:cell('mouth',n,m,a)
    if n in('bright',):continue
    c,_=make(who,n,('red','redwide','wet'));d=np.abs(c-base).max(2)
    if d.max()>2:
        # blush as a colour with a strength; tears whole
        r=make(who,n,('red','redwide'))[0];s=np.clip((base[...,1]-r[...,1])/np.maximum(base[...,1]*.55,1),0,1);red=np.clip((r-base*(1-s[...,None]))/np.maximum(s[...,None],.02),0,255);red=np.where(s[...,None]>.02,red,np.array((140,130,235),'f4'));t=np.minimum(1,G((np.abs(c-r).max(2)>2.5).astype('f4'),1.)*1.5) if 'cry' in n else 0*s;s=s*(1-hole);al=t+s*(1-t);rgb=(c*t[...,None]+red*(s*(1-t))[...,None])/np.maximum(al,1e-4)[...,None];cell('cheek',n,np.where(al[...,None]>1e-3,rgb,np.array((140,130,235),'f4')),al*frame(REG['cheek'],40)*HM)
cells={};x=y=h=0;out=[]
for reg,n,im in sorted(pics,key=lambda q:-q[2].shape[0]):
    a,b=im.shape[:2]
    if x+b+4>W:x=0;y+=h;h=0
    out.append((reg,n,im,x+2,y+2));x+=b+4;h=max(h,a+4)
HH=int(np.ceil((y+h)/4)*4);A=np.zeros((HH,W,4),'u1');A[...,:3]=np.median(base[560:600,480:540].reshape(-1,3),0).astype('u1')
for reg,n,im,x,y in out:
    a,b=im.shape[:2];A[y-2:y+a+2,x-2:x+b+2]=cv2.copyMakeBorder(im,2,2,2,2,cv2.BORDER_REPLICATE);A[y-2:y,x-2:x+b+2,3]=0;A[y+a:y+a+2,x-2:x+b+2,3]=0;cells.setdefault(reg,{})[n]=[round(x/W,5),round(y/HH,5),round(b/W,5),round(a/HH,5)]

for q,n in alias:cells['eyes'][q]=cells['eyes'][n]
cv2.imwrite(f'{H}/plain/{who}-faces.png',A);print(who,'atlas',W,HH,{r:list(c) for r,c in cells.items()})
# the nets: the skin seen from the front, filled up to the lashes and smoothed, then lifted
Z=own(who)[1];k,a_,b_=grid(who);g=np.isfinite(Z);Zf=np.where(g,Z,0).astype('f4');w=g.astype('f4');z=Zf.copy()
for s in(3,9,27,80):   # outwards from the edge of the skin
    q=G(Zf*g,s)/np.maximum(G(w,s),1e-6);z=np.where(~g&(G(w,s)>.02)&(z==0),q,z)
r=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41));cl=cv2.erode(cv2.dilate(z,r),r);cl=np.maximum(G(cl,5),0);cl=np.maximum(cl,G(np.maximum(z-cl,0),2.)+cl)
M=load(f'{H}/models/{who}-plain.glb');u=dict(e=1.,j=100.)[who];hd=next(i for i,q in enumerate(M['names']) if q.endswith(':Head'));ib=M['ib'][hd];gy,gx=np.gradient(cl);NR=np.dstack([-gx*k,gy*k,np.ones_like(gx)]);NR/=np.linalg.norm(NR,axis=2,keepdims=True)
def net(reg):
    x0,y0,x1,y1=REG[reg];nx,ny=round((x1-x0)/STEP[reg]),round((y1-y0)/STEP[reg]);gx,gy=np.meshgrid(np.linspace(x0,x1-1,nx+1),np.linspace(y0,y1-1,ny+1));ix,iy=gx.round().astype(int),gy.round().astype(int);p=np.dstack([(gx-a_)/k,(b_-gy)/k,cl[iy,ix]]).reshape(-1,3);
    # never under the skin between its corners either: raised where the lashes would come through
    zz=cl[iy,ix].copy();top=np.where(g,z,-9)[y0:y1,x0:x1]+.0003
    near=np.zeros((N,N),'u1');[cv2.rectangle(near,(e['x'][0]-30,int(min(e['up'],key=lambda q:q[1])[1])-60),(e['x'][1]+30,int(max(e['lo'],key=lambda q:q[1])[1])+20),1,-1) for e in K['eyes']];top=np.where(HM[y0:y1,x0:x1]>.5,top,-9)
    for _ in range(30):
        I_=cv2.remap(zz.astype('f4'),((X[y0:y1,x0:x1]-x0)/(x1-1-x0)*nx).astype('f4'),((Y[y0:y1,x0:x1]-y0)/(y1-1-y0)*ny).astype('f4'),cv2.INTER_LINEAR);d=cv2.dilate(np.maximum(top-I_,0).astype('f4'),np.ones((2*STEP[reg]-1,)*2));
        if d.max()<2e-5:break
        zz+=d[np.minimum(iy-y0,y1-y0-1),np.minimum(ix-x0,x1-x0-1)]*.6
    p[:,2]=zz.reshape(-1);nn=NR[iy,ix].reshape(-1,3);p=p+nn*LIFT[reg];keep=cv2.dilate(g.astype('u1'),np.ones((9,9)))[iy,ix].reshape(-1)>0;I=[]
    used=np.zeros((ny+1,nx+1));al=np.max([im[...,3] for q,n,im in pics if q==reg],0);al=cv2.resize(al,(x1-x0,y1-y0))
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i;q=[a,a+1,a+nx+1,a+nx+2]
            if not keep[q].all() or al[iy[j,i]-y0:iy[j+1,i]-y0+1,ix[j,i]-x0:ix[j,i+1]-x0+1].max()<3:continue
            I+=[[q[0],q[2],q[1]],[q[1],q[2],q[3]]]
    I=np.array(I);us=np.unique(I);re=np.full(len(p),-1);re[us]=np.arange(len(us));I=re[I];p,nn=p[us],nn[us];U=np.c_[(gx.reshape(-1)[us]-x0)/(x1-x0),(gy.reshape(-1)[us]-y0)/(y1-y0)]
    P=(np.c_[p/u,np.ones(len(p))]@ib.T)[:,:3];q=nn@np.linalg.inv(ib[:3,:3]);q/=np.linalg.norm(q,axis=1,keepdims=True);print('  net',reg,len(P),'corners',len(I),'triangles')
    return dict(p=[float('%.5g'%v) for v in P.ravel()],n=np.round(q,2).ravel().tolist(),u=np.round(U,4).ravel().tolist(),i=I.ravel().tolist())
J=dict(cells=cells,sheets={r:net(r) for r in('eyes','cheek','mouth')});json.dump(J,open(f'{H}/plain/{who}-faces.json','w'),separators=(',',':'));print('json',os.path.getsize(f'{H}/plain/{who}-faces.json'))
