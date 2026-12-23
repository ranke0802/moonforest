# parts3.py who x0 x1 y0 y1 out.jpg view... : head parts in plain colours, shaded by facing
import sys,pickle,numpy as np,cv2,ctypes
L=ctypes.CDLL('/home/claude/work/head/c/orast.so');who=sys.argv[1];x0,x1,y0,y1=map(float,sys.argv[2:6]);S=pickle.load(open(who+'-mesh.pkl','rb'))['head'];px=760;k=px/(y1-y0);w,h=int((x1-x0)*k),px;F=lambda a:a.ctypes.data_as(ctypes.c_void_p);pt=np.rint(S['part']).astype(int);ids=np.unique(pt)
pal={0:(150,190,235),7:(90,220,90),14:(230,120,60),15:(60,60,230),16:(200,80,200),3:(80,200,220)};P,N=S['P'],S['N'];ims=[]
for a in sys.argv[7:]:
    t=np.radians(float(a));f=N[:,0]*np.sin(t)+N[:,2]*np.cos(t);T=np.zeros((32,64,3),'u1')
    for i in range(32):
        c=np.array(pal.get(i,(128,128,128)),float)
        for j in range(64):T[i,j]=(c*(.45+.55*max(0,j/63*2-1))+(0 if j>31 else 30)).clip(0,255)
    uv=np.ascontiguousarray(np.c_[(f*.5+.5)*.97+.01,(pt+.5)/32],'f4');Z=np.full(w*h,-9e9,'f4');C=np.full((h,w,3),240,'u1');A=np.ascontiguousarray(np.c_[(P[:,0]*np.cos(t)-P[:,2]*np.sin(t)-x0)*k,(y1-P[:,1])*k,(P[:,0]*np.sin(t)+P[:,2]*np.cos(t))*1000],'f4');I=np.ascontiguousarray(S['i'],'i4');L.orast(len(I),F(I),F(A),F(uv),F(T),64,32,w,h,F(Z),F(C));ims.append(C)
cv2.imwrite(sys.argv[6],np.hstack(ims),[1,88])
