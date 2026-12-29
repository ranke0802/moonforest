# samef.py : the new sheets against the shipped ones on the face itself: the same places, their colours
import sys;sys.path.insert(0,'/home/claude/heads3')
from base import *
import pickle
from scipy.spatial import cKDTree
for n,h,s in(('chief',2,'n20'),('valtan',2,'n20'),('innkeeper',2,'n20-drawn'),('elder',3,'n18-drawn'),('halian',3,'n20-drawn'),('herbalist',3,'jht20000')):
    D='/tmp/hd/g/'+n
    if not os.path.exists(D+'/info.json'):os.system('node /home/claude/heads3/geodump.mjs /home/claude/agents/heads/ref/%s-head.glb %s >/dev/null'%(n,D))
    i=[k for k,p in enumerate(json.load(open(D+'/info.json'))['parts']) if p['material'].endswith('-head')][0];os.path.exists(D+'/tex%d.png'%i) or os.system('node /home/claude/heads3/unktx.mjs %s/tex%d.ktx2 %s/tex%d.png >/dev/null'%(D,i,D,i))
    P,U=[np.fromfile(D+'/p%d.%s'%(i,e),'f4').reshape(-1,k).astype(float) for e,k in(('pos',3),('uv',2))];F=np.fromfile(D+'/p%d.idx'%i,'u4').reshape(-1,3).astype(int);t=cv2.imread(D+'/tex%d.png'%i)
    w='/home/claude/heads%d/w/%s-'%(h,n);q=pickle.load(open(w+s.replace('-drawn','')+'.pkl','rb'))['parts']['head'];t2=cv2.resize(cv2.imread(w+s+'.png'),(1024,1024),interpolation=cv2.INTER_AREA);f=q['kind']=='face';b=np.random.default_rng(0).dirichlet((1,1,1),f.sum()*3);i2=np.repeat(np.flatnonzero(f),3);p=(q['P'][q['F'][i2]]*b[...,None]).sum(1);c2=samp(t2,(q['U'][q['F'][i2]]*b[...,None]).sum(1)).astype(float)
    b1=np.random.default_rng(1).dirichlet((1,1,1),len(F)*24);j=np.repeat(np.arange(len(F)),24);p1=(P[F[j]]*b1[...,None]).sum(1);c1=samp(t,(U[F[j]]*b1[...,None]).sum(1)).astype(float);dd,k=cKDTree(p1).query(p);g=dd<.0007;d=np.abs(c1[k[g]]-c2[g]).max(1);print('%-10s face places %d, colour off: middle %.0f 90%% %.0f 99%% %.0f, mean step R,G,B %s'%(n,g.sum(),*np.percentile(d,(50,90,99)),(c2[g]-c1[k[g]]).mean(0)[::-1].round(1)))
