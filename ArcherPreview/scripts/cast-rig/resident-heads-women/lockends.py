# lockends.py NAME [tip=] [top=] [back=] : on the dense head (w/NAME-full0.pkl -> w/NAME-full.pkl), before headthin.py asks what can be seen. The locks before the ear end in a point above the collar (each as one lock, its middle taken from cuts through its surface), and the hair of the nape goes in behind
# the collar, whole: nothing is taken away there, so nothing opens (shape.py takes it away, after the thinning).
from base import *
import pickle
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
from people import P as PEOPLE
who=sys.argv[1];C=PEOPLE[who];O=HERE+'/w/'+who;d=pickle.load(open(O+'-full0.pkl','rb'));h=d['parts']['head'];P0=h['P'].astype(float).copy();P=P0.copy();F=h['F'];_,w=weld(P,2e-6);K=w.max()+1
hm=cv2.GaussianBlur(np.load(O+'-hairmask.npy').astype('f4'),(0,0),1.5)[...,None];HK=np.median(np.stack([samp(hm,(h['U'][F]*np.array(b)[None,:,None]).sum(1)) for b in((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6))],1),1)[:,0]>=.5;cx,cz=C['axis'];T=dict(tip=1.549,top=1.612,back=.034);T.update({a.split('=')[0]:float(a.split('=')[1]) for a in sys.argv[2:]});tip,top=T['tip'],T['top']
# ---- locks: hair triangles in front of the nape that reach under the top line, joined through their corners
lowt=HK&(P[F][...,1].min(1)<top)&(P[F][...,2].mean(1)>.0);G=w[F[lowt]];e=np.concatenate([G[:,[0,1]],G[:,[1,2]]]);n,c=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(K,K)),False);tl=c[G[:,0]];onskin=np.zeros(K,bool);onskin[w[F[~HK]].ravel()]=1;hy=np.zeros(K);hy[w]=P0[:,1];onskin&=hy>tip+.012;drop=np.zeros(len(F),bool);iF=np.flatnonzero(lowt)
for q in np.unique(tl):
    f=F[iF[tl==q]];v=np.unique(f);y=P0[v,1]
    print('lock',q,'triangles',len(f),'x %.3f..%.3f'%(P0[v,0].min(),P0[v,0].max()),'y %.3f..%.3f'%(y.min(),y.max()),'z %.3f..%.3f'%(P0[v,2].min(),P0[v,2].max()),end=' ')
    if y.min()>=tip or P0[v,2].max()<.05 or len(f)<40:print('stays');continue
    ys=np.linspace(max(tip,y.min()),min(top,y.max()-1e-3),14);mid=[]
    for t in ys:
        pts=[]
        for a,b in((0,1),(1,2),(2,0)):
            A,B=P0[f[:,a]],P0[f[:,b]];s=(A[:,1]-t)*(B[:,1]-t)<0;u=((t-A[s,1])/(B[s,1]-A[s,1]))[:,None];pts.append(A[s]+(B[s]-A[s])*u)
        pts=np.concatenate(pts);mid.append((pts.min(0)+pts.max(0))[[0,2]]/2 if len(pts) else (np.nan,)*2)
    mid=np.array(mid);ok=~np.isnan(mid[:,0]);mx,mz=(np.interp(P0[v,1],ys[ok],mid[ok,i]) for i in(0,1))
    s=np.where(onskin[w[v]],1,np.clip((y-tip)/(top-tip),0,1)**.7);P[v,0]=mx+(P0[v,0]-mx)*s;P[v,2]=mz+(P0[v,2]-mz)*s;P[v,1]=np.where(onskin[w[v]],y,np.maximum(y,tip));drop[iF[tl==q]]=((P0[f][...,1]<=tip)&~onskin[w[f]]).all(1);print('ends in a point, widest at the top %.3f'%np.ptp(P0[v][np.abs(y-top)<.01][:,0]) if (np.abs(y-top)<.01).any() else 'ends')
# ---- the nape: drawn in behind the collar
nape=np.zeros(K,bool);nape[w[F[HK&(P0[F][...,2].mean(1)<=.0)]].ravel()]=1;on=nape[w]&(P0[:,2]<=.01)&(P0[:,1]<1.60);r=np.hypot(P[:,0]-cx,P[:,2]-cz);lim=np.interp(P[:,1],[1.50,1.535,1.57,1.60],[T['back'],T['back']+.004,.078,.3]);f_=np.where(on&(r>lim),lim/np.maximum(r,1e-5),1.);P[:,0]=cx+(P[:,0]-cx)*f_;P[:,2]=cz+(P[:,2]-cz)*f_
from scipy.spatial import cKDTree
skin=np.zeros(K,bool);skin[w[F[~HK]].ravel()]=1;ns=np.flatnonzero(skin[w]&(P[:,1]<C['least']+.02)&(P[:,2]<cz+.05)&(np.hypot(P[:,0]-cx,P[:,2]-cz)<.068));v=np.flatnonzero(on&(P[:,1]<C['least'])&(np.hypot(P[:,0]-cx,P[:,2]-cz)<.068));i=ns[cKDTree(P[ns]).query(P[v])[1]];h['J'][v]=h['J'][i];h['W'][v]=h['W'][i];print('held by the neck',len(v))
h['F']=F[~drop].astype(h['F'].dtype);h['P']=P.astype(h['P'].dtype);h['t']=h['t'][~drop] if len(h['t'])==len(F) else h['t'];pickle.dump(d,open(O+'-full.pkl','wb'));print('gone',drop.sum())
