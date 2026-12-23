# Which triangles close the skirt from within (a floor at the hem, a disc at the thighs): not drawn on the horse. They go last in the list.
import numpy as np
from cloth import comps
from cage import Q,W,wq,R,MID,TOP,LOW,C,M,F
full=comps(W,len(Q));disc=np.zeros(len(Q),bool)
for g in np.unique(full[wq>0]):
    m=full==g
    if 40<m.sum()<900 and Q[m][:,1].max()<.70:disc|=m
a=np.arctan2(Q[:,0]-MID[0],Q[:,2]-MID[1])/(2*np.pi)*C%C;v=np.clip((TOP-Q[:,1])/(TOP-LOW)*(M-1),0,M-1);r=np.hypot(Q[:,0]-MID[0],Q[:,2]-MID[1])
deep=(wq>.5)&(r<R[np.round(v).astype(int),np.round(a).astype(int)%C]-.045)&(Q[:,1]>.34)&(Q[:,1]<.60)
floor=deep[W].any(1)|disc[W].all(1);hidden=deep|disc
if __name__=='__main__':
    order=np.argsort(floor,kind='stable');I=F['I'][order];n=int(floor.sum());print('floor triangles',n,'corners',hidden.sum());I.astype('u4').tofile('f-I.bin');open('floor.txt','w').write(str(n*3))
    # nothing seen from outside is among them: rays from around
