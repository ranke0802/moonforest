# brows.py innkeeper stage : her brows in the colour they have in the shipped model (their paint of 2026-12-28 was made with files that are gone)
from base import *
import pickle
from scipy.spatial import cKDTree
from cast import CAST
n,s=sys.argv[1:3];D='/tmp/hd/g/'+n;P,U=[np.fromfile(D+'/p1.%s'%e,'f4').reshape(-1,k).astype(float) for e,k in(('pos',3),('uv',2))];F=np.fromfile(D+'/p1.idx','u4').reshape(-1,3).astype(int);t=cv2.imread(D+'/tex1.png');O=HERE+'/w/%s-%s'%(n,s);q=pickle.load(open(O+'.pkl','rb'));h=q['parts']['head'];pic=cv2.imread(O+'.png').astype('f4');T=pic.shape[0]
_,Q,B=ras(np.c_[h['U']*T,np.zeros(len(h['U']))],h['F'],T,T);f=h['kind']=='face';hit=(Q>=0)&f[np.maximum(Q,0)];X=(h['P'][h['F'][Q[hit]]]*B[hit][...,None]).sum(1);R=(X-q['at'])/q['S'];m=np.zeros(len(X))
for x,y,rx,ry in CAST[n]['keep']:
    if .025>ry>.02 and y>.5:m=np.maximum(m,1-ss(.85,1.1,np.sqrt(((R[:,0]-x)/rx/1.35)**2+((R[:,1]-y)/ry/1.35)**2)))
m*=R[:,2]>.2;i=np.flatnonzero(m>0);j=np.repeat(np.arange(len(F)),60);b=np.random.default_rng(1).dirichlet((1,1,1),len(j));p1=(P[F[j]]*b[...,None]).sum(1);c1=samp(t,(U[F[j]]*b[...,None]).sum(1)).astype(float);dd,k=cKDTree(p1).query(X[i],k=4);w=np.exp(-(dd/.0004)**2)+1e-9;c=(c1[k]*w[...,None]).sum(1)/w.sum(1)[:,None];ok=dd[:,0]<.0012;yy,xx=np.nonzero(hit);g=(m[i]*ok)[:,None];pic[yy[i],xx[i]]=pic[yy[i],xx[i]]*(1-g)+c*g;cv2.imwrite(O+'.png',pic.clip(0,255).round().astype('u1'));print('brows: texels',int(ok.sum()))
