# sgrid.py e|j view x0 y0 x1 y1 zoom out : the sheet alone with a grid each 5 px
import cv2,numpy as np,sys,pickle
who,v=sys.argv[1],int(sys.argv[2]);x0,y0,x1,y1=map(int,sys.argv[3:7]);Z=float(sys.argv[7]);im=pickle.load(open(who+'-views.pkl','rb'))[v]['im'].clip(0,255).astype('u1')
c=im[y0*4:y1*4,x0*4:x1*4];c=cv2.resize(c,None,fx=Z/4,fy=Z/4,interpolation=cv2.INTER_CUBIC)
for g in range((x0+4)//5*5,x1,5):
    p=int((g-x0)*Z);cv2.line(c,(p,0),(p,c.shape[0]),(200,120,0) if g%10 else (0,0,255),1)
    if g%10==0:cv2.putText(c,str(g),(p+1,11),0,.42,(0,0,200),1)
for g in range((y0+4)//5*5,y1,5):
    p=int((g-y0)*Z);cv2.line(c,(0,p),(c.shape[1],p),(200,120,0) if g%10 else (0,0,255),1)
    if g%10==0:cv2.putText(c,str(g),(1,p-1),0,.42,(0,0,200),1)
cv2.imwrite(sys.argv[8],c,[1,88])
