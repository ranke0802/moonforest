# filled.py in.glb out.glb mat : the empty (black) room between the pieces of a painting takes the colour of the nearest piece; the pieces stay where they are, dot for dot
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from charts import *
import cv2
from scipy.ndimage import distance_transform_edt
src,out,mat=sys.argv[1],sys.argv[2],int(sys.argv[3]);j,B=load(src);prim=next(p for p in j['meshes'][0]['primitives'] if p['material']==mat);uv=acc(j,B,prim['attributes']['TEXCOORD_0']).astype('f8');tri=acc(j,B,prim['indices']).reshape(-1,3).astype('i8');T,im=picture(j,B,mat);H,W=T.shape[:2];own=pieces(uv,tri);M=fill((H,W),uv,tri,own)
black=T.max(2)<=6;keep=(M>=0)|~black# what is painted stays, also the rim round a piece
# the outermost painted dots round a piece are already mixed with the black: they are taken anew from two dots further in
rim=keep&(M<0)&(cv2.dilate((black&(M<0)).astype('u1'),np.ones((5,5),'u1'))>0);keep&=~rim
pad=128;big=np.pad(keep,pad,mode='wrap');idx=distance_transform_edt(~big,return_distances=False,return_indices=True)[:,pad:-pad,pad:-pad];N=T[(idx[0]-pad)%H,(idx[1]-pad)%W]
print('filled %.1f %%'%(100*(~keep).mean()),'dots inside pieces changed',int((N!=T).any(2)[M>=0].sum()))
png=cv2.imencode('.png',N[...,::-1],[cv2.IMWRITE_PNG_COMPRESSION,9])[1].tobytes();v=j['bufferViews'][j['images'][im]['bufferView']];o=v.get('byteOffset',0);old=v['byteLength'];end=min(len(B),o+old+(-old%4));p=png+b'\0'*(-len(png)%4);shift=len(p)-(end-o);B[o:end]=p
for w in j['bufferViews']:
    if w is not v and w.get('byteOffset',0)>o:w['byteOffset']+=shift
v['byteLength']=len(png);j['images'][im]['mimeType']='image/png';j['buffers'][0]['byteLength']=len(B);t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4)
open(out,'wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(t)+len(B),len(t),0x4E4F534A)+t+struct.pack('<II',len(B),0x004E4942)+bytes(B));print(out,'picture',old,'->',len(png))
