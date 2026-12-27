from glb import *;import cv2,io,sys
from PIL import Image
def render(P,T,uv,tex,x0,x1,y0,y1,S,back=False,skip=None,ax=0,flip=1):
    # orthographic, nearest z wins; returns rgb, z, tri
    W,H=int((x1-x0)*S),int((y1-y0)*S);im=np.zeros((H,W,3),np.uint8);Z=np.full((H,W),-1e9);I=np.full((H,W),-1)
    th,tw=tex.shape[:2]
    for k,t in enumerate(T):
        if skip is not None and skip[k]:continue
        p=P[t];X=(p[:,0]-x0)*S;Y=(y1-p[:,1])*S
        a,b,c,d=int(max(0,np.floor(X.min()))),int(min(W-1,np.ceil(X.max()))),int(max(0,np.floor(Y.min()))),int(min(H-1,np.ceil(Y.max())))
        if a>b or c>d:continue
        gx,gy=np.meshgrid(np.arange(a,b+1)+.5,np.arange(c,d+1)+.5);D=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0])
        if abs(D)<1e-9:continue
        v=((gx-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(gy-Y[0]))/D;w=((X[1]-X[0])*(gy-Y[0])-(gx-X[0])*(Y[1]-Y[0]))/D;u=1-v-w;m=(u>=-1e-6)&(v>=-1e-6)&(w>=-1e-6)
        z=u*p[0,2]+v*p[1,2]+w*p[2,2];m&=z>Z[c:d+1,a:b+1]
        if not m.any():continue
        q=uv[t];U=(u*q[0,0]+v*q[1,0]+w*q[2,0])[m];V=(u*q[0,1]+v*q[1,1]+w*q[2,1])[m]
        im[c:d+1,a:b+1][m]=tex[np.clip((V*th).astype(int),0,th-1),np.clip((U*tw).astype(int),0,tw-1)];Z[c:d+1,a:b+1][m]=z[m];I[c:d+1,a:b+1][m]=k
    return im,Z,I
if __name__=='__main__':
    f=mesh('Warrior_Face_Mesh');tex=np.array(Image.open(io.BytesIO(image('V6_Face_Padded_Colour'))).convert('RGB'))
    im,Z,I=render(f['POSITION'],f['I'],f['TEXCOORD_3'],tex,-.066,.066,.785,.912,12000)
    np.savez('/tmp/front.npz',im=im,Z=Z,I=I);Image.fromarray(im).save('/tmp/front.jpg',quality=93);print(im.shape)
    n=np.where(Z>-1,Z,np.nan);v=np.nan_to_num((n-np.nanmin(n))/(np.nanmax(n)-np.nanmin(n)));cv2.imwrite('/tmp/frontz.jpg',(v**2*255).astype(np.uint8))
