# capehem_e.py : a hand's breadth of the cape's back hem had the blouse's cream on it. It gets the cape's own purple, darker to the edge as the rest of the hem.
import cv2,json,struct,sys,numpy as np
f=sys.argv[1];b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bb=b[28+n:]
C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4};Ty={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
def acc(i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(bb[o:o+a['count']*C[a['type']]*np.dtype(Ty[a['componentType']]).itemsize],Ty[a['componentType']]).reshape(a['count'],-1)
p=j['meshes'][0]['primitives'][1];A=p['attributes'];P,U,J,W,F=acc(A['POSITION']),acc(A['TEXCOORD_0']),acc(A['JOINTS_0']),acc(A['WEIGHTS_0']),acc(p['indices']).reshape(-1,3);N=[j['nodes'][i]['name'] for i in j['skins'][0]['joints']]
cape=np.array([n.startswith('cloth_cape') for n in N]);c=(W*cape[J]).sum(1);T=cv2.imread('e-tex-body.png');S=T.shape[0];m=P[F].mean(1);z=(m[:,1]>1.07)&(m[:,1]<1.16)&(m[:,2]<-.05)&(c[F].min(1)>.3);print('hem triangles',z.sum())
M=np.zeros((S,S),'u1');Y=np.zeros((S,S),'f4')
for t in np.flatnonzero(z):
    q=(U[F[t]]*S);cv2.fillConvexPoly(M,np.round(q*16).astype(int),255,shift=4);x0,y0=np.floor(q.min(0)).astype(int)-1;x1,y1=np.ceil(q.max(0)).astype(int)+2;gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
    if abs(d)<1e-9:continue
    a=((q[1,1]-q[2,1])*(gx-q[2,0])+(q[2,0]-q[1,0])*(gy-q[2,1]))/d;e=((q[2,1]-q[0,1])*(gx-q[2,0])+(q[0,0]-q[2,0])*(gy-q[2,1]))/d;g=1-a-e;k=(a>-.2)&(e>-.2)&(g>-.2);h=a*P[F[t][0],1]+e*P[F[t][1],1]+g*P[F[t][2],1];Y[np.clip(gy[k],0,S-1),np.clip(gx[k],0,S-1)]=h[k]
M=cv2.dilate(M,np.ones((3,3)));B=T.astype(int);cream=(M>0)&(B[...,1]-B[...,0]>6)&(B.mean(2)>150);cream=cv2.morphologyEx(cream.astype('u1'),cv2.MORPH_CLOSE,np.ones((5,5)))>0;cream=(cv2.dilate(cream.astype('u1'),np.ones((5,5)))>0)&(M>0)
own=(M>0)&~cream&(B[...,0]-B[...,1]>3)&(B.mean(2)>140);col=np.median(T[own],0);print('cream',cream.sum(),'of',(M>0).sum(),'purple',col);
if not cream.sum():raise SystemExit
R=np.tile(col.astype('f4'),(S,S,1));near=Y<np.percentile(Y[cream&(Y>0)],22);R[near]*=.72;R=cv2.GaussianBlur(R,(0,0),2);w=cv2.GaussianBlur(cream.astype('f4'),(0,0),1.1)[...,None];T=np.clip(T*(1-w)+R*w,0,255).astype('u1');cv2.imwrite('e-tex-body.png',T)
