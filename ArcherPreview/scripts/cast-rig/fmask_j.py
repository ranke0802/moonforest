# fmask_j.py : Joachim's hair in the front painting as a mask in millimetres (1/4 mm a pixel): x -130..130, y 1470..1710
import pickle,numpy as np,cv2
V=pickle.load(open('j-views.pkl','rb'))[0];K=4;X0,X1,Y0,Y1=-130,130,1470,1710;w,h=(X1-X0)*K,(Y1-Y0)*K;X,Y=np.meshgrid(X0+np.arange(w)/K,Y1-np.arange(h)/K);im=cv2.remap(V['im'].clip(0,255).astype('u1'),((V['cx']+X/1000*V['s'])*4).astype('f4'),((V['cy']-Y/1000*V['s'])*4).astype('f4'),cv2.INTER_AREA)
def polys(m,L,v):
    for q in L:cv2.fillPoly(m,[np.rint(np.array([((a-X0)*K,(Y1-b)*K) for a,b in q])).astype(np.int32)],v)
g=im.astype('f4');lum=g@np.array([.114,.587,.299],'f4');rb=g[...,2]-g[...,0];green=(g[...,1]>g[...,2]-4)&(g[...,1]>g[...,0]+10);m=((lum<124)&~green&(rb<75)).astype('u1')*255
# not hair: eyes, brows, the open brow above, neck and scarf
polys(m,[[(-46,1531),(-50.5,1534),(-50,1545),(-44,1549),(-10,1541),(-8,1526),(-20,1515),(-44,1516)],[(9,1545),(14,1551),(21,1552),(27,1547),(34,1545.5),(41,1541),(47.5,1536),(48.8,1528),(47,1517),(30,1512),(21,1515),(19.5,1520),(13.5,1525),(9.5,1530),(6.5,1535)],[(-130,1470),(130,1470),(130,1484),(52,1484),(40,1492),(-47,1492),(-60,1484),(-130,1484)],[(52,1470),(110,1470),(110,1502),(52,1502)]],0)
polys(m,[[(-47,1588),(-30,1587),(4,1590),(6,1575),(5,1550),(-6,1525),(-44,1546),(-51,1555),(-50,1575)]],0)
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),'u1'));n,l,s,_=cv2.connectedComponentsWithStats(m);keep=np.zeros_like(m)
for i in range(1,n):
    if s[i,4]>900:keep[l==i]=255
inv=255-keep;n,l,s,_=cv2.connectedComponentsWithStats(inv)
for i in range(1,n):
    if s[i,4]<260:keep[l==i]=255
np.savez_compressed('j-fmask.npz',m=keep,im=im);o=im.copy();c,_=cv2.findContours(keep,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);cv2.drawContours(o,c,-1,(0,0,255),2);o=o[int((Y1-1625)*K):int((Y1-1475)*K)]
cv2.imwrite('/tmp/fm.jpg',cv2.resize(o,None,fx=1.6,fy=1.6,interpolation=cv2.INTER_CUBIC),[1,88])
