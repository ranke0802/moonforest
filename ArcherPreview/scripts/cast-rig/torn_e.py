import pickle,numpy as np,capew
M=pickle.load(open('e-mesh.pkl','rb'));D=pickle.load(open('e-rig.pkl','rb'));nm=list(D['name']);B=M['body'];P,I=B['rest'],B['i'];pt=np.rint(B['part']).astype(int)
v=capew.violet(B);W=capew.weights(P,B['part'],B['W'],nm,mesh=B);n0=B['W'].shape[1]
def pose(sg,t,o):
    k=n0 if sg>0 else n0+2;a=np.array(D['BB'])[nm.index('LeftArm' if sg>0 else 'RightArm')][:3,3];R=np.array([[1,0,0],[0,np.cos(-t),-np.sin(-t)],[0,np.sin(-t),np.cos(-t)]]);o=sg*o;Z=np.array([[np.cos(o),-np.sin(o),0],[np.sin(o),np.cos(o),0],[0,0,1]]);d=P-a;Q=P.copy()
    kf=k if t>=0 else k+1;Q=Q+W[:,kf:kf+1]*((d@(Z@R).T)-d);ko=k+1 if t>=0 else k;return Q+W[:,ko:ko+1]*((d@Z.T)-d)
bad=np.zeros(len(I));E=np.stack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]],1);l0=np.linalg.norm(P[E[...,0]]-P[E[...,1]],axis=-1)
for sg in(1,-1):
    for t,o in((.75,0),(.75,.7),(-.9,0),(-.6,.7),(0,.8)):
        Q=pose(sg,t,o);l1=np.linalg.norm(Q[E[...,0]]-Q[E[...,1]],axis=-1);bad=np.maximum(bad,((l1>.016)*l1/np.maximum(l0,.004)).max(1))
s=np.flatnonzero(bad>2.);out=B['capeout'][I].all(1);print('torn',len(s),'outer',out[s].sum())
for i in s[np.argsort(-bad[s])][:22]:print(round(bad[i],1),'outer' if out[i] else 'inner',P[I[i]].mean(0).round(3),'v',v[I[i]].astype(int),'w',W[I[i]][:,n0:].sum(1).round(2),'cloth',W[I[i]][:,nm.index('cloth_cape')].round(2))
