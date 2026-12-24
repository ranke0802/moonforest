# nose2.py : the nose line for src/v03/nose-line.js. The one side is the ridge line of his own picture (traced), as thin and as pale; the other its mirror about the nose's crest.
from texl import *
import pickle
S,EYE,MID,Z0,eye=.305,1.675,-.004,.012,.4575
sel=(p[:,2]>.17)&(p[:,0]>-.075)&(p[:,0]<-.015)&(p[:,1]>.335)&(p[:,1]<.47)&(lum>95);x,y,l,cc_=p[sel,0],p[sel,1],lum[sel],c[sel]
rows=[]
for y0 in np.arange(.340,.462,.006):
    m=abs(y-y0)<.004;f=m&(l<.972*np.median(l[m]))&(abs(x+.045)<.02)
    if f.sum()>5:w=(np.median(l[m])-l[f]);rows.append((y0,(x[f]*w).sum()/w.sum(),x[f].std(),np.percentile(l[f],20)/np.median(l[m]),*np.percentile(cc_[f],20,axis=0)))
rows=np.array(rows);print(np.round(rows,3))
d=pickle.load(open('geo2.pkl','rb'));V=d['raw'].astype('f4');F=d['F1'].astype('i4');k=3000;W_,H_=int(.2*k),int(.2*k);Zz,Qq,_=ras(np.stack([(V[:,0]+.12)*k,(.48-V[:,1])*k,V[:,2]*k],1),F,W_,H_);dep=cv2.GaussianBlur(np.where(Qq>=0,Zz,0)/k,(0,0),5);hv=np.where(Qq>=0,Zz,0)/k
crest=[];
for y0 in rows[:,0]:r=dep[int((.48-y0)*k)];crest.append((int(.03*k)+np.argmax(r[int(.03*k):int(.17*k)]))/k-.12)
print('crest',np.round(crest,3));pickle.dump((rows,np.array(crest),dep,hv,k),open('ridge.pkl','wb'))
