from labj import *
import pickle
ix=R.ix;nj=len(R.joints);W2=WO.copy()
sz=np.bincount(comp);green=(col[:,1]>col[:,2]+17)&(col[:,0]-col[:,1]<13);steel=(col.max(1)-col.min(1)<27)&(col.max(1)>118)
def row(**k):
    r=np.zeros(nj)
    for n,v in k.items():r[ix[n]]=v
    return r/r.sum()
info=[]
for c in range(nc):
    q=comp==c;lo,hi=Q[q].min(0),Q[q].max(0);g=green[q].mean();s=steel[q].mean();ce=(lo+hi)/2;mean=WO[q].mean(0);nm=None
    side='Left' if ce[0]>0 else 'Right'
    if g>.5 and hi[1]<1.45 and lo[1]>.9 and ce[2]<-.03:            # the scarf's tails: down the back, never with the arms
        t=ss(1.05,1.32,y[q]);W2[q]=0;W2[q,ix['Spine2']]=t;W2[q,ix['Spine1']]=1-t;nm='tail'
    elif g>.4 and lo[1]>1.28:                                      # the scarf round his neck
        t=ss(1.37,1.47,y[q])*.45;W2[q]=0;W2[q,ix['Neck']]=t;W2[q,ix['Spine2']]=1-t;nm='scarf'
    elif ce[1]>1.05 and abs(ce[0])<.05 and s>.4 and ce[2]>.05:W2[q]=row(Spine2=.55,Spine1=.45);nm='breastplate'
    elif s>.45 and abs(ce[0])>.24 and .84<ce[1]<1.1 and hi[1]-lo[1]>.12:W2[q]=row(**{side+'ForeArm':1});nm='bracer'
    elif .94<ce[1]<1.04 and hi[1]-lo[1]<.12 and abs(ce[0])<.18:W2[q]=row(Hips=1);nm='belt'
    elif ce[1]>1.25 and .06<abs(ce[0])<.17 and hi[1]-lo[1]>.1 and sz[c]<200 and g<.3 and s<.4:
        W2[q]=WO[q];W2[q,ix[side+'Arm']]*=.35;W2[q]/=W2[q].sum(1,keepdims=True);nm='strap'
    elif sz[c]<=130 and (hi-lo).max()<.24 and (mean.max()>.74 or sz[c]<40 or s>.45) and not(.4<ce[1]<.7 and s<.4 and sz[c]>90):
        # buckles, plates, pouches: one piece, one motion
        top=np.argsort(-mean)[:3];r=np.zeros(nj);r[top]=mean[top];W2[q]=r/r.sum();nm='piece'
    if nm!='piece' and nm:info.append((nm,c,int(sz[c]),np.round(ce,2).tolist()))
print(info)
# hidden pieces under the belt keep the belt's motion near it
o=np.argsort(-W2,1)[:,:4];V=np.take_along_axis(W2,o,1);V[V<.004]=0;V/=V.sum(1,keepdims=True)
B=R.bind.copy();HEAD=1.0;kh=np.clip(W2[:,ix['Head']]+(comp==58),0,1)*ss(1.40,1.47,y);nk=np.array([0,1.455,.02]);Q2=Q+(Q-nk)*((HEAD-1)*kh)[:,None]
loc=list(R.loc)
for n in('HeadTop_End','headfront'):
    i=R.joints[ix[n]];loc[i]=(loc[i][0]*HEAD,loc[i][1],loc[i][2]);B[ix[n]][:3,3]=B[ix['Head']][:3,3]+(B[ix[n]][:3,3]-B[ix['Head']][:3,3])*HEAD
pickle.dump(dict(P=Q2[w]/100,B=B,loc=loc,J=o,W=V,w=w,Q=Q),open('j1.pkl','wb'))
