# clip4.py : through all her clips: how near the bow and the loose hair come to the sleeve, the breast and the forearm (mm, below nought: in it), and whether the net of the arms tears or folds (edges longer than they were), left against right
from base import *
import pickle
from thinlib import apart
from scipy.spatial import cKDTree
J=json.load(open('w/herbalist-joints.json'));nm=[x.replace('mixamorig:','') for x in J['names']];q=pickle.load(open('w/herbalist-b4.pkl','rb'))['parts']['body'];h=pickle.load(open('w/herbalist-j4.pkl','rb'))['parts']['head'];rb=pickle.load(open('w/herbalist-rb.pkl','rb'));nt=len(rb['tail']['P']);nB=len(q['P'])
def full(p):W=np.zeros((len(p['P']),len(nm)));np.add.at(W,(np.repeat(np.arange(len(p['P'])),4),np.asarray(p['J']).astype(int).ravel()),np.asarray(p['W'],float).ravel());return W
Wb,Wh=full(q),full(h);put=lambda P,W,M:np.einsum('vj,jab,va->vb',W,M,np.c_[P,np.ones(len(P))])[:,:3]
l3=pickle.load(open('w/herbalist-l3.pkl','rb'));isbow=np.zeros(nB,bool);nbow=len(rb['bow']['F']);f0=len(l3['F'])-nbow;isbow[q['F'][f0:f0+nbow].ravel()]=1;cl=np.flatnonzero(~isbow[q['F']].any(1));cc_=q['P'][q['F'][cl]].mean(1);cl=cl[(cc_[:,0]>.0)&(cc_[:,1]>.95)];Fc=q['F'][cl];tail=np.arange(len(h['P'])-nt,len(h['P']));ext=np.flatnonzero(isbow)
E_=np.unique(np.sort(np.concatenate([q['F'][:,[0,1]],q['F'][:,[1,2]],q['F'][:,[2,0]]]),1),axis=0);L0=np.linalg.norm(q['P'][E_[:,0]]-q['P'][E_[:,1]],axis=1)
rows={}
sys.argv=['pen.py','herbalist','headthin'];src=open('pen.py').read();exec(src.split("print('turned by hand")[0]);exec(src[src.index("# as the game holds them"):src.index("print('clips, calmed")]);import re
q=pickle.load(open('w/herbalist-b4.pkl','rb'))['parts']['body'];h=pickle.load(open('w/herbalist-j4.pkl','rb'))['parts']['head'];put=lambda P,W,M:np.einsum('vj,jab,va->vb',W,M,np.c_[P,np.ones(len(P))])[:,:3];cam=lambda c,k:calm(clipM(c,k),.28 if re.search('Idle|Walk',c) else .66)
for c in J['clips']:
    r=[9e9,9e9,'',0,0,0]
    for k in range(0,len(J['clips'][c]),2):
        M=np.asarray(cam(c,k)).transpose(0,2,1);B=put(q['P'],Wb,M);H=put(h['P'][tail],Wh[tail],M);T=B[Fc];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-15
        for i,pts in enumerate((B[ext],H)):
            d=apart(pts,T);t=cKDTree(T.mean(1)).query(pts,k=6)[1];s=((pts[:,None]-T[t].mean(2))*n[t]).sum(-1);ins=(s<0).sum(1)>=5;sd=np.where(ins,-d,d)*1000
            if sd.min()<r[i]:r[i]=sd.min();j=sd.argmin();r[2]=(k,pts[j].round(2).tolist())
            r[3+i]=max(r[3+i],int((sd<-2).sum()))
        L=np.linalg.norm(B[E_[:,0]]-B[E_[:,1]],axis=1);lf=(q['P'][E_[:,0]][:,0]>.05)&(q['P'][E_[:,0]][:,1]>.9);rt=(q['P'][E_[:,0]][:,0]<-.05)&(q['P'][E_[:,0]][:,1]>.9);g=(L-L0)*1000;r[5]=max(r[5],g[lf].max()) if r[5] else g[lf].max();rows.setdefault('_r',{});rows['_r'][c]=max(rows['_r'].get(c,0),g[rt].max())
    print('%-22s bow %.1f hair %.1f mm | corners deeper than 2 mm: bow %d hair %d | longest stretch left %.0f right %.0f mm | %s'%(c,r[0],r[1],r[3],r[4],r[5],rows['_r'][c],r[2]),flush=True)
