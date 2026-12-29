# push4.py [rounds] : bow and loose hair out of sleeve, breast and forearm in every moment of every clip. Where an edge goes through cloth, that part of it moves outwards from the cloth (carried back to the bind pose by its own skin), softly along the lock. Over w/herbalist-rb.pkl (ribbon.py makes it anew)
import sys;RN=int(sys.argv[1]) if len(sys.argv)>1 else 14
code=open('cross4.py').read().split("for c in JT['clips']:")[0];exec(code)
@njit(fastmath=True)
def who(A,B,T):
    n=0;out=np.zeros((60000,4));lo=np.empty((len(T),3));hi=np.empty((len(T),3))
    for t in range(len(T)):
        for k in range(3):lo[t,k]=min(T[t,0,k],T[t,1,k],T[t,2,k]);hi[t,k]=max(T[t,0,k],T[t,1,k],T[t,2,k])
    for i in range(len(A)):
        d=B[i]-A[i]
        for t in range(len(T)):
            ok=True
            for k in range(3):
                if max(A[i,k],B[i,k])<lo[t,k] or min(A[i,k],B[i,k])>hi[t,k]:ok=False;break
            if not ok:continue
            e1=T[t,1]-T[t,0];e2=T[t,2]-T[t,0];p=np.cross(d,e2);det=(e1*p).sum()
            if abs(det)<1e-14:continue
            s=A[i]-T[t,0];u=(s*p).sum()/det
            if u<0 or u>1:continue
            q=np.cross(s,e1);v=(d*q).sum()/det
            if v<0 or u+v>1:continue
            w=(e2*q).sum()/det
            if w<=0 or w>=1 or n>=len(out):continue
            out[n,0]=i;out[n,1]=t;out[n,2]=w;out[n,3]=det;n+=1
    return out[:n]
nms=np.array(nm,object);domb=nms[Wb.argmax(1)];part=domb[Fc[:,0]]
ob=np.flatnonzero(isbow);nT=len(tail);ALLP=np.concatenate([q['P'][ob],h['P'][tail]]).astype(float);ALLW=np.concatenate([Wb[ob],Wh[tail]]);ix=np.full(len(q['P']),-1);ix[ob]=np.arange(len(ob));E=np.concatenate([ix[eb],et+len(ob)]);nb0=len(ob)
_,wp=weld(ALLP,1e-6);K_=wp.max()+1;D=np.zeros((K_,3));V0=np.zeros((K_,3));V0[wp]=ALLP;tr=cKDTree(V0);isT=np.zeros(K_,bool);isT[wp[nb0:]]=1;kn=rb['bow']['kn'];K0=rb['bow']['K'];PL=json.load(open('w/herbalist-played.json'));ordn=lambda v:[[x.replace('mixamorig:','') for x in v['names']].index(z) for z in nms];fr=[(c,k) for c,v in PL.items() for k in range(0,len(v['data']),2 if c=='Idle_Stand' else 1)]   # the poses as the game plays them (posture, joint care), eight a second
MS=[np.array(PL[c]['data'][k]).reshape(-1,4,4)[ordn(PL[c])] for c,k in fr];cloth=[put(q['P'],Wb,M)[Fc].astype(float) for M in MS]
# (the band and the knot sit on the plait: they stay)
free=np.clip((np.linalg.norm(V0-K0,axis=1)-.020)/.025,0,1);R=.030
for it in range(RN+1):
    P=(V0+D)[wp];need=np.zeros((K_,3));mag=np.zeros(K_);tot={};worst=0
    for (c,k),M,T in zip(fr,MS,cloth):
        X=put(P,ALLW,M);r=who(X[E[:,0]],X[E[:,1]],T)
        if not len(r):continue
        i=r[:,0].astype(int);t=r[:,1].astype(int);w=r[:,2];n=np.cross(T[t][:,1]-T[t][:,0],T[t][:,2]-T[t][:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True);a,b=E[i,0],E[i,1];d=((X[b]-X[a])*n).sum(1);inn=np.where(d>0,a,b);deep=np.abs(d)*np.where(d>0,w,1-w);o=tot.setdefault(c,[0,0,k,set()]);o[0]=max(o[0],len(r));
        if deep.max()*1000>o[1]:o[1]=deep.max()*1000;o[2]=k
        o[3]|=set(part[t].tolist());worst=max(worst,deep.max())
        A=np.einsum('vj,jab->vab',ALLW[inn],M)[:,:,:3];g=np.einsum('vab,vb->va',np.linalg.inv(A.transpose(0,2,1)[:, :, :3]) if A.shape[1]==3 else np.linalg.pinv(A.transpose(0,2,1)),n) if False else None
        L=np.einsum('vj,jab->vab',ALLW[inn],M)[:,:3,:3]                       # put: row vector times M, so x' = x L ; the way back of n
        nb_=np.stack([np.linalg.solve(Li.T,ni) for Li,ni in zip(L,n)]);nb_*=((deep+.0016)[:,None])
        for v,s,m_ in zip(wp[inn],nb_,np.linalg.norm(nb_,axis=1)):
            if m_>mag[v]:mag[v]=m_;need[v]=s
    print(it,'moments %d, worst %.1f mm |'%(sum(1 for _ in tot),worst*1000),{c:(v[0],round(v[1],1),v[2],sorted(map(str,v[3]))) for c,v in tot.items()},flush=True)
    if not tot or it==RN:break
    s=np.flatnonzero(mag>0);step=np.zeros((K_,3));ws=np.zeros(K_)
    for v in s:
        nn=np.array(tr.query_ball_point(V0[v],R));nn=nn[isT[nn]==isT[v]];g=np.exp(-(np.linalg.norm(V0[nn]-V0[v],axis=1)/.013)**2);step[nn]+=need[v]*g[:,None];ws[nn]+=g
    top=np.zeros(K_)
    for v in s:
        nn=np.array(tr.query_ball_point(V0[v],R));nn=nn[isT[nn]==isT[v]];g=np.exp(-(np.linalg.norm(V0[nn]-V0[v],axis=1)/.013)**2);top[nn]=np.maximum(top[nn],g)
    D+=np.minimum(1,.004/np.maximum(np.linalg.norm(step/np.maximum(ws,1e-9)[:,None],axis=1),1e-9))[:,None]*(step/np.maximum(ws,1e-9)[:,None])*top[:,None]*free[:,None]
print('moved most mm %.1f'%(np.linalg.norm(D,axis=1).max()*1000));P=(V0+D)[wp];np.savez('w/herbalist-push.npz',P=P,nb=nb0)

# into the parts
nm_=lambda P,F:(lambda w:(lambda N:(N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-15))[w])(np.stack([np.bincount(w[F].ravel(),np.repeat(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])[:,i],3),w.max()+1) for i in range(3)],1)))(weld(P,1e-7)[1])
T_=rb['tail'];T_['P']=P[nb0:];n=nm_(T_['P'],T_['F']);T_['N']=n*np.sign((n*T_['N']).sum(1,keepdims=True)+1e-12)
B_=rb['bow'];d_,j=cKDTree(q['P'][ob]).query(B_['P']);print('bow found again, mm',d_.max()*1000);B_['P']=P[:nb0][j];n=nm_(B_['P'],B_['F']);B_['N']=n*np.sign((n*B_['N']).sum(1,keepdims=True)+1e-12);pickle.dump(rb,open('w/herbalist-rb.pkl','wb'))
