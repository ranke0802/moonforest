# how far the new head is from the generated one, at his real size
import bpy
import pickle,sys,numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
d=pickle.load(open('geo2.pkl','rb'));V,G,F1,face,nf=d['V'],d['G'],d['F1'],d['face'],d['nface'];new=pickle.load(open('new.pkl','rb'));NV,NF=new['V'],new['F'][:len(G)]
A=BVHTree.FromPolygons([tuple(v) for v in V],[tuple(map(int,t)) for t in F1]);B=BVHTree.FromPolygons([tuple(v) for v in NV],[tuple(map(int,t)) for t in NF]);r=np.random.RandomState(0)
def far(P,F,T,n):
    t=F[r.randint(len(F),size=n)];b=r.dirichlet((1,1,1),n);q=(P[t]*b[...,None]).sum(1);D=np.array([T.find_nearest(Vector(x))[3] for x in q])*1000;return D
mv=np.linalg.norm(NV[:len(V)]-V,axis=1)>1e-6;fi=np.arange(nf);still=~mv[NF[:nf]].any(1);un=((V-[-.004,1.675,.012])/.305+[0,.4575,0]);print('neck triangles evened',int((~still).sum()),'highest m',V[NF[:nf][~still]][...,1].max().round(3),'chin m',V[(un[:,2]>.17)&(un[:,1]<.2)][:,1].min().round(3),'most mm',(np.linalg.norm(NV[:len(V)]-V,axis=1)[np.unique(NF[:nf])]*1000).max().round(2))
sF=NF[:nf][still]
for nm,x in(('face (all but the evened neck), new to original',far(NV,sF,A,60000)),('hair, new to original',far(NV,NF[nf:],A,60000)),('hair, original to new',far(V,F1[~face],B,60000))):print(nm,'largest %.4f mm, mean %.4f, 99%% %.3f'%(x.max(),x.mean(),np.percentile(x,99)))
print('face triangles as they were',int(still.sum()),'of',nf)
