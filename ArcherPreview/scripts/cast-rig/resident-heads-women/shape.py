# shape.py NAME : locks that would lie in collar and hood end higher, in a point, the rest of them as it was; the hair of the nape goes in behind the collar. Positions and triangles of w/NAME-headthin.pkl alone, from w/NAME-headthin0.pkl.
from base import *
from people import P as PEOPLE
import pickle
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
who=sys.argv[1];C=PEOPLE[who];O=HERE+'/w/'+who;d=pickle.load(open(O+'-%s.pkl'%os.environ.get('STAGE','headthin0'),'rb'));h=d['parts']['head'];P=h['P'].astype(float).copy();F=h['F'];k=h['kind'];_,w=weld(P,2e-6);K=w.max()+1;a=np.zeros(K,bool);a[w[F[np.isin(k,['front hair','its inside','back hair '])]].ravel()]=1;sk=np.zeros(K,bool);sk[w[F[np.isin(k,['face','neck front'])]].ravel()]=1;hair=(a&~sk)[w];cx,cz=C['axis'];P0=P.copy();dead=np.zeros(len(P),bool)
for where,tip,long in C.get('trim',[]):
    on=hair&where(P0)&(P0[:,1]<tip+long);G=w[F[on[F].all(1)]];e=np.concatenate([G[:,[0,1]],G[:,[1,2]]]);_,c=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(K,K)),False);lab=c[w]
    for q in np.unique(lab[on]):
        i=np.flatnonzero(on&(lab==q));y=P0[i,1]
        if y.min()>=tip or y.max()<tip+.4*long:
            if y.max()<tip+.4*long and y.min()<tip:dead[i]=1
            continue
        # the middle of the lock by height, evened
        ys=np.linspace(tip,tip+long,8);mid=np.array([np.average(P0[i][:,[0,2]],0,weights=np.exp(-((y-t)/.005)**2)+1e-9) for t in ys]);m=np.stack([np.interp(y,ys,mid[:,0]),np.interp(y,ys,mid[:,1])],1);s=np.clip((y-tip)/long,0,1)**.75;P[i,0]=m[:,0]+(P0[i,0]-m[:,0])*s;P[i,2]=m[:,1]+(P0[i,2]-m[:,1])*s;P[i,1]=np.maximum(y,tip);dead[i[y<=tip]]=1
low=np.zeros(len(F),bool)
for where,tip,long in C.get('trim',[]):on=hair&where(P0);low|=on[F].all(1)&(P[F][...,1].min(1)<tip-1e-4)
if 'tuck' in C:
    where,floor,ys,rs=C['tuck'];on=a[w]&where(P0);dead|=on&(P[:,1]<floor);P[:,1]=np.where(on,np.maximum(P[:,1],floor),P[:,1]);r=np.hypot(P[:,0]-cx,P[:,2]-cz);lim=np.interp(P[:,1],ys,rs);f=np.where(on&(r>lim),lim/np.maximum(r,1e-5),1.);P[:,0]=cx+(P[:,0]-cx)*f;P[:,2]=cz+(P[:,2]-cz)*f
# what is left of the nape's hair on the neck itself goes with the neck: nothing opens between them
if 'least' in C:
    from scipy.spatial import cKDTree
    q=np.zeros(K,bool);q[w[F[np.isin(k,['neck behind','neck front'])]].ravel()]=1;ns=np.flatnonzero(q[w]&~hair&(P[:,1]<C['least']+.02));r=np.hypot(P[:,0]-cx,P[:,2]-cz);v=np.flatnonzero(a[w]&(P[:,1]<C['least'])&(r<.068));i=ns[cKDTree(P[ns]).query(P[v])[1]];h['J'][v]=h['J'][i];h['W'][v]=h['W'][i];print('nape held by the neck: corners',len(v))
rr=np.hypot(P[:,0]-cx,P[:,2]-cz)
gone=dead[F].all(1)|low|np.isin(k,['front hair','its inside','back hair '])&((P[F][...,1]<C.get('lowgone',C.get('least',0)-.012))&(rr[F]>.062)).any(1);h['F']=F[~gone];h['kind']=k[~gone];h['P']=P.astype(h['P'].dtype);pickle.dump(d,open(O+'-%s.pkl'%os.environ.get('TO','headthin'),'wb'));m=np.linalg.norm(P-P0,axis=1);print(who,'corners moved',int((m>1e-4).sum()),'triangles gone',int(gone.sum()),'lowest hair %.3f -> %.3f'%(P0[hair][:,1].min(),P[np.unique(h['F'])][hair[np.unique(h['F'])]][:,1].min()))
