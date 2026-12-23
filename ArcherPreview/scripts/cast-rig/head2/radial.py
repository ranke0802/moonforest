import sys;sys.path.insert(0,'/home/claude/wt/out-heads/tools');import numpy as np,cv2,ctypes;from hview import load;G='/home/claude/wt/out-heads';L=ctypes.CDLL(G+'/tools/ras.so');p_=lambda a:a.ctypes.data_as(ctypes.c_void_p)
AX=(.020,-.02);TH=(-120,120);Y=(.12,.75);W,Hh=960,840
def skin(M):
    c=M['uv'][M['i']].mean(1);T=cv2.blur(M['T'],(9,9));px=T[(c[:,1]*4095).astype(int),(c[:,0]*4095).astype(int)][:,None];l=cv2.cvtColor(px,cv2.COLOR_BGR2LAB)[:,0].astype(float);return (l[:,1]-128)+.8*(l[:,2]-128)
def rmap(P,I,outer=True):
    # radius over angle and height of the outermost surface
    x,z=P[:,0]-AX[0],P[:,2]-AX[1];th=np.degrees(np.arctan2(x,z));r=np.hypot(x,z);u=(th-TH[0])/(TH[1]-TH[0])*W;v=(Y[1]-P[:,1])/(Y[1]-Y[0])*Hh;t=I[(np.ptp(th[I],axis=1)<90)];A=np.ascontiguousarray(np.c_[u,v,r],'f4');Z=np.full(W*Hh,-9e9,'f4');ID=np.full(W*Hh,-1,'i4');B=np.zeros((W*Hh,3),'f4');t=np.ascontiguousarray(t,'i4');L.ras(len(t),p_(t),p_(A),W,Hh,p_(Z),p_(ID),p_(B));Z=Z.reshape(Hh,W);return np.where(Z>-1e8,Z,np.nan)
def heads():
    A,B=load(f'{G}/gen/e-1.glb'),load(f'{G}/gen/e-2.glb');return A,B
if __name__=='__main__':
    A,B=heads();sa,sb=skin(A)>32,skin(B)>19
    PA=A['P']+np.array([.0015,.0125,.010]);ra,rb=rmap(PA,A['i'][sa]),rmap(B['P'],B['i'][sb]);d=(ra-rb)*315
    print('mm A over B: median near centre',np.nanmedian(d[300:600,400:560]));print('scale rows y',Y)
    im=np.zeros((Hh,W,3),'u1')+60;ok=np.isfinite(d);v=np.clip(d/12,-1,1);im[ok]=np.c_[255*np.clip(-v[ok],0,1),255*(1-np.abs(v[ok])),255*np.clip(v[ok],0,1)]
    for k in range(0,W,80):cv2.putText(im,f'{TH[0]+k/W*240:.0f}',(k,12),0,.4,(255,)*3,1)
    for k in range(0,Hh,70):cv2.putText(im,f'{Y[1]-k/Hh*(Y[1]-Y[0]):.3f}',(0,k+4),0,.4,(255,)*3,1)
    f=lambda r:cv2.applyColorMap((np.nan_to_num((r-.12)/.22).clip(0,1)*255).astype('u1'),2)
    cv2.imwrite('/tmp/heads/rad.jpg',np.hstack([f(ra),f(rb),im]))
    for y in(.44,.40,.36,.32,.28,.25,.23):
        k=int((Y[1]-y)/(Y[1]-Y[0])*Hh);print(y,[None if np.isnan(d[k,j]) else round(float(d[k,j]),1) for j in range(80,W-79,40)])
