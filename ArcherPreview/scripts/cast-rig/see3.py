# see3.py who x0 x1 y0 y1 out.jpg view[:s] ... : the painted model straight on (view in degrees; s: the sheet's own view 0|1|2 beside it). Little memory.
import sys,os,pickle,numpy as np,cv2,ctypes
L=ctypes.CDLL('/home/claude/work/head/c/orast.so');who=sys.argv[1];x0,x1,y0,y1=map(float,sys.argv[2:6]);M=pickle.load(open(who+'-mesh.pkl','rb'));V=pickle.load(open(who+'-views.pkl','rb'));px=760;k=px/(y1-y0);w,h=int((x1-x0)*k),px;ims=[]
TX={s:cv2.imread(f'{who}-tex-{s}.png') for s in M};F=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def grid(im,lab):
    st=.01 if y1-y0<.16 else .02
    for g in np.arange(np.ceil(y0/st)*st,y1,st):yy=int((y1-g)*k);im[min(yy,h-1),:10]=0;cv2.putText(im,'%g'%round(g*1000),(12,yy+4),0,.38,(0,0,0),1)
    for g in np.arange(np.ceil(x0/st)*st,x1,st):xx=int((g-x0)*k);im[:8,min(xx,w-1)]=0
    cv2.putText(im,lab,(w-90,20),0,.5,(0,0,160),1);return im
for a in sys.argv[7:]:
    if a.startswith('s'):
        v=V[int(a[1])];s=v['s'];X,Y=np.meshgrid(x0+np.arange(w)/k,y1-np.arange(h)/k);ims.append(grid(cv2.remap(v['im'].clip(0,255).astype('u1'),((v['cx']+X*s)*4).astype('f4'),((v['cy']-Y*s)*4).astype('f4'),cv2.INTER_LINEAR),'sheet'+a[1]));continue
    t=np.radians(float(a));Z=np.full(4*w*h,-9e9,'f4');C=np.full((2*h,2*w,3),240,'u1')
    for sh in M:
        S=M[sh];P=S['P'];A=np.ascontiguousarray(np.c_[(P[:,0]*np.cos(t)-P[:,2]*np.sin(t)-x0)*k*2,(y1-P[:,1])*k*2,(P[:,0]*np.sin(t)+P[:,2]*np.cos(t))*1000],'f4');I=np.ascontiguousarray(S['i'][~np.isin(np.rint(S['part'][S['i'][:,0]]),[int(q) for q in os.environ.get('HIDE','-1').split(',')])],'i4');uv=np.ascontiguousarray(S['uv'],'f4');T=np.ascontiguousarray(TX[sh]);L.orast(len(I),F(I),F(A),F(uv),F(T),T.shape[1],T.shape[0],2*w,2*h,F(Z),F(C))
    ims.append(grid(cv2.resize(C,(w,h),interpolation=cv2.INTER_AREA),a))
n=len(ims);cols=min(n,max(1,int(2400//w)));rows=[np.hstack(ims[i:i+cols]+[np.full_like(ims[0],255)]*(cols-len(ims[i:i+cols]))) for i in range(0,n,cols)];cv2.imwrite(sys.argv[6],np.vstack(rows),[1,88])
