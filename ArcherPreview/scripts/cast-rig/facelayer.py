# facelayer.py GLB x0 x1 y0 y1 px/mm : the face's own skin straight from the front, whatever hangs before it. Gives color image (BGR), z, normals.
import json,struct,numpy as np,cv2
C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16};T={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
def load(f,prim=0):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bb=b[28+n:]
    def acc(i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(bb[o:o+a['count']*C[a['type']]*np.dtype(T[a['componentType']]).itemsize],T[a['componentType']]).reshape(a['count'],-1)
    p=j['meshes'][0]['primitives'][prim];A=p['attributes'];m=j['materials'][p['material']];t=m['pbrMetallicRoughness']['baseColorTexture']['index'];im=j['images'][j['textures'][t]['source']];v=j['bufferViews'][im['bufferView']];tex=cv2.imdecode(np.frombuffer(bb[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']],'u1'),1)
    names=[j['nodes'][i]['name'] for i in j['skins'][0]['joints']];ib=acc(j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    return dict(P=acc(A['POSITION']),N=acc(A['NORMAL']),U=acc(A['TEXCOORD_0']),J=acc(A['JOINTS_0']),W=acc(A['WEIGHTS_0']),F=acc(p['indices']).reshape(-1,3).astype(int),tex=tex,names=names,ib=ib,factor=m['pbrMetallicRoughness'].get('baseColorFactor'))
def layer(M,x0,x1,y0,y1,k,zmin,over=None,thick=.005):
    # over: the first answer; then of two skins one over the other (the head was put together of pieces) the outer one, no more than `thick` before it
    if over is None:
        Z0=layer(M,x0,x1,y0,y1,k,zmin,over=False)[1];return layer(M,x0,x1,y0,y1,k,zmin,over=Z0,thick=thick)
    second=over is not False
    w,h=int(round((x1-x0)*1000*k)),int(round((y1-y0)*1000*k));P,F=M['P'],M['F'];Z=np.full((h,w),-np.inf if second else np.inf,'f4');uv=np.zeros((h,w,2),'f4');nn=np.zeros((h,w,3),'f4');top=np.full((h,w),-np.inf,'f4');ID=np.full((h,w),-1,int)
    t=P[F];keep=(t[:,:,0].max(1)>x0)&(t[:,:,0].min(1)<x1)&(t[:,:,1].max(1)>y0)&(t[:,:,1].min(1)<y1);fn=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);keep&=(fn[:,2]>0)
    for id_ in np.flatnonzero(keep):
        f=F[id_]
        a=np.stack([(P[f,0]-x0)*1000*k,(y1-P[f,1])*1000*k],1);bx0,by0=np.maximum(np.floor(a.min(0)).astype(int),0);bx1,by1=np.minimum(np.ceil(a.max(0)).astype(int)+1,[w,h])
        if bx1<=bx0 or by1<=by0:continue
        gx,gy=np.meshgrid(np.arange(bx0,bx1)+.5,np.arange(by0,by1)+.5);d=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(d)<1e-9:continue
        u=((a[1,1]-a[2,1])*(gx-a[2,0])+(a[2,0]-a[1,0])*(gy-a[2,1]))/d;v=((a[2,1]-a[0,1])*(gx-a[2,0])+(a[0,0]-a[2,0])*(gy-a[2,1]))/d;s=1-u-v;e=-1e-4;m=(u>=e)&(v>=e)&(s>=e)
        if not m.any():continue
        z=u*P[f[0],2]+v*P[f[1],2]+s*P[f[2],2];S=(slice(by0,by1),slice(bx0,bx1));top[S]=np.where(m,np.maximum(top[S],z),top[S]);m&=(z>Z[S])&(z<over[S]+thick) if second else (z>zmin)&(z<Z[S])
        if not m.any():continue
        Z[S]=np.where(m,z,Z[S]);ID[S][m]=id_;uv[S][m]=(u[...,None]*M['U'][f[0]]+v[...,None]*M['U'][f[1]]+s[...,None]*M['U'][f[2]])[m];nn[S][m]=(u[...,None]*M['N'][f[0]]+v[...,None]*M['N'][f[1]]+s[...,None]*M['N'][f[2]])[m]
    M['ID']=ID;n=M['tex'].shape[0];c=cv2.remap(M['tex'],uv[...,0]*n-.5,uv[...,1]*n-.5,cv2.INTER_LINEAR);c[~np.isfinite(Z)]=(255,0,255);return c,Z,nn,top
def grid(im,x0,y1,k,step=5):
    im=im.copy();h,w=im.shape[:2]
    for g in np.arange(np.ceil((y1-h/k/1000)*1000/step)*step,y1*1000,step):yy=min(int((y1*1000-g)*k),h-1);im[yy,::4]=(255,120,0);cv2.putText(im,'%g'%g,(2,yy-2),0,.4,(200,0,0),1)
    for g in np.arange(np.ceil(x0*1000/step)*step,x0*1000+w/k,step):xx=int((g-x0*1000)*k);im[::4,xx]=(255,120,0);cv2.putText(im,'%g'%g,(xx+2,12),0,.4,(200,0,0),1)
    return im
if __name__=='__main__':
    H='/home/claude/work/head/';E=load(H+'e67v8.glb');J=load(H+'j45.glb');J['P']=J['P']*100
    for M,q in((E,'e'),(J,'j')):
        P=M['P'];hw=M['W'][np.arange(len(P)),M['W'].argmax(1)];y=P[:,1];print(q,P.min(0).round(3),P.max(0).round(3),M['factor'])
    c,Z,n,t=layer(E,-.05,.05,1.435,1.495,12,.06);cv2.imwrite('/tmp/le.png',grid(c,-.05,1.495,12));print(Z[np.isfinite(Z)].min(),Z[np.isfinite(Z)].max())
    c,Z,n,t=layer(J,-.055,.055,1.56,1.63,11,.05);cv2.imwrite('/tmp/lj.png',grid(c,-.055,1.63,11));print(Z[np.isfinite(Z)].min(),Z[np.isfinite(Z)].max())
