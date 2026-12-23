# cmpv.py who view(0|1|2) x0 x1 y0 y1 out : the sheet beside the painted model in the same millimetres
import sys,pickle,numpy as np,cv2,subprocess
who,vi=sys.argv[1],int(sys.argv[2]);x0,x1,y0,y1=map(float,sys.argv[3:7]);V=pickle.load(open(who+'-views.pkl','rb'));v=V[vi];s={'e':540,'j':614}[who];dy=float(sys.argv[8]) if len(sys.argv)>8 else 0;dx=float(sys.argv[9]) if len(sys.argv)>9 else 0
print(v['deg'],v['cx'],v['cy'],[ (a,v[a]) for a in v if np.ndim(v[a])==0])
subprocess.run(['python3','ortho.py',who,'head',str(v['deg']),*sys.argv[3:7],'/tmp/_o.png']);m=cv2.imread('/tmp/_o.png');h,w=m.shape[:2];k=w/(x1-x0);X,Y=np.meshgrid(x0+np.arange(w)/k,y1-np.arange(h)/k);im=v['im'].clip(0,255).astype('u1')
sh=cv2.remap(im,((v['cx']+(X+dx)*s)*4).astype('f4'),((v['cy']-(Y+dy)*s)*4).astype('f4'),cv2.INTER_LINEAR)
for g in np.arange(np.ceil(x0*50)/50,x1,.02):
    for a in(sh,m):cv2.line(a,(int((g-x0)*k),0),(int((g-x0)*k),h),(200,120,0),1)
for g in np.arange(np.ceil(y0*50)/50,y1,.02):
    for a in(sh,m):cv2.line(a,(0,int((y1-g)*k)),(w,int((y1-g)*k)),(200,120,0),1)
cv2.imwrite(sys.argv[7],np.hstack([sh,m]))
