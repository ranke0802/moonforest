# test5.py [j4 b4 | j5 b5] : in the six clips as the game plays them (herbalist-played.json, eight a second), and bowed, raised, turned: lower bow and loose hair, plait, head hair, upper bow, neck against her clothes; upper bow and plait against her neck and hair; edges through triangles, deepest mm
import sys;hs,bs=(sys.argv[1:3]+['j5','b5'])[:2] if len(sys.argv)>2 else ('j5','b5');sys.argv=['x']
from base import *
import pickle
src=open('push4.py').read();exec("from numba import njit\n"+src[src.index('@njit(fastmath=True)'):src.index("nms=np.array(nm,object)")])
D=pickle.load(open('w/herbalist-%s.pkl'%hs,'rb'));h=D['parts']['head'];q=pickle.load(open('w/herbalist-%s.pkl'%bs,'rb'))['parts']['body'];nms=[x.replace('mixamorig:','') for x in D['names']];J=json.load(open('w/herbalist-joints.json'));PL=json.load(open('w/herbalist-played.json'));rb=pickle.load(open('w/herbalist-rb.pkl','rb'));l3=pickle.load(open('w/herbalist-l3.pkl','rb'))
full=lambda p:(lambda W:(np.add.at(W,(np.repeat(np.arange(len(p['P'])),4),np.asarray(p['J']).astype(int).ravel()),np.asarray(p['W'],float).ravel()),W)[1])(np.zeros((len(p['P']),len(nms))))
put=lambda P,W,M:np.einsum('vj,jab,va->vb',W,M,np.c_[P,np.ones(len(P))])[:,:3];eg=lambda F:np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0)
Wb,Wh=full(q),full(h);nbow=len(rb['bow']['F']);f0=len(l3['F'])-nbow;isb=np.zeros(len(q['P']),bool);isb[q['F'][f0:f0+nbow].ravel()]=1;Fb=q['F'];cloth=Fb[~isb[Fb].any(1)];cloth=cloth[q['P'][cloth][...,1].mean(1)>.95]
nt=len(rb['tail']['P']);npl=len(pickle.load(open('w/herbalist-plait.pkl','rb'))['P']);n0=16821;N1=n0+npl+nt;was=D['new5']['was'] if 'new5' in D else np.arange(len(h['P']));Fh=h['F'];w0=was[Fh]
if 'new5' in D:kl=D['new5']['kl']
else:kl=np.load('w/herbalist-cls.npy')
m=h['P'][Fh].mean(1);tail=((w0>=N1-nt)&(w0<N1)).all(1);plait=((w0>=n0)&(w0<N1-nt)).all(1);sets=dict(bow2=('b',eg(Fb[f0:f0+nbow])),tail=('h',eg(Fh[tail])),plait=('h',eg(Fh[plait])),hair=('h',eg(Fh[(kl==0)&(m[:,1]<1.66)])),bow=('h',eg(Fh[kl==2])),neck=('h',eg(Fh[(kl==1)&(m[:,1]<1.60)])))
neckT=Fh[(kl==1)&(m[:,1]<1.62)&(m[:,2]<.12)];hairT=Fh[(kl==0)&(m[:,2]<.047)]
def deep(A,B,T):
    r=who(A,B,T)
    if not len(r):return 0,0.
    t=r[:,1].astype(int);i=r[:,0].astype(int);n=np.cross(T[t][:,1]-T[t][:,0],T[t][:,2]-T[t][:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;d=np.abs(((B[i]-A[i])*n).sum(1));return len(r),1000*(d*np.minimum(r[:,2],1-r[:,2])).max()
def one(M):
    B=put(q['P'].astype(float),Wb,M);H=put(h['P'].astype(float),Wh,M);T=B[cloth];o={}
    for k,(s,e) in sets.items():X=B if s=='b' else H;o[k]=deep(X[e[:,0]],X[e[:,1]],T)
    e=sets['bow'][1];o['bow/neck']=deep(H[e[:,0]],H[e[:,1]],H[neckT]);e=sets['plait'][1];o['plait/neck']=deep(H[e[:,0]],H[e[:,1]],H[neckT]);return o
def ordn(v):return [[x.replace('mixamorig:','') for x in v['names']].index(z) for z in nms]
def line(nm,L):print('%-22s'%nm,' | '.join('%s %d %.1f'%(k,max(o[k][0] for o in L),max(o[k][1] for o in L)) for k in L[0]),flush=True)
print(hs,bs)
for c in('Idle_Stand','Casual_Walk','Talk_with_Hands_Open','Stand_and_Chat','Big_Wave_Hello','Listening_Gesture'):
    v=PL[c];o_=ordn(v);line(c,[one(np.array(v['data'][k]).reshape(-1,4,4)[o_]) for k in range(0,len(v['data']),6 if c=='Idle_Stand' else 2 if hs=='j5' else 6)])
v=PL['Idle_Stand'];M0=np.array(v['data'][0]).reshape(-1,4,4)[ordn(v)];bi=[np.linalg.inv(np.array(m_).reshape(4,4)) for m_ in J['bind']];iN_,iH_=nms.index('Neck'),nms.index('Head');under=lambda i,r:(i==r) or (J['parent'][i]>=0 and under(J['parent'][i],r))
for name,a,yaw in(('bowed 27',27,0),('up 20',-20,0),('bowed 27 turned 35',27,35),('bowed 27 turned -35',27,-35),('turned 40',0,40),('turned -40',0,-40)):
    M=M0.copy()
    for j,sh in((iN_,.4),(iH_,.6)):
        c=(np.r_[bi[j][3,:3],1]@M[j])[:3];x,y_=np.radians(a*sh),np.radians(yaw*sh);Rx=np.array([[1,0,0],[0,np.cos(x),np.sin(x)],[0,-np.sin(x),np.cos(x)]]);Ry=np.array([[np.cos(y_),0,-np.sin(y_)],[0,1,0],[np.sin(y_),0,np.cos(y_)]]);R=np.eye(4);R[:3,:3]=Rx@Ry;R[3,:3]=c-c@R[:3,:3]
        for i in range(len(nms)):
            if under(i,j):M[i]=M[i]@R
    line(name,[one(M)])
