# sleevetop_e.py : Elena's sleeves go on up under the cape to the shoulder, narrowing, and close there. They had ended 10 cm below it, so a raised arm
# hung in the air beside her (seen in the casting clips, 2026-12-23). Once per mesh.
import pickle,numpy as np
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body'];D=pickle.load(open('e-rig.pkl','rb'));nm=list(D['name']);BB=np.array(D['BB'],float)
if S.get('sleevetop'):raise SystemExit('done before')
P=S['P'];pt=np.rint(S['part']).astype(int);I=S['i']
for sg,s in((1,'Left'),(-1,'Right')):
    a,f=[BB[nm.index(s+k)][:3,3] for k in('Arm','ForeArm')];ax=(f-a)/np.linalg.norm(f-a);sl=np.flatnonzero((pt==2)&(P[:,0]*sg>0));t=(P[sl]-a)@ax
    # its open upper edge
    key=np.round(P*1e5).astype(int);_,vid=np.unique(key,axis=0,return_inverse=True);vid=vid.ravel();F=I[np.isin(I,sl).all(1)];e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);k=np.sort(vid[e],1);_,iv,ct=np.unique(k,axis=0,return_inverse=True,return_counts=True);be=e[ct[iv.ravel()]==1];tt=(P-a)@ax;be=be[tt[be].mean(1)<t.min()+.03]
    ring=np.unique(be);c0=P[ring].mean(0);t0=(c0-a)@ax;r0=np.linalg.norm(P[ring]-c0,axis=1);print(s,'edge',len(be),'points',len(ring),'at',round(t0,3),'radius',r0.min().round(3),r0.max().round(3),'centre off the bone',np.linalg.norm(c0-a-t0*ax).round(3))
    ix={v:i for i,v in enumerate(ring)};prev=ring;o=len(P)
    rows=[(t0*.55,.86),(t0*.12,.66),(-.022,.36)];add={q:[] for q in('P','N','rest','W','uv','clean','syn','part')};idx=[];last=None
    for j_,(tn,k_) in enumerate(rows):
        g=(tn-0)/t0 if t0 else 0;cen=a+ax*tn+(c0-a-t0*ax)*max(0,min(1,tn/t0))*.8;d=P[ring]-c0;d=d-(d@ax)[:,None]*ax;q=cen+d*k_;n=d/np.linalg.norm(d,axis=1,keepdims=True)-ax*(.15+.35*j_);n/=np.linalg.norm(n,axis=1,keepdims=True)
        w=np.zeros((len(ring),S['W'].shape[1]));w[:,nm.index(s+'Arm')]=1
        for name,v in(('P',q),('N',n),('rest',q),('W',w)):add[name].append(v)
        for name in('uv','clean','syn','part'):add[name].append(S[name][ring])
        base=o+j_*len(ring)
        for x_,y_ in be:
            lo=(x_,y_) if j_==0 else (base-len(ring)+ix[x_],base-len(ring)+ix[y_]);hi=(base+ix[x_],base+ix[y_]);idx+=[[lo[1],lo[0],hi[0]],[lo[1],hi[0],hi[1]]]
    b=o+(len(rows)-1)*len(ring);top=o+len(rows)*len(ring);cen=a-ax*.032;w=np.zeros((1,S['W'].shape[1]));w[0,nm.index(s+'Arm')]=1
    for name,v in(('P',cen[None]),('N',-ax[None]),('rest',cen[None]),('W',w)):add[name].append(v)
    for name in('uv','clean','syn','part'):add[name].append(S[name][ring[:1]])
    idx+=[[b+ix[y_],b+ix[x_],top] for x_,y_ in be]
    for q in add:S[q]=np.concatenate([S[q]]+[np.asarray(v) for v in add[q]]).astype(S[q].dtype)
    # the triangles look outward
    F=np.array(idx);A=S['P'][F];nn=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]);out=(S['N'][F].mean(1)*nn).sum(1);F[out<0]=F[out<0][:,::-1];S['i']=np.vstack([S['i'],F.astype(I.dtype)]);P=S['P'];pt=np.rint(S['part']).astype(int);I=S['i']
# what is under the cape is of the cape's own colour: where the cloth lies on the arm nothing pale comes through
P=S['P'];pt=np.rint(S['part']).astype(int);I=S['i'];T=__import__('cv2').imread('e-tex-body.png').astype(float);uvp=(S['uv']*2048).astype(int).clip(4,2043)
for sg,s in((1,'Left'),(-1,'Right')):
    a,f=[BB[nm.index(s+k)][:3,3] for k in('Arm','ForeArm')];ax=(f-a)/np.linalg.norm(f-a);t=(P-a)@ax
    c=np.flatnonzero((pt==1)&(np.linalg.norm(P-np.array([sg*.13,1.19,.05]),axis=1)<.045));sd=[T[v-3:v+4,u-3:u+4].reshape(-1,3).std(0).sum()+abs(T[v,u]-np.array([165,160,186])).sum()*.3 for u,v in uvp[c]];cu=S['uv'][c[int(np.argmin(sd))]];print(s,'cape colour',T[int(cu[1]*2048),int(cu[0]*2048)])
    m=(pt==2)&(P[:,0]*sg>0);F=np.flatnonzero(m[I].all(1)&(t[I].max(1)<.150));vs=np.unique(I[F]);mp=np.full(len(P),-1);mp[vs]=len(P)+np.arange(len(vs))
    for q in('P','N','rest','W','clean','syn','part'):S[q]=np.concatenate([S[q],S[q][vs]])
    S['uv']=np.concatenate([S['uv'],np.repeat(cu[None],len(vs),0)]).astype(S['uv'].dtype);I=I.copy();I[F]=mp[I[F]];P=S['P'];pt=np.rint(S['part']).astype(int);print(s,'under the cape',len(F),'triangles')
S['i']=I
S['sleevetop']=1;pickle.dump(M,open('e-mesh.pkl','wb'));print('body now',len(S['P']),len(S['i']))
