from glb import *;import cv2,sys
exec(open('build.py').read().split("# 2 · blunt")[0].replace("print(","(lambda *a:None)("))
x0,x1,y0,y1=[float(v) for v in sys.argv[1:5]];S0=1400/(y1-y0);H,Wd=1400,int((x1-x0)*S0);im=np.zeros((H,Wd,3),np.uint8)
C=P[T];o=np.argsort(C[:,:,2].max(1))
for k in o:
    p=C[k]
    if p[:,0].max()<x0 or p[:,0].min()>x1 or p[:,1].max()<y0 or p[:,1].min()>y1 or p[:,2].mean()<.05:continue
    n=np.cross(p[1]-p[0],p[2]-p[0]);n/=np.linalg.norm(n)+1e-15
    q=np.stack([(p[:,0]-x0)*S0,(y1-p[:,1])*S0],1).round().astype(np.int32);b=(90,150,255) if part[k]==1 else ((60,200,60) if len(h['I'])<=k<len(h['I'])+len(lump) else (255,110,50))
    cv2.fillPoly(im,[q],tuple(int(v*(.35+.65*abs(n[2]))) for v in b));cv2.polylines(im,[q],True,(20,20,20),1,cv2.LINE_AA)
for k in o:
    p=C[k]
    if p[:,2].mean()<.05:continue
    q=np.stack([(p[:,0]-x0)*S0,(y1-p[:,1])*S0],1);m=q.mean(0).astype(int)
    a_,b_=q[1]-q[0],q[2]-q[0];A=abs(a_[0]*b_[1]-a_[1]*b_[0])/2
    if A>900 and 0<m[0]<Wd-30 and 0<m[1]<H:cv2.putText(im,str(k),(m[0]-18,m[1]+4),0,.42,(255,255,255),1,cv2.LINE_AA)
cv2.imwrite('/tmp/ids.jpg',im)
