import numpy as np,json,struct,sys,os
d=np.load('/tmp/head.npz');Q,I,UV,J,W,T,part,N=[d[k] for k in ('Q','I','UV','J','W','T','part','N')]
# PLANAR: the face takes the front sheet (paint.py)
fv=np.unique(T[part==1]);p=Q[I[fv]];UV[fv,0]=(p[:,0]+.066)/.132;UV[fv,1]=(.917-p[:,1])/.132
ft=np.where(part==1)[0];c=Q[I[T[ft]]];n_=np.cross(c[:,1]-c[:,0],c[:,2]-c[:,0]);n_/=np.linalg.norm(n_,axis=1,keepdims=True)+1e-15
OLD=np.load('/tmp/head.npz')['UV'];import io,sys as _s;_s.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import image;from PIL import Image
tex=np.array(Image.open(io.BytesIO(image('V6_Face_Padded_Colour'))).convert('RGB')).astype(float)
cor=T[ft].reshape(-1);col=tex[np.clip((OLD[cor,1]*2048).astype(int),0,2047),np.clip((OLD[cor,0]*2048).astype(int),0,2047)];SK=np.array([237,201,181.]);PK=np.array([215,152,134.])
tt=((col-SK)@(PK-SK))/((PK-SK)@(PK-SK));res=np.linalg.norm(col-(SK+np.clip(tt,0,1.2)[:,None]*(PK-SK)),axis=1);p=Q[I[cor]];nn=N[I[cor]]
feat=lambda p,n:np.stack([np.ones(len(p)),np.abs(p[:,0])*20,(p[:,1]-.82)*50,(p[:,2]-.08)*30,n[:,1],n[:,2],((p[:,2]-.08)*30)**2,((p[:,1]-.82)*50)**2],1)
ok=(res<22)&(p[:,1]<.84);w=np.ones(ok.sum());X=feat(p[ok],nn[ok]);
for _ in range(15):
    q=np.linalg.lstsq(X*w[:,None],np.clip(tt[ok],0,1)*w,rcond=None)[0];w=1/(1+(np.abs(X@q-np.clip(tt[ok],0,1))/.15)**2)
under=ft[(n_[:,2]<.30)&(c[:,:,1].mean(1)<.838)];new=T[under].reshape(-1);b=len(I);t_=np.clip(feat(Q[I[new]],N[I[new]])@q,0,1)
I=np.concatenate([I,I[new]]);UV=np.vstack([UV,np.stack([.01+.38*t_,np.full(len(new),.985)],1)]);J=np.vstack([J,J[new]]);W=np.vstack([W,W[new]]);T[under]=np.arange(len(new)).reshape(-1,3)+b;print('under the jaw',len(under),'t',np.percentile(t_,[0,25,50,75,100]).round(2))
OFF=.0003;out=[];blob=b''
lo=Q.min(0)-.001;hi=Q.max(0)+.001
def pack(name,t,uv,hull):
    global blob
    c=t.reshape(-1);n=N[I[c]].copy();p=Q[I[c]].copy()
    if hull:p=p+n*OFF
    key=np.concatenate([np.round((p-lo)/(hi-lo)*65535),np.round(n*127),np.round(np.clip(UV[c],0,1)*65535) if uv else np.zeros((len(c),2)),J[c],np.round(W[c]*255)],1).astype(np.int64)
    # a corner with weights that sum to 255
    w=key[:,-4:];w[:,0]+=255-w.sum(1);key[:,-4:]=w
    u,i=np.unique(key,axis=0,return_inverse=True);i=i.ravel().reshape(-1,3)
    if hull:i=i[:,[0,2,1]]
    order=np.unique(i.ravel(),return_index=True);rank=np.argsort(np.argsort(order[1]));u=u[np.argsort(rank)] if False else u
    parts=[u[:,:3].astype('<u2').tobytes(),u[:,3:6].astype('i1').tobytes(),(u[:,6:8].astype('<u2').tobytes() if uv else b''),u[:,8:12].astype('u1').tobytes(),u[:,12:16].astype('u1').tobytes(),i.astype('<u2' if len(u)<65536 else '<u4').tobytes()]
    at=[]
    for b in parts:
        while len(blob)%4:blob+=b'\0'
        at.append(len(blob));blob+=b
    out.append(dict(name=name,v=len(u),t=len(i),uv=uv,at=at))
earL=(part==2)&(Q[I[T[:,0]]][:,0]>0);earR=(part==2)&~earL
for name,m,uv in (('Hair',part==0,'uv'),('Face',part==1,'uv4'),('Ear.L',earL,'uv'),('Ear.R',earR,'uv'),('Neck',part==3,'uv3')):
    pack('Warrior_'+name,T[m],uv,False)
h=json.dumps(dict(ink=OFF,lo=lo.tolist(),hi=hi.tolist(),meshes=out)).encode();h+=b' '*(-len(h)%4)
open(sys.argv[1],'wb').write(struct.pack('<I',len(h))+h+blob);print(len(blob),[(o['name'],o['v'],o['t']) for o in out])
