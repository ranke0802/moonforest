# plug_e.py : a small hole in the front of Elena's dress (the back of the cape showed through as a dark fleck) closed with a patch 0.4 mm under the cloth. Once per mesh.
import pickle,numpy as np
M=pickle.load(open('e-mesh.pkl','rb'));S=M['body']
if S.get('plug'):raise SystemExit('done before')
P,I=S['P'],S['i']
def z(x,y):
    a,b,c=P[I[:,0]],P[I[:,1]],P[I[:,2]];d=(b[:,1]-c[:,1])*(a[:,0]-c[:,0])+(c[:,0]-b[:,0])*(a[:,1]-c[:,1]);d=np.where(np.abs(d)<1e-12,1e-12,d);l0=((b[:,1]-c[:,1])*(x-c[:,0])+(c[:,0]-b[:,0])*(y-c[:,1]))/d;l1=((c[:,1]-a[:,1])*(x-c[:,0])+(a[:,0]-c[:,0])*(y-c[:,1]))/d;l2=1-l0-l1;j=np.flatnonzero((l0>=0)&(l1>=0)&(l2>=0))
    if not len(j):return None
    zz=l0[j]*a[j,2]+l1[j]*b[j,2]+l2[j]*c[j,2];k=zz.argmax();return zz[k],I[j[k]],np.array([l0[j[k]],l1[j[k]],l2[j[k]]])
C=np.array([-.0252,1.2195]);R=.0075;A=[z(*(C+R*np.array([np.cos(t),np.sin(t)]))) for t in np.arange(8)*np.pi/4+.2];print([round(a[0],4) for a in A])
med=np.median([a[0] for a in A]);A=[a for a in A if abs(a[0]-med)<.012];ang=[t for t,a in zip(np.arange(8)*np.pi/4+.2,[z(*(C+R*np.array([np.cos(t),np.sin(t)]))) for t in np.arange(8)*np.pi/4+.2]) if abs(a[0]-med)<.012]
mix=lambda k:np.array([a[2]@S[k][a[1]] for a in A]);n=len(A);o=len(P);idx=np.array([[o+n,o+j,o+(j+1)%n] for j in range(n)])
for k in('P','N','rest','W','uv','clean','syn','part'):
    v=S[k];q=np.array([(a[2]@v[a[1]]) if v.ndim>1 else a[2]@v[a[1]] for a in A]);
    if k in('P','rest'):q=q-np.array([(a[2]@S['N'][a[1]]) for a in A])*.0004
    if k=='uv':q=np.repeat(q[:1],n,0)
    S[k]=np.concatenate([v,q,q.mean(0)[None]]).astype(v.dtype)
S['i']=np.vstack([I,idx.astype(I.dtype)]);S['plug']=1;pickle.dump(M,open('e-mesh.pkl','wb'));print('patch of',n)
