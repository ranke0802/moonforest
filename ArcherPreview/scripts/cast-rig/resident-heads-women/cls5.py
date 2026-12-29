# cls5.py : what each triangle of the thinned head of Jena is: 0 hair, 1 skin, 2 the upper bow (hair mask of hair3.py, colour). w/herbalist-ht20000.pkl -> w/ht-cls.npy (back5.py)
from base import *
import pickle
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
a=pickle.load(open('w/herbalist-ht20000.pkl','rb'))['parts']['head'];P=a['P'].astype(float);F=a['F'];_,w=weld(P,2e-6);K=w.max()+1;G=w[F];m=P[F].mean(1);f=pickle.load(open('w/herbalist-full.pkl','rb'))['parts']['head'];hm=np.load('w/herbalist-hairmask.npy').astype('f4')[...,None]
hair=(samp(cv2.GaussianBlur(hm,(0,0),1.5)[...,None],f['U'][f['F']].mean(1))[:,0]>.4)[cKDTree(f['P'][f['F']].mean(1)).query(m)[1]];c=samp(cv2.imread('w/herbalist-j4.png'),a['U'][F].mean(1)).astype(float)[:,::-1];bow=(c[:,2]>c[:,1]+5)&(m[:,2]<.03)&(m[:,1]<1.63)
for _ in range(3):v=np.zeros(K);np.add.at(v,G[bow].ravel(),1);bow|=((v[G]>0).sum(1)==3)&(c[:,2]>c[:,1]-20)
col=np.where(bow,2,np.where(hair,0,1));s=np.flatnonzero(col==1);e=np.concatenate([G[s][:,[0,1]],G[s][:,[1,2]]]);_,k=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(K,K)),False);n=np.bincount(k[G[s][:,0]],minlength=k.max()+1);sm=(n[k[G[s][:,0]]]<60)&(m[s][:,2]<.045);col[s[sm]]=0
old=np.load('w/ht-cls.npy') if os.path.exists('w/ht-cls.npy') else None;np.save('w/ht-cls.npy',col);print(np.bincount(col),'as before' if old is not None and (old==col).all() else '')
