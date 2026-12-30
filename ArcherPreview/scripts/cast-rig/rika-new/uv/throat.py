# throat.py in.glb out.glb : the underside of her neck (where the head's net ends on the chest) takes the colour of the neck just above it: a sliver of its darker pink showed as a thin line across the throat
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from charts import *
import cv2
from scipy.ndimage import distance_transform_edt
src,out=sys.argv[1:3];j,B=load(src);prim=next(p for p in j['meshes'][0]['primitives'] if p['material']==0);pos=acc(j,B,prim['attributes']['POSITION']).astype('f8');uv=acc(j,B,prim['attributes']['TEXCOORD_0']).astype('f8');tri=acc(j,B,prim['indices']).reshape(-1,3).astype('i8');T,im=picture(j,B,0);H,W=T.shape[:2]
c=T[np.clip((uv[:,1]*H).astype(int),0,H-1),np.clip((uv[:,0]*W).astype(int),0,W-1)].astype(int);skin=c.sum(1)>560;y0=pos[skin,1].min();low=(pos[:,1]<y0+.0085)&(np.abs(pos[:,0])<.07)
# the under side: triangles that look down, all three corners at the rim
P=pos[tri];n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1),1e-12)[:,None];under=low[tri].all(1)&skin[tri].all(1)&(n[:,1]<-.35);M=fill((H,W),uv,tri,np.arange(len(tri)));K=(M>=0)&under[np.maximum(M,0)]
own=pieces(uv,tri);O=fill((H,W),uv,tri,own);N=T.copy();neck=(M>=0)&~K&(T.astype(int).sum(2)>690)
flat=np.median(T[(M>=0)&~under[np.maximum(M,0)]&np.isin(M,np.nonzero(low[tri].any(1)&skin[tri].all(1)&~under)[0])],0);print('under side: triangles',under.sum(),'dots',K.sum(),'the neck above it',flat)
grow=cv2.dilate(K.astype('u1'),np.ones((9,9),'u1'))>0
for i in np.unique(own[under]):
    k=grow&((O==i)|(O<0))&(K|(T.astype(int).sum(2)<=flat.sum()-8))&(cv2.dilate(((O==i)&K).astype('u1'),np.ones((9,9),'u1'))>0);good=neck&(O==i)
    if good.sum()<200:N[k]=flat;continue
    idx=distance_transform_edt(~good,return_distances=False,return_indices=True);v=N[idx[0],idx[1]];v=cv2.blur(v,(9,9));N[k]=v[k]
png=cv2.imencode('.png',N[...,::-1],[cv2.IMWRITE_PNG_COMPRESSION,9])[1].tobytes();v=j['bufferViews'][j['images'][im]['bufferView']];o=v.get('byteOffset',0);old=v['byteLength'];end=min(len(B),o+old+(-old%4));p=png+b'\0'*(-len(png)%4);shift=len(p)-(end-o);B[o:end]=p
for w in j['bufferViews']:
    if w is not v and w.get('byteOffset',0)>o:w['byteOffset']+=shift
v['byteLength']=len(png);j['buffers'][0]['byteLength']=len(B);t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4);open(out,'wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(t)+len(B),len(t),0x4E4F534A)+t+struct.pack('<II',len(B),0x004E4942)+bytes(B));print(out,old,'->',len(png))
if len(sys.argv)>3:
    ys,xs=np.nonzero(K);a=slice(max(0,ys.min()-20),ys.max()+20),slice(max(0,xs.min()-20),xs.max()+20);cv2.imwrite(sys.argv[3],np.concatenate([T[a],N[a]],1)[...,::-1])
