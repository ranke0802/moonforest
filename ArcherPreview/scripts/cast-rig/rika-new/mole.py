# mole.py IN.glb OUT.glb [PAINT-4096.png OUT.png] : one beauty mark under her LEFT eye (author 2026-12-30 16:52: "리카 오른쪽 눈 밑에 점하나만 찍어줘", 17:03: "점 반대쪽."), painted into the head's own colour picture, so every mood has it.
# Round on her skin, not in the picture: each point of the picture is asked where on her face it lies. Twice does no harm (the same dot over itself). MARK: where (picture of face.py), how wide (mm), colour.
import sys,json,struct,os
import numpy as np,cv2
import face as V
from look import Model,cam,draw
# Her cheek turns away there: round on the skin it stood upright from the front; `lean` widens it halfway, so that it is round for whoever stands between straight ahead and her left side.
MARK=dict(at=(765,520),wide=2.25,soft=.36,colour=(88,48,38),strong=.94,lean=.5)
def spot(m,at):
    # the place on her skin, straight from the front
    h=m.head;P,F=h['P'],h['F'];n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);c=P[F].mean(1);keep=(n[:,2]>0)&(c[:,2]>.03);_,z,ID,B=draw(h,cam(),V.MID,V.SPAN,V.N,keep=keep);x,y=at;f=F[ID[y,x]];o=n[ID[y,x]];r=np.linalg.norm(P[F].mean(1)-(P[f]*B[y,x][:,None]).sum(0),axis=1)<.007;q=(n[r&keep]).sum(0);q/=np.linalg.norm(q);return (P[f]*B[y,x][:,None]).sum(0),q
def dot(T,h,centre,o=MARK,look=np.array([0,0,1.])):
    # T: the picture (bgr) in any size
    n=T.shape[0];P,F,U=h['P'],h['F'],h['U'];r=o['wide']/2000;side_=np.cross([0,1.,0],look);side_/=np.linalg.norm(side_);squeeze=1-(1-abs(look[2])/np.hypot(look[0],look[2]))*o['lean'];near=np.flatnonzero(np.linalg.norm(P[F].mean(1)-centre,axis=1)<.030);out=T.astype('f4').copy();best=np.full(T.shape[:2],9.,'f4')
    for t in near:
        uv=U[F[t]]*n-.5;q=P[F[t]];x0,y0=np.floor(uv.min(0)).astype(int)-3;x1,y1=np.ceil(uv.max(0)).astype(int)+4;x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,n),min(y1,n);gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));a,b,c=uv;d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9:continue
        l0=((b[1]-c[1])*(gx-c[0])+(c[0]-b[0])*(gy-c[1]))/d;l1=((c[1]-a[1])*(gx-c[0])+(a[0]-c[0])*(gy-c[1]))/d;l2=1-l0-l1;side=np.minimum(np.minimum(l0,l1),l2);size=max(np.linalg.norm(b-a),np.linalg.norm(c-a));ok=side*size>-2.6   # (two points past its edge: the seam)
        w=np.stack([l0,l1,l2],-1);X=(w[...,None]*q[None,None]).sum(2);D=X-centre;a_=D@side_;far=np.sqrt(np.maximum((D**2).sum(2)-a_**2*(1-squeeze**2),0));s=best[y0:y1,x0:x1];s[ok]=np.minimum(s[ok],far[ok])
    e=o['soft']/1000;k=np.clip((r+e/2-best)/e,0,1);k=k*k*(3-2*k)*o['strong'];print('dot: %d points of %d wide, seams %d'%((k>.5).sum(),n,0));return (out*(1-k[...,None])+np.array(o['colour'][::-1],'f4')*k[...,None]).round().clip(0,255).astype('u1')
def glb(path,out,change):
    b=open(path,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=bytearray(b[28+n:]);mat=next(i for i,q in enumerate(j['materials']) if 'head' in q['name']);src=j['textures'][j['materials'][mat]['pbrMetallicRoughness']['baseColorTexture']['index']]['source'];im=j['images'][src];v=j['bufferViews'][im['bufferView']];o=v.get('byteOffset',0);T=cv2.imdecode(np.frombuffer(bytes(B[o:o+v['byteLength']]),'u1'),1);new=change(T);png=cv2.imencode('.png',new,[cv2.IMWRITE_PNG_COMPRESSION,9])[1].tobytes()
    # every view behind it moves by what the picture has grown or shrunk
    pad=lambda q:q+b'\0'*(-len(q)%4);old=v['byteLength'];whole=old+(-old%4);end=o+whole if o+whole<=len(B) else len(B);png2=pad(png);shift=len(png2)-(end-o);B[o:end]=png2
    for k,w in enumerate(j['bufferViews']):
        if w is not v and w.get('byteOffset',0)>o:w['byteOffset']+=shift
    v['byteLength']=len(png);im['mimeType']='image/png';j['buffers'][0]['byteLength']=len(B);t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4);open(out,'wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(t)+len(B),len(t),0x4E4F534A)+t+struct.pack('<II',len(B),0x004E4942)+bytes(B));return T,new
if __name__=='__main__':
    m=Model(sys.argv[1]);c,way=spot(m,MARK['at']);print('on her skin at',c.round(4),'which looks',way.round(2));glb(sys.argv[1],sys.argv[2],lambda T:dot(T,m.head,c,look=way))
    if len(sys.argv)>4:cv2.imwrite(sys.argv[4],dot(cv2.imread(sys.argv[3]),m.head,c,look=way),[cv2.IMWRITE_PNG_COMPRESSION,9])
