# cut.py [files folder] : cuts every painted cell of leaves (src/v03/look/files/leaves.webp, made by paint.py) out of its card and prints the rows of src/v03/look/trees-cut.js. Needs numpy, scipy, Pillow; two minutes. Run it whenever the cells are painted anew.
# A card keeps four corners. Two of them stay on the diagonal along which the chip folds the whole card (its light is laid over two triangles: so it lies on the cut one as on the whole one), one lies on either side of it. A corner may stand outside the
# card where the picture, which begins anew there, is empty. The cheapest card is the one for which the chip paints least: its area, and half a square of dots along every edge of both triangles, for a card of SIZE dots.
import sys,os,hashlib
import numpy as np
from PIL import Image
from scipy.ndimage import maximum_filter
from scipy.spatial import ConvexHull
S=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/v03/look/files');n=256
CELLS=['oak-a','oak-b','lime-a','lime-b','birch-a','birch-b','beech-a','beech-b','bloom-a','bloom-b','fir-a','fir-b','bush-a','bush-b','fern-a','fern-b']+[None]*10+['fir-c','twigs']
# how much of an outline counts (the chip shows nothing below a tenth); texels that stay free round it (the smaller copies of the picture are softer), and round what is painted beyond the card; how far out a corner may stand
SEEN,ROUND,SPARE,FAR,SIZE,ROOT=.1,4.,6,1.8,36,.40
a=np.asarray(Image.open(os.path.join(S,'leaves.webp')).convert('RGB'))
def cell(l):X=(l%4)*n*2+n;Y=(l//4)*n;return a[Y:Y+n,X:X+n,0][::-1]
def hull(m):
    y,x=np.where(m);p=np.concatenate([np.stack([x+i,y+j],1) for i in(0,1) for j in(0,1)]).astype(float);h=p[ConvexHull(p).vertices];k=np.arange(32)/32*2*np.pi
    q=np.clip((h[:,None,:]+ROUND*np.stack([np.cos(k),np.sin(k)],1)[None]).reshape(-1,2),0,n);return q[ConvexHull(q).vertices]/n*2-1
def beyond(l):   # one point for every little square outside the card in which something is painted, or that lies close to what is painted at the card's own edge: there the edge itself has to cut
    m=cell(l)>=.06*255;t=maximum_filter(np.tile(m,(3,3)),size=2*SPARE+1,mode='constant');t[n:2*n,n:2*n]=False;y,x=np.where(t);p=np.stack([(x+.5-n)/n*2-1,(y+.5-n)/n*2-1],1);p=p[(np.abs(p)<=FAR+.02).all(1)];near=(np.abs(p)<1.07).all(1);g=np.floor(p*42).astype(int);return np.concatenate([p[near],p[np.unique(g[:,0]*1000+g[:,1],return_index=True)[1]]])   # (right beside the card every single one)
def painted(A,B,C):   # A, B, C: rows of corners; what the chip paints for each triangle
    d=lambda p,q:np.hypot(*(p-q).T);f=SIZE/2;return np.abs((B-A)[:,0]*(C-A)[:,1]-(B-A)[:,1]*(C-A)[:,0])/2*f*f+4/np.pi*(d(A,B)+d(B,C)+d(C,A))*f+4
def cut(l,k,steps=140):
    h=hull(cell(l)>=SEEN*255);on=lambda t:np.stack([-k+(1+k)*(t+1)/2,t],-1);u=np.array([1+k,2.]);u/=np.linalg.norm(u);r=np.array([u[1],-u[0]]);side=(h-on(-1.))@r;at=[]
    for i in range(len(h)):
        j=(i+1)%len(h)
        if side[i]*side[j]<=0 and side[i]!=side[j]:at.append((h[i]+(h[j]-h[i])*side[i]/(side[i]-side[j]))[1])
    T0=np.append(np.arange(-FAR,min(at)-.004,2*FAR/steps/1.5),-1.);T1=np.append(np.arange(max(at)+.004,FAR,2*FAR/steps/1.5),1.);T0=T0[T0<=min(at)+1e-6];T1=T1[T1>=max(at)-1e-6];A=np.repeat(on(T0),len(T1),0);C=np.tile(on(T1),(len(T0),1));L=np.linalg.norm(C-A,axis=1);cost=0;out=[]
    for s in(1,-1):
        H=h[side*s>1e-9];w=r*s;ia=np.array([np.arctan2((H-p)@w,(H-p)@u).max() for p in on(T0)]);ic=np.array([np.arctan2((H-p)@w,(p-H)@u).max() for p in on(T1)]);ia=np.repeat(ia,len(T1));ic=np.tile(ic,len(T0));ok=ia+ic<np.pi-.05
        x=np.where(ok,L*np.sin(ic)/np.where(ok,np.sin(ia+ic),1),9);B=A+x[:,None]*(np.cos(ia)[:,None]*u+np.sin(ia)[:,None]*w);cost=cost+np.where(ok&(np.abs(B)<=FAR).all(1),painted(A,B,C),1e9);out.append(B)
    whole=np.array([[-k,-1],[k,-1],[1,1],[-1,1]],float);w=whole[:,None];most=float(painted(w[0],w[1],w[2])[0]+painted(w[0],w[2],w[3])[0]);far=beyond(l)
    for i in np.argsort(cost):
        if cost[i]>=most:break
        q=np.array([A[i],out[0][i],C[i],out[1][i]])
        if np.abs(q).max()>1:
            e=np.roll(q,-1,0)-q
            if ((e[None,:,0]*(far[:,None,1]-q[None,:,1])-e[None,:,1]*(far[:,None,0]-q[None,:,0]))>=0).all(1).any():continue
        return q,cost[i]/most
    return whole,1.
say=lambda v:'0' if abs(v)<5e-5 else ('%.3f'%v).rstrip('0').rstrip('.').replace('0.','.',1) if abs(v)<1 else ('%.3f'%v).rstrip('0').rstrip('.')
if __name__=='__main__':
    print('PAINTED',hashlib.sha1(open(os.path.join(S,'leaves.webp'),'rb').read()).hexdigest()[:12])
    for l,name in enumerate(CELLS):
        if not name:continue
        q,c=cut(l,ROOT if name=='twigs' else 1.);print(f" '{name}':[{','.join(say(v) for v in q.reshape(-1))}],   // {c:.2f}",flush=True)
