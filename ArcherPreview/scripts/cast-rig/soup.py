# soup.py : raw generated meshes as corner soup in the rig's rest space, with their own paint. head(who) -> P(3F,3) UV(3F,2) texture, welded ids
import sys;sys.path.insert(0,'/home/claude/work/rig')
import pickle,numpy as np,cv2,json,struct,io
from g import G
from PIL import Image
def tex(f):
    g=G(f);j=g.j;v=j['bufferViews'][j['images'][0]['bufferView']];o=v.get('byteOffset',0);return np.array(Image.open(io.BytesIO(bytes(g.b[o:o+v['byteLength']]))).convert('RGB'))[...,::-1].copy()
def raw(f):
    g=G(f);p=g.j['meshes'][0]['primitives'][0];return g.acc(p['attributes']['POSITION']),g.acc(p['attributes']['TEXCOORD_0']),g.acc(p['indices']).astype(int).reshape(-1,3)
def head(who,rig=None):
    D=pickle.load(open(rig or who+'-rigw.pkl','rb'));P,U,I=raw(who+'h.glb');F=D['F']['head'];Fi=np.asarray(D['FHi']);n0=D['off'][1];sk=np.load(who+('h-skin2.npy' if who=='e' else 'h-skin.npy'));sk=np.r_[sk,np.zeros(max(0,len(D['Q'])-len(sk)))]
    return D,F,U[I[Fi]],sk,tex(who+'h.glb')
def draw(P3,UV3,T,view,box,k=900,back=(240,240,240),shade=False):
    H,W=T.shape[:2];t=np.radians(view);x0,x1,y0,y1=box;s=k/max(x1-x0,y1-y0);w_,h_=int((x1-x0)*s),int((y1-y0)*s);A=np.stack([P3[...,0]*np.cos(t)-P3[...,2]*np.sin(t),P3[...,1],P3[...,0]*np.sin(t)+P3[...,2]*np.cos(t)],-1)
    ok=(A[...,0].max(1)>x0)&(A[...,0].min(1)<x1)&(A[...,1].max(1)>y0)&(A[...,1].min(1)<y1);A,UV=A[ok],UV3[ok];fn=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]);ar=np.linalg.norm(fn,axis=1)/2;n=np.maximum((ar*s*s*4).astype(int),6);i=np.repeat(np.arange(len(A)),n);r=np.random.RandomState(0).rand(len(i),2);f=r.sum(1)>1;r[f]=1-r[f];b=np.c_[1-r.sum(1),r]
    q=(A[i]*b[...,None]).sum(1);u=(UV[i]*b[...,None]).sum(1);c=T[np.clip((u[:,1]*H).astype(int),0,H-1),np.clip((u[:,0]*W).astype(int),0,W-1)].astype(float)
    if shade:c=c*(.72+.28*np.clip((fn[:,0]*.3+fn[:,1]*.5+fn[:,2]*.8)/np.maximum(2*ar,1e-12),-1,1))[i][:,None]
    C=np.full((h_,w_,3),back,'u1');x=((q[:,0]-x0)*s).astype(int);y=((y1-q[:,1])*s).astype(int);g=(x>=0)&(x<w_)&(y>=0)&(y<h_);o=np.argsort(q[g,2]);C[y[g][o],x[g][o]]=c[g][o].clip(0,255);return C
if __name__=='__main__':
    D,F,UV,sk,T=head('e');Q=D['rest'];s3=sk[F].mean(1);print('skin faces',(s3>.5).sum(),'of',len(F));k=s3>.4
    c=Q[F].mean(1);e=k&(np.abs(c[:,0])>.052)&(c[:,1]>1.43)&(c[:,1]<1.51)&(c[:,2]>-.035)&(c[:,2]<.03);print('ear',e.sum(),Q[F[e]].reshape(-1,3).min(0).round(3),Q[F[e]].reshape(-1,3).max(0).round(3))
    o=[draw(Q[F[k]],UV[k],T,90,(-.10,.06,1.40,1.53)),draw(Q[F[k]],UV[k],T,0,(-.09,.09,1.39,1.53)),draw(Q[F[k]],UV[k],T,-90,(-.06,.10,1.40,1.53))];h=max(a.shape[0] for a in o);cv2.imwrite('/tmp/o.png',np.hstack([np.pad(a,((0,h-a.shape[0]),(0,0),(0,0))) for a in o]))
