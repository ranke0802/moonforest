# faceview.py : the locked face straight from the front in the 1024 crop of the expression sheets: its paint, its depth, what is skin
import sys,os,json,ctypes,numpy as np,cv2;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from place import cams;H='/home/claude/wt/out-heads';R=ctypes.CDLL(H+'/tools/ras.so');pt=lambda a:a.ctypes.data_as(ctypes.c_void_p)
SEATZ={'e':(0,0,0),'j':(0,.002,.026)};OFF={'e':(262,380,470),'j':(290,440,470)}
def grid(who):
    C=cams(who)['front'];o=OFF[who];k=C['k']*1024/o[2];tx,ty,_=SEATZ[who];return k,(C['u0']-o[0])*1024/o[2]-tx*k,(C['v0']-o[1])*1024/o[2]+ty*k   # u=x*k+a, v=b-y*k
def near(who,D,N=1024):   # brow, lashes and iris that were filed with the hair: what lies within some millimetres of the skin round the eyes
    F,L,P=D['F'],D['L'],D['P'];Z=view(who,(0,),face=False)[1];g=np.isfinite(Z);G=lambda a:cv2.GaussianBlur(a.astype('f4'),(0,0),30);base=G(np.where(g,Z,0))/np.maximum(G(g),1e-3);k,a,b=grid(who);c=P[F].mean(1);u=(c[:,0]*k+a).clip(0,N-1).astype(int);v=(b-c[:,1]*k).clip(0,N-1).astype(int);out=np.zeros(len(F),bool)
    for x0,y0,x1,y1,lo,hi in EYEBOX.get(who,[]):out|=(L==1)&(u>x0)&(u<x1)&(v>y0)&(v<y1)&(c[:,2]>base[v,u]+lo)&(c[:,2]<base[v,u]+hi)
    return out
EYEBOX={'j':[(585,165,875,350,-.006,.0045)]}
def view(who,labels=(0,),N=1024,face=True):
    D=np.load(f'{H}/plain/{who}-head.npz');T=cv2.imread(f'{H}/plain/{who}-tex.png');k,a,b=grid(who);P,F,L,U=D['P'],D['F'],D['L'],D['U'];s=np.isin(L,labels)|(near(who,D) if face else False);I=np.ascontiguousarray(F[s],'i4');A=np.ascontiguousarray(np.c_[P[:,0]*k+a,b-P[:,1]*k,P[:,2]],'f4');Z=np.full(N*N,-9e9,'f4');ID=np.full(N*N,-1,'i4');B=np.zeros((N*N,3),'f4');R.ras(len(I),pt(I),pt(A),N,N,pt(Z),pt(ID),pt(B));m=ID>=0;im=np.full((N*N,3),240,'u1');uv=(U[I[ID[m]]]*B[m][:,:,None]).sum(1);im[m]=np.concatenate([cv2.remap(T,(uv[q:q+30000,0]*2048-.5).astype('f4').reshape(-1,1),(uv[q:q+30000,1]*2048-.5).astype('f4').reshape(-1,1),1).reshape(-1,3) for q in range(0,len(uv),30000)]);return im.reshape(N,N,3),np.where(m,Z,np.nan).reshape(N,N)
