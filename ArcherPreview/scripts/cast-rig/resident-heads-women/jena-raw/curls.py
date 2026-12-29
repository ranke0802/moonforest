# curls.py : the long curls before the ears follow the shoulders in their lower part. Weights alone.
from base import *
import pickle
def share(P,top=1.605,low=1.535,most=.55):return ss(top,low,P[:,1])*most
def hold(h,names,hang,top=1.605,low=1.535,most=.55):
    P=h['P'].astype(float);J=len(names);W=np.zeros((len(P),J));np.add.at(W,(np.repeat(np.arange(len(P)),4),h['J'].astype(int).ravel()),h['W'].ravel());k=share(P,top,low,most)*hang;t=np.zeros(J);t[names.index('mixamorig:Spine2')]=.7;t[names.index('mixamorig:Neck')]=.3;W=W*(1-k)[:,None]+t[None]*k[:,None];j=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,j,1);w=np.where(w<.004,0,w);w/=w.sum(1,keepdims=True);h['J']=np.where(w>0,j,0).astype(h['J'].dtype);h['W']=w.astype(h['W'].dtype)
def hanging(h,hair):
    # hair in front of the ears that hangs free under the jaw
    P=h['P'].astype(float);_,w=weld(P,2e-6);K=w.max()+1;a=np.zeros(K,bool);a[w[h['F'][hair]].ravel()]=1;b=np.zeros(K,bool);b[w[h['F'][~hair]].ravel()]=1;return (a&~b)[w]&(P[:,2]>.055)&(np.abs(P[:,0])>.055)&(P[:,1]<1.62)
