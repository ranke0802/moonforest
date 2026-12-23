# handtip_j.py : a corner of the leather hem had stayed on each of Joachim's hands and stood out as a thorn when an arm moved. Drawn into the glove. Once per mesh.
import pickle,numpy as np,tassetw
from scipy.spatial import cKDTree
M=pickle.load(open('j-mesh.pkl','rb'));D=pickle.load(open('j-rig.pkl','rb'));nm=list(D['name']);B=M['body'];W,P=B['W'],B['P']
if B.get('handtip'):raise SystemExit('done before')
lea,off,r=tassetw.shell(B,W,nm);h=sum(W[:,i] for i,n in enumerate(nm) if 'Hand' in n)>.5
for sg in(1,-1):
    k=h&(P[:,0]*sg>0);bad=k&lea&(P[:,0]*sg<.2175)&(P[:,1]>.750)&(P[:,1]<.79)&(P[:,2]>.078)&(P[:,2]<.108);good=np.flatnonzero(k&~lea);d,i=cKDTree(P[good]).query(P[bad]);n=good[i]
    for q in('P','rest','N'):B[q][bad]=B[q][n]
    B['uv'][bad]=B['uv'][n];print('side',sg,int(bad.sum()),'moved mm up to',(d.max()*1000).round(1))
B['handtip']=1;pickle.dump(M,open('j-mesh.pkl','wb'))
