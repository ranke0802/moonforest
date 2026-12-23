import sys,json,struct,numpy as np,cv2,io
from PIL import Image
def load(p):
    b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
    T={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8};K={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);k=K[a['type']];d=T[a['componentType']];s=v.get('byteStride')
        if s and s!=k*np.dtype(d).itemsize:
            raw=np.frombuffer(B,np.uint8,s*(a['count']-1)+k*np.dtype(d).itemsize,o);idx=np.arange(a['count'])[:,None]*s+np.arange(k*np.dtype(d).itemsize);return raw[idx].copy().view(d).reshape(a['count'],k)
        return np.frombuffer(B,d,a['count']*k,o).reshape(-1,k)
    pr=j['meshes'][0]['primitives'][0];im=j['images'][0];v=j['bufferViews'][im['bufferView']];img=np.array(Image.open(io.BytesIO(B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB'))
    return acc(pr['attributes']['POSITION']).astype(float),acc(pr['attributes']['NORMAL']).astype(float),acc(pr['attributes']['TEXCOORD_0']).astype(float),acc(pr['indices']).reshape(-1,3).astype(int),img,j,B
if __name__=='__main__':
    p=sys.argv[1];P,N,U,F,I,_,_=load(p);S=1000;out=[]
    r=np.random.default_rng(1);A=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1);f=r.choice(len(F),3000000,p=A/A.sum());w=r.dirichlet([1,1,1],len(f))
    q=(P[F[f]]*w[...,None]).sum(1);u=(U[F[f]]*w[...,None]).sum(1);c=I[(u[:,1]*I.shape[0]).astype(int).clip(0,I.shape[0]-1),(u[:,0]*I.shape[1]).astype(int).clip(0,I.shape[1]-1)]
    for (h,d,s) in ((0,2,1),(2,0,-1)):   # front: x right, seen from +z; side: seen from -x(z right)
        im=np.full((S,700,3),235,np.uint8);x=(q[:,h]*S+350).astype(int);y=(S-1-q[:,1]*S).astype(int).clip(0,S-1);o=np.argsort(q[:,d]*s);ok=(x[o]>=0)&(x[o]<700);im[y[o][ok],x[o][ok]]=c[o][ok]
        for k in range(0,20):
            Y=S-1-k*50;cv2.line(im,(0,Y),(699,Y),(255,0,0) if k%2==0 else (255,170,170),1);cv2.putText(im,f'{k*5}',(2,Y-2),0,.4,(0,0,0),1)
        for k in range(-6,7):
            X=350+k*50;cv2.line(im,(X,0),(X,S-1),(0,0,255) if k==0 else (150,150,255),1);cv2.putText(im,f'{k*5}',(X+2,12),0,.4,(0,0,0),1)
        out.append(im)
    cv2.imwrite(sys.argv[2],np.concatenate(out,1)[:,:,::-1])
