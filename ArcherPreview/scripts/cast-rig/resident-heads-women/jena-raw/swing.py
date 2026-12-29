# swing.py : curls, plait, bows and loose hair of the dense head against her clothes, in the clips as played and turned by hand; curls for some shares of weight
import sys
from base import *
import pickle
from scipy.spatial import cKDTree
from curls import *
src=open('push4.py').read();exec("from numba import njit\n"+src[src.index('@njit(fastmath=True)'):src.index("nms=np.array(nm,object)")])
d=pickle.load(open('w/herbalist-full.pkl','rb'));nmf=d['names'];nms=[x.replace('mixamorig:','') for x in nmf];h=d['parts']['head'];b=pickle.load(open('w/herbalist-b7.pkl','rb'))['parts']['body'];rb=pickle.load(open('w/herbalist-rb4.pkl','rb'));nb=len(rb['bow']['F']);f0=len(pickle.load(open('w/herbalist-l3.pkl','rb'))['F'])-nb;cloth=np.concatenate([b['F'][:f0],b['F'][f0+nb:]]);cloth=cloth[b['P'][cloth][...,1].mean(1)>.9]
J_=json.load(open('w/herbalist-joints.json'));PL=json.load(open('w/herbalist-played.json'));full=lambda p:(lambda W:(np.add.at(W,(np.repeat(np.arange(len(p['P'])),4),np.asarray(p['J']).astype(int).ravel()),np.asarray(p['W'],float).ravel()),W)[1])(np.zeros((len(p['P']),len(nms))))
put=lambda P,W,M:np.einsum('vj,jab,va->vb',W,M,np.c_[P,np.ones(len(P))])[:,:3];eg=lambda F:np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0)
def deep(A,B,T):
    r=who(A,B,T)
    if not len(r):return 0.,-1
    t=r[:,1].astype(int);i=r[:,0].astype(int);n=np.cross(T[t][:,1]-T[t][:,0],T[t][:,2]-T[t][:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;dd=np.abs(((B[i]-A[i])*n).sum(1))*np.minimum(r[:,2],1-r[:,2]);return 1000*dd.max(),t[dd.argmax()]
ordn=lambda v:[[x.replace('mixamorig:','') for x in v['names']].index(z) for z in nms]
def poses_(step=2):
    for c in('Idle_Stand','Casual_Walk','Talk_with_Hands_Open','Stand_and_Chat','Big_Wave_Hello','Listening_Gesture'):
        v=PL[c];o=ordn(v);yield c,[np.array(v['data'][k]).reshape(-1,4,4)[o] for k in range(0,len(v['data']),6 if c=='Idle_Stand' else step)]
    v=PL['Idle_Stand'];M0=np.array(v['data'][0]).reshape(-1,4,4)[ordn(v)];bi=[np.linalg.inv(np.array(m_).reshape(4,4)) for m_ in J_['bind']];iN_,iH_=nms.index('Neck'),nms.index('Head');under=lambda i,r:(i==r) or (J_['parent'][i]>=0 and under(J_['parent'][i],r))
    for name,a,yaw in(('bowed 27',27,0),('up 20',-20,0),('bowed 27 turned 35',27,35),('bowed 27 turned -35',27,-35),('turned 40',0,40),('turned -40',0,-40)):
        M=M0.copy()
        for j,sh in((iN_,.4),(iH_,.6)):
            c=(np.r_[bi[j][3,:3],1]@M[j])[:3];x,y_=np.radians(a*sh),np.radians(yaw*sh);Rx=np.array([[1,0,0],[0,np.cos(x),np.sin(x)],[0,-np.sin(x),np.cos(x)]]);Ry=np.array([[np.cos(y_),0,-np.sin(y_)],[0,1,0],[np.sin(y_),0,np.cos(y_)]]);R=np.eye(4);R[:3,:3]=Rx@Ry;R[3,:3]=c-c@R[:3,:3]
            for i in range(len(nms)):
                if under(i,j):M[i]=M[i]@R
        yield name,[M]
if __name__=='__main__':
    import copy
    hc=samp(np.load('w/herbalist-hairmask.npy').astype('f4')[...,None],h['U'][h['F']].mean(1))[:,0]>.4;hg=hanging(h,hc);Fh=h['F'][hg[h['F']].all(1)];pl=pickle.load(open('w/herbalist-plait4.pkl','rb'));Wb=full(b);Wp=full(pl);ep=eg(pl['F']);eh=eg(Fh);dom=np.array(nms,object)[Wb.argmax(1)][cloth[:,0]];tl=rb['tail'];et=eg(tl['F']);e2=eg(b['F'][f0:f0+nb]);V={}
    for m in(0,.4,.6,.8):q=copy.deepcopy(h);hold(q,nmf,hg,most=m);V[m]=full(q)
    bc=samp(cv2.imread('w/herbalist-head.png'),h['U'][h['F']].mean(1)).astype(float);bw=eg(h['F'][(bc[:,0]>bc[:,1]+3)&(h['P'][h['F']].mean(1)[:,2]<.03)&(h['P'][h['F']].mean(1)[:,1]<1.61)])
    for name,L in poses_(3):
        r=[]
        for M in L:
            B=put(b['P'].astype(float),Wb,M);T=B[cloth];X=put(pl['P'].astype(float),Wp,M);H=put(h['P'].astype(float),V[0],M);t_=put(tl['P'].astype(float),tl['W'],M);r.append([deep(X[ep[:,0]],X[ep[:,1]],T),deep(t_[et[:,0]],t_[et[:,1]],T),deep(B[e2[:,0]],B[e2[:,1]],T),deep(H[bw[:,0]],H[bw[:,1]],T),deep(H[bw[:,0]],H[bw[:,1]],X[pl['F']])]+[(lambda H:deep(H[eh[:,0]],H[eh[:,1]],T))(put(h['P'].astype(float),V[m],M)) for m in V])
        o=[]
        for k in range(len(r[0])):v,t=max((x[k] for x in r),key=lambda z:z[0]);o.append('%5.1f %s'%(v,dom[t] if t>=0 and k!=4 else ''))
        print('%-21s'%name,' | '.join(a+' '+x for a,x in zip(('plait','tail','bow2','bow','bow/plait','c0','c.4','c.6','c.8'),o)),flush=True)
