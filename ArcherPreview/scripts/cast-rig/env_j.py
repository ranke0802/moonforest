import pickle,numpy as np,cv2,ctypes
from scipy.spatial import cKDTree
L=ctypes.CDLL('/home/claude/work/head/c/orast.so');F=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def front(P,I,x0=-.13,y1=1.71,w=260,h=240,k=1000.):
    # greatest z over each square millimetre
    A=np.ascontiguousarray(np.c_[(P[:,0]-x0)*k,(y1-P[:,1])*k,P[:,2]],'f4');Z=np.full(w*h,-9.,'f4');C=np.zeros((h,w,3),'u1');uv=np.zeros((len(P),2),'f4');T=np.zeros((2,2,3),'u1');I=np.ascontiguousarray(I,'i4');L.orast(len(I),F(I),F(A),F(uv),F(T),2,2,w,h,F(Z),F(C));return Z.reshape(h,w)
def split(S):
    P,I=S['P'],S['i'];pt=np.rint(S['part']).astype(int);z=np.load('j-skinhair.npz');T=cv2.imread('j-tex-head-raw.png');H,W=T.shape[:2];uv=S['uv'];c=T[np.clip((uv[I].mean(1)[:,1]*H).astype(int),0,H-1),np.clip((uv[I].mean(1)[:,0]*W).astype(int),0,W-1)].astype(float);lum=c@np.array([.114,.587,.299]);cc=P[I].mean(1);ds=cKDTree(z['s']).query(cc)[0];dh=cKDTree(z['h']).query(cc)[0];p0=pt[I[:,0]]
    skin=(p0==7)|(p0==15)|(p0==0)&((lum>135)|(ds<dh)&(ds<.002)&(cc[:,1]<1.56));return p0,skin,cc
if __name__=='__main__':
    S=pickle.load(open('j-mesh.pkl','rb'))['head'];P,I=S['P'],S['i'];p0,skin,cc=split(S);Es=front(P,I[skin&(p0!=15)]);Eh=front(P,I[~skin&(p0==0)]);Et=front(P,I[~skin])
    np.set_printoptions(linewidth=250,suppress=True)
    for nm,E in(('skin',Es),('hair',Eh),('all',Et)):
        print(nm);print('y\\x',np.arange(-100,101,10))
        for y in range(1600,1490,-10):print(y,[int(round(E[1710-y,x+130]*1000)) if E[1710-y,x+130]>-1 else -999 for x in range(-100,101,10)])
