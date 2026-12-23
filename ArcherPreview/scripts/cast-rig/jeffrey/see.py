# see.py OUT.jpg : the whole man offline: body without its old head, and the new head
from gh import *
import pickle
M=Glb('/home/claude/faces/r3/youth.glb');d=pickle.load(open('new.pkl','rb'));sheet=cv2.imread('sheet.png');keep=np.load('keep.npy') if len(sys.argv)<9 else None
scarf=np.load('scarf.npy')
class O:pass
def both(yaw,span,cy,S,pitch=0,shade=.2,cx=0):
    ss_=2;w=S*ss_;k=w/span;c0=turn(np.array([[0,cy,0.]]),0,pitch)[0,1];col=np.zeros((w,w,3),'f4');Zb=np.full((w,w),-1e9,'f4');hit=np.zeros((w,w),bool)
    I=M.F[scarf][:,::-1];LP=M.P-M.N*.0035
    for P,N,F,uv,tex in((M.P,M.N,M.F[keep],M.U[M.F[keep]],M.tex),(LP,-M.N,I,M.U[I],(M.tex*.86).astype('u1')),(d['V'],d['N'],d['F'],d['cuv'],sheet)):
        R=turn(P,yaw,pitch);n=turn(N,yaw,pitch);A=np.stack([(R[:,0]-cx)*k+w/2,(c0-R[:,1])*k+w/2,R[:,2]*k],1);Z,Q,b=ras(A,F,w,w,cull=True);m=(Q>=0)&(Z>Zb);q=np.maximum(Q,0);c=samp(tex,(uv[q]*b[...,None]).sum(-2)).astype('f4');nn=at(n,F,Q,b);nn/=np.linalg.norm(nn,axis=-1,keepdims=True)+1e-9;l=(nn*np.array([.35,.55,.76])).sum(-1);t=np.clip((l-.12)/.10,0,1);c*=(1-shade*(1-t))[...,None];col[m]=c[m];Zb[m]=Z[m];hit|=m
    z=np.where(hit,Zb,-1e4);e=np.zeros_like(z)
    for dx,dy in((2,0),(-2,0),(0,2),(0,-2)):e=np.maximum(e,np.roll(z,(dy,dx),(0,1))-z)
    col*=(1-np.clip((e/k-.006)/.004,0,1)*.75)[...,None];col[~hit]=(241,240,244);return cv2.resize(col.clip(0,255).astype('u1'),(S,S),interpolation=cv2.INTER_AREA)
if __name__=='__main__':
    cv2.imwrite(sys.argv[1],np.concatenate([row([both(0,.42,1.66,620),both(-45,.42,1.66,620),both(45,.42,1.66,620)]),row([both(-90,.42,1.66,620),both(180,.42,1.66,620),both(20,.42,1.66,620,pitch=25)])]),[1,90])
