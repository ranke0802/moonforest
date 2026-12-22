# overlay: the user's sheet and the model's idle, same height
import cv2,numpy as np,sys
def fig(p,bgtol=26):
    a=cv2.imread(p);bg=np.median(a[:12].reshape(-1,3),0);d=np.abs(a.astype(int)-bg).sum(2)>bgtol;d=cv2.morphologyEx(d.astype('u1'),cv2.MORPH_OPEN,np.ones((3,3)));n,l,s,_=cv2.connectedComponentsWithStats(d);k=1+s[1:,4].argmax();x,y,w,h=s[k,:4];return a,(l==k),x,y,w,h
H=1000
def norm(p):
    a,m,x,y,w,h=fig(p);s=H/h;b=cv2.resize(a,None,fx=s,fy=s,interpolation=cv2.INTER_AREA);mm=cv2.resize(m.astype('u1'),None,fx=s,fy=s,interpolation=cv2.INTER_NEAREST)
    # centre on the boots' middle and the face
    top=mm[int(y*s):int(y*s)+130];xs=np.where(top.any(0))[0];cx=(xs[0]+xs[-1])//2;o=np.full((H+20,640,3),235,'u1');om=np.zeros((H+20,640),'u1');x0=cx-320;y0=int(y*s)-10
    for r in range(H+20):
        yy=r+y0
        if 0<=yy<b.shape[0]:
            a0,a1=max(0,x0),min(b.shape[1],x0+640);o[r,a0-x0:a1-x0]=b[yy,a0:a1];om[r,a0-x0:a1-x0]=mm[yy,a0:a1]
    return o,om
A,Am=norm('/mnt/user-data/uploads/cee19c4a-image.png');B,Bm=norm(sys.argv[1])
def rows(m):
    r={}
    for f in(.97,.90,.86,.80,.75,.69,.64,.58,.53,.48,.40,.30,.20,.12,.05):
        q=np.where(m[int(10+H*(1-f))])[0];r[f]=(int(q[0]-320),int(q[-1]-320)) if len(q) else None
    return r
ra,rb=rows(Am),rows(Bm)
for f in ra:print(f,'sheet',ra[f],'model',rb[f])
e=cv2.morphologyEx(Am,cv2.MORPH_GRADIENT,np.ones((3,3)));C=B.copy();C[e>0]=(0,0,255);cv2.imwrite('/tmp/s.jpg',np.hstack([A,B,C]))
