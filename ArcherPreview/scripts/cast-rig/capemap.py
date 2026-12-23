# capemap.py : the outer face of Elena's cape and hood laid flat (angle round the body x height), and the texels it came from
import pickle,numpy as np,cv2
S=pickle.load(open('e-mesh.pkl','rb'))['body'];T=cv2.imread('e-tex-body.png');H,W=T.shape[:2];P,uv,I=S['P'],S['uv'],S['i'];pt=np.rint(S['part']).astype(int)
I=I[np.isin(pt[I[:,0]],[1,12])]
# position of every texel (C-like loop through OpenCV: one triangle at a time is slow; barycentric raster in bulk)
pos=np.full((H,W,3),np.nan,'f4');nor=np.full((H,W,3),np.nan,'f4');N=S['N']
for t in I:
    y3=P[t][:,1]
    if y3.max()<1.06 or y3.min()>1.40:continue
    q=uv[t]*[W,H]-.5;x0,y0=np.floor(q.min(0)-1).astype(int);x1,y1=np.ceil(q.max(0)+1).astype(int);x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,W-1),min(y1,H-1)
    if x1<x0 or y1<y0:continue
    X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));a,b,c=q;d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    if abs(d)<1e-9:continue
    l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;l2=1-l0-l1;e=1.2/max(np.sqrt(abs(d)),1.);g=(l0>-e)&(l1>-e)&(l2>-e)
    L=np.stack([l0,l1,l2],-1)[g];yy,xx=Y[g],X[g];in_=(L>=-1e-6).all(1);new=np.isnan(pos[yy,xx,0])|in_
    pos[yy[new],xx[new]]=(L@P[t])[new];nor[yy[new],xx[new]]=(L@N[t])[new]
np.savez_compressed('e-capemap.npz',pos=pos,nor=nor);print('texels',(~np.isnan(pos[...,0])).sum())
