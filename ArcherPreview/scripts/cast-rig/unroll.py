# unroll.py out.png y0 y1 [mm=.6] : the body unrolled round its middle (0 ahead at the left edge, her left first), outermost cloth on top; and its radius as a map
import sys,os,pickle,numpy as np,cv2,ctypes
L=ctypes.CDLL('/home/claude/work/head/c/orast.so');F=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def unroll(S,T,y0,y1,mm=.6,hide=(2,8,10,22,19),r0=.17,C=(.003,-.005),W=None):
    P,I=S['P'],S['i'];pt=np.rint(S['part'][I[:,0]]).astype(int);I=I[~np.isin(pt,hide)];a=np.degrees(np.arctan2(P[:,0]-C[0],P[:,2]-C[1]))%360;r=np.hypot(P[:,0]-C[0],P[:,2]-C[1]);t=a[I];wide=np.ptp(t,axis=1)>180;t=np.where(wide[:,None]&(t<180),t+360,t);w=W or int(2*np.pi*r0/(mm*.001));h=int((y1-y0)/(mm*.001));k=w/360
    B=np.concatenate([np.stack([t+q,P[I][...,1],r[I]],-1) for q in(0,-360)]);uv=np.concatenate([S['uv'][I]]*2).reshape(-1,2).astype('f4');A=np.ascontiguousarray(np.c_[(B[...,0].ravel())*k,(y1-B[...,1].ravel())/(y1-y0)*h,B[...,2].ravel()*1000],'f4');J=np.arange(len(A),dtype='i4');Z=np.full(w*h,-9e9,'f4');c=np.full((h,w,3),240,'u1');T=np.ascontiguousarray(T);L.orast(len(J)//3,F(J),F(A),F(np.ascontiguousarray(uv)),F(T),T.shape[1],T.shape[0],w,h,F(Z),F(c));return c,Z.reshape(h,w)/1000
if __name__=="__main__":
    S=pickle.load(open(os.environ.get('MESH','e-mesh.pkl'),'rb'))['body'];T=cv2.imread(os.environ.get('TEX','e-tex')+'-body.png');y0,y1=map(float,sys.argv[2:4]);mm=float(sys.argv[4]) if len(sys.argv)>4 else .6;c,Z=unroll(S,T,y0,y1,mm);h,w=Z.shape
    g=c.copy()
    for q in range(0,360,20):x=int(q/360*w);cv2.line(g,(x,0),(x,7),(0,0,0),1);cv2.putText(g,str(q),(x+2,14),0,.4,(0,0,0),1)
    for q in np.arange(np.ceil(y0*20)/20,y1,.05):v=int((y1-q)/(y1-y0)*h);cv2.line(g,(0,v),(8,v),(0,0,0),1);cv2.putText(g,'%.2f'%q,(10,v+4),0,.35,(0,0,0),1)
    cv2.imwrite(sys.argv[1],g)
    if os.environ.get('DROP'):
        n=int(.005/(mm*.001));d=np.zeros_like(Z);d[:-n]=Z[:-n]-Z[n:];e=np.clip(d/.02*255,0,255);e[Z<0]=0;cv2.imwrite(sys.argv[1].replace('.','-drop.'),e.astype('u1'))
