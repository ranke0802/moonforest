import re,sys
s=open('rig.py').read();s=s[:s.index('# ---- written out')]
s+='''
E=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0);l0=np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1);worst=np.zeros(len(E));wh=['']*len(E)
for n,(at,rt,dy,end) in frames.items():
    for tm in np.linspace(0,end,16):
        q,h=at(tm);X=skin(world(q,h*ratio));g=np.linalg.norm(X[E[:,0]]-X[E[:,1]],axis=1)-l0
        k=np.where(g>worst)[0];worst[k]=g[k]
        for z in k[g[k]>.03]:wh[z]=n
o=np.argsort(-worst)[:8];print(who,'edges over 3 cm:',int((worst>.03).sum()),[(round(float(worst[z]),3),wh[z],(P[E[z,0]]/H).round(2).tolist()) for z in o])
'''
exec(s)
