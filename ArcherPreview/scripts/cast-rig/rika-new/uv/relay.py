# relay.py in.glb out.glb [R] [cell] [height of the new picture] [mat] [ring] : the pieces of her head's painting laid anew, so that no light skin lies within R dots of dark hair of ANOTHER piece. Every dot is moved as it is (whole dots, quarter turns);
# the mesh keeps its corners, only their places in the painting change. Then the room between the pieces is filled with the colour of the nearest one.
# Why: seen from 3 m and more the graphics chip reads smaller copies of the painting (1/8, 1/16), in which neighbours run together: skin beside hair gave thin dark lines along every seam of her face.
import sys,time;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from charts import *
import cv2
from scipy.fft import rfft2,irfft2
src,out=sys.argv[1:3];R=int(sys.argv[3]) if len(sys.argv)>3 else 48;C=int(sys.argv[4]) if len(sys.argv)>4 else 4;t0=time.time();NH=int(sys.argv[5]) if len(sys.argv)>5 else 0;MAT=int(sys.argv[6]) if len(sys.argv)>6 else 0;RING=int(sys.argv[7]) if len(sys.argv)>7 else 1
j,B=load(src);prim=next(p for p in j['meshes'][0]['primitives'] if p['material']==MAT);uvi=prim['attributes']['TEXCOORD_0'];uv=acc(j,B,uvi).astype('f8');tri=acc(j,B,prim['indices']).reshape(-1,3).astype('i8');T,im=picture(j,B,prim['material']);H,W=T.shape[:2]
own=pieces(uv,tri);n=own.max()+1;M=fill((H,W),uv,tri,own);L=T.astype('f4')@np.float32([.299,.587,.114]);LIGHT=165
corner=np.full(len(uv),-1);corner[tri.ravel()]=np.repeat(own,3)
# pieces too thin to own a dot: they are given the dots under their corners
P=uv*[W,H];EDGE=3# dots of the old picture round a piece that go with it
info=[];ys,xs=np.nonzero(M>=0);k=M[ys,xs];o=np.argsort(k,kind='stable');ys,xs,k=ys[o],xs[o],k[o];st=np.searchsorted(k,np.arange(n+1))
for i in range(n):
    c=P[corner==i];x0,y0=np.floor(c.min(0)).astype(int);x1,y1=np.ceil(c.max(0)).astype(int);x0-=EDGE;y0-=EDGE;x1+=EDGE;y1+=EDGE;w,h=x1-x0,y1-y0
    m=np.zeros((h,w),bool);a,b=st[i],st[i+1];m[ys[a:b]-y0,xs[a:b]-x0]=True
    for q in c:# the dots under the corners belong to it as well
        m[min(h-1,int(q[1]-y0)),min(w-1,int(q[0]-x0))]=True
    # colours: the old picture under the piece and EDGE dots round it (wrapped at the picture's edge), never another piece's own
    Y=np.arange(y0,y1)%H;X=np.arange(x0,x1)%W;t=T[Y][:,X];q=M[Y][:,X];g=cv2.dilate(m.astype('u1'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*EDGE+1,)*2)).astype(bool)&((q<0)|(q==i)) if RING else m.copy()
    l=L[Y][:,X];s=m&(l>LIGHT);d=m&~(l>LIGHT);sh=s.sum()/max(1,m.sum())
    if sh<.05:s=np.zeros_like(s)# some light dots in a lock
    if sh>.97:d=np.zeros_like(d)# the mouth's line, a mark
    info.append(dict(i=i,x0=x0,y0=y0,m=m,t=t,g=g,s=s,d=d,area=int(m.sum()),light=sh))
print('pieces',n,'own %.1f %% of the picture'%(100*(M>=0).mean()),'%.1f s'%(time.time()-t0))
# ---- places: a grid of C dots; three maps of what lies there already: bodies (no two within 2*EDGE dots), light and dark (no two of them within R)
NH=NH or H;GW,GH=W//C,NH//C
def cells(m,grow):
    # the cells a mask touches when it is made `grow` dots wider; the mask's own first dot lies at a whole cell
    p=int(np.ceil(grow/C))*C if grow else 0;h,w=m.shape;hh,ww=-(-(h+2*p)//C)*C,-(-(w+2*p)//C)*C;z=np.zeros((hh,ww),'u1');z[p:p+h,p:p+w]=m
    if grow:z=(cv2.distanceTransform(1-z,cv2.DIST_L2,5)<=grow).astype('u1')
    return z.reshape(hh//C,C,ww//C,C).max((1,3)).astype('f4'),p//C
F=lambda a:rfft2(a,s=(GH,GW),workers=2)
def put(z,shape):
    a=np.zeros(shape,'f4');a[:z.shape[0],:z.shape[1]]=z;return a
OB=np.zeros((GH,GW),'f4');OS=OB.copy();OD=OB.copy()
def add(O,z,y,x):
    h,w=z.shape;yy=(np.arange(h)+y)%GH;xx=(np.arange(w)+x)%GW;O[np.ix_(yy,xx)]=np.maximum(O[np.ix_(yy,xx)],z)
rank=lambda q:(0 if q['light']>.9 else 1 if q['light']>.02 else 2,-q['area']);order=sorted(info,key=rank);YY,XX=np.mgrid[0:GH,0:GW]
fail=[]
for num,q in enumerate(order):
    kind=rank(q)[0];fb,fs,fd=(F(o) for o in(OB,OS,OD));best=None
    for r in range(4):
        m,s,d=(np.rot90(q[e],r) for e in 'msd')
        b,_=cells(m,0);h,w=b.shape
        if h>GH or w>GW:continue
        hit=irfft2(fb*np.conj(F(b)),s=(GH,GW),workers=2)
        if d.any():hit+=irfft2(fs*np.conj(F(cells(d,0)[0])),s=(GH,GW),workers=2)
        if s.any():hit+=irfft2(fd*np.conj(F(cells(s,0)[0])),s=(GH,GW),workers=2)
        free=hit<.5;free[GH-h+1:]=False;free[:,GW-w+1:]=False
        if not free.any():continue
        cost=np.maximum(YY+h,(XX+w)*1.0)*1000+YY+XX if kind<2 else (GH-YY)*1000+(GW-XX)# skin grows from one corner, hair comes from the other side
        cost=np.where(free,cost,1e12);a=int(cost.argmin());c=cost.flat[a]
        if best is None or c<best[0]:best=(c,r,a//GW,a%GW)
    if best is None:fail.append(q);continue
    c,r,y,x=best;q['r'],q['at']=r,(y*C,x*C);m,s,d=(np.rot90(q[e],r) for e in 'msd')
    z,p=cells(m,2*EDGE);add(OB,z,y-p,x-p)
    if s.any():z,p=cells(s,R);add(OS,z,y-p,x-p)
    if d.any():z,p=cells(d,R);add(OD,z,y-p,x-p)
print('laid',len(order)-len(fail),'no place for',[(q['i'],q['area'],round(q['light'],2)) for q in fail][:20],'%.1f s'%(time.time()-t0))
if fail:sys.exit(3)
# ---- the new picture
N=np.zeros((NH,W,3),'u1');G=np.zeros((NH,W),bool);IN=np.zeros((NH,W),bool);nuv=uv.copy()
for q in info:
    r=q['r'];y,x=q['at'];m,g=np.rot90(q['m'],r),np.rot90(q['g'],r);t=np.rot90(q['t'],r);h,w=m.shape;h0,w0=q['m'].shape
    Yy=(np.arange(h)+y)%NH;Xx=(np.arange(w)+x)%W;V=np.ix_(Yy,Xx);g=g&~IN[V];N[V]=np.where(g[...,None],t,N[V]);G[V]|=g;IN[V]|=m
    c=corner==q['i'];px=P[c,0]-q['x0'];py=P[c,1]-q['y0']
    for _ in range(r):px,py,w0,h0=py,w0-px,h0,w0# a quarter turn as np.rot90 has it: what was at (x,y) of a w0 x h0 picture lies at (y, w0-x)
    nuv[c]=np.stack([(px+x)/W,(py+y)/NH],1)
assert nuv.min()>=0 and nuv.max()<=1,(nuv.min(),nuv.max())
from scipy.ndimage import distance_transform_edt
pad=128;big=np.pad(G,pad,mode='wrap');idx0=distance_transform_edt(~big,return_distances=False,return_indices=True);idx=idx0[:,pad:-pad,pad:-pad];N=N[(idx[0]-pad)%NH,(idx[1]-pad)%W]
# far from every piece the filling is made soft: it packs smaller, and the small copies see the same
yy,xx=np.mgrid[-pad:NH+pad,-pad:W+pad];far=np.hypot(idx0[0]-pad-yy,idx0[1]-pad-xx)[pad:-pad,pad:-pad];soft=np.pad(N,((64,64),(64,64),(0,0)),mode='wrap');soft=cv2.GaussianBlur(soft,(0,0),9)[64:-64,64:-64];k=np.clip((far-7)/9,0,1)[...,None];N=(N*(1-k)+soft*k+.5).astype('u1')
# ---- into the file: the picture and the places, nothing else
a=j['accessors'][uvi];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);assert not v.get('byteStride') and a['componentType']==5126;f=nuv.astype('<f4');B[o:o+f.nbytes]=f.tobytes()
if 'min' in a:a['min']=f.min(0).tolist();a['max']=f.max(0).tolist()
png=cv2.imencode('.png',N[...,::-1],[cv2.IMWRITE_PNG_COMPRESSION,9])[1].tobytes();v=j['bufferViews'][j['images'][im]['bufferView']];o=v.get('byteOffset',0);old=v['byteLength'];end=min(len(B),o+old+(-old%4));p=png+b'\0'*(-len(png)%4);shift=len(p)-(end-o);B[o:end]=p
for w in j['bufferViews']:
    if w is not v and w.get('byteOffset',0)>o:w['byteOffset']+=shift
v['byteLength']=len(png);j['images'][im]['mimeType']='image/png';j['buffers'][0]['byteLength']=len(B);t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4)
open(out,'wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(t)+len(B),len(t),0x4E4F534A)+t+struct.pack('<II',len(B),0x004E4942)+bytes(B));print(out,'picture',old,'->',len(png),'%.1f s'%(time.time()-t0))
